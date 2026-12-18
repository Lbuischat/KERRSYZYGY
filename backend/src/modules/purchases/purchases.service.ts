import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { Inventory, InventoryDocument } from '../inventory/inventory.schema';
import { merchantOffer } from './merchant-catalog';
import { Item, ItemDocument } from '../inventory/item.schema';
import { Save, SaveDocument } from '../accounts/save.schema';
import { Purchase, PurchaseDocument } from './purchase.schema';
import { Artifact } from '../inventory/artifact.schema';
import type { UpgradeStat } from './progression';
import {
  parseProgressItem,
  progressFromItem,
  checkedUpgrades,
} from './progression';

import { FOUNTAIN_COST, FOUNTAIN_LIMIT, fountainDay, parseFountainOffer, rollFountainReward } from './fountain-rules';

const MAX_BALANCE = 2147483647;
// Only products already offered by the existing shop. Forge/loot/starter items
// are not purchasable merely because they exist in the item collection.

export interface ShopPurchaseInput {
  itemCode: string;
  quantity: number;
  requestId: string;
}

export type DirectMerchant = 'shop' | 'guild' | 'farm' | 'forge';
type EconomyAction = 'buy' | 'craft';

export function parseMerchantPurchase(
  merchant: DirectMerchant,
  body: unknown,
): ShopPurchaseInput {
  // Forge purchases and crafting require server-side quest progress.
  if (
    merchant !== 'shop' &&
    merchant !== 'guild' &&
    merchant !== 'farm' &&
    merchant !== 'forge'
  ) {
    throw new BadRequestException('Invalid merchant.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid purchase data.');
  }
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 3 ||
    typeof data.itemCode !== 'string' ||
    !merchantOffer(merchant, data.itemCode) ||
    typeof data.quantity !== 'number' ||
    !Number.isSafeInteger(data.quantity) ||
    data.quantity < 1 ||
    data.quantity > MAX_BALANCE ||
    typeof data.requestId !== 'string' ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)
  ) {
    throw new BadRequestException(
      'Invalid merchant product, quantity or request ID.',
    );
  }
  return {
    itemCode: data.itemCode,
    quantity: data.quantity,
    requestId: data.requestId,
  };
}

export function parseForgeOperation(
  body: unknown,
  action: EconomyAction,
): ShopPurchaseInput {
  const input = parseMerchantPurchase('forge', body);
  const offer = merchantOffer('forge', input.itemCode)!;
  // Brann's original UI trades one item at a time. Recipes never come from clients.
  if (input.quantity !== 1 || (action === 'craft' && !offer.recipe?.length)) {
    throw new BadRequestException('Invalid forge quantity or recipe.');
  }
  return input;
}

export function parseShopPurchase(body: unknown): ShopPurchaseInput {
  return parseMerchantPurchase('shop', body);
}

export function getPurchaseCost(
  price: unknown,
  currency: unknown,
  quantity: number,
) {
  if (
    typeof price !== 'number' ||
    !Number.isSafeInteger(price) ||
    price < 1 ||
    (currency !== 'credits' && currency !== 'xp') ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    !Number.isSafeInteger(price * quantity) ||
    price * quantity > MAX_BALANCE
  ) {
    throw new BadRequestException('Invalid catalog price or purchase total.');
  }
  return {
    unitPrice: price,
    total: price * quantity,
    currency: currency as 'credits' | 'xp',
    balanceField:
      currency === 'credits' ? ('credits' as const) : ('shop_xp' as const),
  };
}

// HTTP activation requires protected balances (backend 02) and verified indexes.
// No catalog seeding or data migration is performed by this service.
@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);
  private readiness?: Promise<void>;
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Save.name) private readonly saves: Model<SaveDocument>,
    @InjectModel(Item.name) private readonly items: Model<ItemDocument>,
    @InjectModel(Inventory.name)
    private readonly inventory: Model<InventoryDocument>,
    @InjectModel(Purchase.name)
    private readonly purchases: Model<PurchaseDocument>,
  ) {}

  // Do not accept purchases until all required unique indexes exist.
  // Successful verification is shared across requests; failed checks may retry.
  ensureReady(): Promise<void> {
    if (!this.readiness) {
      this.readiness = this.verifyIndexes().catch(() => {
        this.readiness = undefined;
        this.logger.error('Purchase index verification failed.');
        throw new ServiceUnavailableException('Purchase storage is not ready.');
      });
    }
    return this.readiness;
  }

  private async verifyIndexes(): Promise<void> {
    const models = [
      this.saves,
      this.items,
      this.inventory,
      this.purchases,
    ] as const;
    await Promise.all(models.map((model) => model.init()));
    const [saves, items, inventory, purchases] = await Promise.all(
      models.map((model) => model.listIndexes()),
    );
    const unique = (
      indexes: Array<{
        key: Record<string, number>;
        unique?: boolean;
        sparse?: boolean;
        partialFilterExpression?: unknown;
        collation?: { locale?: string };
      }>,
      key: Record<string, number>,
      partial?: unknown,
    ) =>
      indexes.some(
        (index) =>
          index.unique === true &&
          !index.sparse &&
          (!index.collation || index.collation.locale === 'simple') &&
          JSON.stringify(index.key) === JSON.stringify(key) &&
          (index.partialFilterExpression === undefined ||
            (partial !== undefined &&
              JSON.stringify(index.partialFilterExpression) ===
                JSON.stringify(partial))),
      );
    if (
      !unique(saves, { user_id: 1, slot: 1 }, { slot: 'main' }) ||
      !unique(items, { code: 1 }, { code: { $type: 'string' } }) ||
      !unique(inventory, { save_id: 1, item_id: 1 }) ||
      !unique(
        purchases,
        { save_id: 1, request_id: 1 },
        { request_id: { $type: 'string' } },
      )
    ) {
      throw new Error('Required unique index is missing or incompatible.');
    }
  }

  // Read the wallet and inventory from one committed database snapshot.
  // Never import localStorage balances or grant items through this endpoint.
  async getEconomySnapshot(userId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) {
      throw new BadRequestException('Invalid user ID.');
    }
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(
        async () => {
          const save = await this.saves
            .findOne({ user_id: new Types.ObjectId(userId), slot: 'main' })
            .session(session)
            .lean()
            .exec();
          if (!save) throw new NotFoundException('Save not found.');

          const rows = await this.inventory
            .find({ save_id: save._id, quantity: { $gt: 0 } })
            .session(session)
            .lean()
            .exec();
          const catalog = await this.items
            .find({ _id: { $in: rows.map((row) => row.item_id) } })
            .session(session)
            .lean()
            .exec();
          const byId = new Map(catalog.map((item) => [String(item._id), item]));
          const inventory = rows.map((row) => {
            const item = byId.get(String(row.item_id));
            if (!item || !item.code || !Number.isSafeInteger(row.quantity)) {
              throw new ServiceUnavailableException('Invalid inventory data.');
            }
            return { itemCode: item.code, quantity: row.quantity };
          });
          if (
            new Set(inventory.map((row) => row.itemCode)).size !==
            inventory.length
          ) {
            throw new ServiceUnavailableException('Duplicate inventory data.');
          }
          const equipped = (
            slot: 'melee' | 'ranged' | 'armor' | 'accessory',
          ) => {
            const code = save.equipment?.[slot];
            return typeof code === 'string' &&
              inventory.some((row) => row.itemCode === code) &&
              catalog.some(
                (item) => item.code === code && item.gear?.['slot'] === slot,
              )
              ? code
              : null;
          };
          return {
            accountId: String(save.user_id),
            saveId: String(save._id),
            wallet: { credits: save.credits, shopXp: save.shop_xp },
            progression: {
              xp: save.xp,
              level: save.current_levels - 1,
              upgrades: checkedUpgrades(save.permanent_upgrades),
            },
            inventory,
            hotbar: save.hotbar ?? [null, null, null],
            equipment: {
              melee: equipped('melee'),
              ranged: equipped('ranged'),
              armor: equipped('armor'),
              accessory: equipped('accessory'),
            },
          };
        },
        { readConcern: { level: 'snapshot' }, readPreference: 'primary' },
      );
    } finally {
      await session.endSession();
    }
  }

  // Read-only history: derive ownership from the JWT and cap the response.
  async getHistory(userId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) {
      throw new BadRequestException('Invalid user ID.');
    }
    const save = await this.saves
      .findOne({ user_id: new Types.ObjectId(userId), slot: 'main' })
      .select('_id')
      .lean()
      .exec();
    if (!save) throw new NotFoundException('Save not found.');
    return this.purchases
      .find({ save_id: save._id })
      .select(
        '_id item_id quantity unit_price total_price currency purchased_at request_id merchant action',
      )
      .sort({ purchased_at: -1, _id: -1 })
      .limit(100)
      .lean()
      .exec();
  }

  // Resolve a timed-out operation by its original request ID, even beyond the history limit.
  async getReceipt(userId: string, requestId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId) || typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(requestId)) throw new BadRequestException('Invalid receipt lookup.');
    const save = await this.saves.findOne({ user_id: new Types.ObjectId(userId), slot: 'main' }).select('_id').lean().exec();
    if (!save) throw new NotFoundException('Save not found.');
    const receipt = await this.purchases.findOne({ save_id: save._id, request_id: requestId }).select('_id item_id quantity unit_price total_price currency purchased_at request_id merchant action').lean().exec();
    // Absence is not proof that an in-flight transaction will never commit.
    return { receipt: receipt ?? null };
  }

  // UTC day, as in daily quests. Count committed offerings, not client clocks.
  async getFountainStatus(userId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) throw new BadRequestException('Invalid user ID.');
    const save = await this.saves.findOne({user_id:new Types.ObjectId(userId),slot:'main',start_completed:true}).lean().exec();
    if (!save) throw new NotFoundException('Started save not found.');
    const {day,start,end} = fountainDay();
    const used = await this.purchases.countDocuments({save_id:save._id,merchant:'fountain',purchased_at:{$gte:start,$lt:end}}).exec();
    return {day,used,remaining:Math.max(0,FOUNTAIN_LIMIT-used),shopXp:save.shop_xp};
  }

  async offerAtFountain(userId: string, body: unknown) {
    const requestId = parseFountainOffer(body);
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) throw new BadRequestException('Invalid user ID.');
    await this.ensureReady();
    const now = new Date(), {start,end} = fountainDay(now);
    const itemCode = rollFountainReward();
    const session = await this.connection.startSession();
    try {
      const receipt = await session.withTransaction(async () => {
        const save = await this.saves.findOne({user_id:new Types.ObjectId(userId),slot:'main',start_completed:true}).session(session).exec();
        if (!save) throw new NotFoundException('Started save not found.');
        const key = {save_id:save._id,request_id:requestId};
        const existing = await this.purchases.findOne(key).session(session).exec();
        if (existing) {
          if (existing.merchant !== 'fountain' || (existing.action ?? 'buy') !== 'buy' || existing.quantity !== 1 || existing.currency !== 'xp' || existing.total_price !== FOUNTAIN_COST || existing.unit_price !== FOUNTAIN_COST) throw new ConflictException('Request ID already used.');
          return existing.toObject();
        }
        const used = await this.purchases.countDocuments({save_id:save._id,merchant:'fountain',purchased_at:{$gte:start,$lt:end}}).session(session).exec();
        if (used >= FOUNTAIN_LIMIT) throw new ForbiddenException('Daily fountain limit reached.');
        if (!Number.isSafeInteger(save.shop_xp) || save.shop_xp < FOUNTAIN_COST || save.shop_xp > MAX_BALANCE) throw new ForbiddenException('Insufficient Shop XP.');
        const item = await this.items.findOne({code:itemCode}).session(session).exec();
        if (!item) throw new ServiceUnavailableException('Fountain catalog unavailable.');
        // Every offering writes the same save first. Concurrent transactions conflict
        // and retry against the updated daily count and balance.
        const debit = await this.saves.updateOne({_id:save._id,shop_xp:{$gte:FOUNTAIN_COST,$lte:MAX_BALANCE}},{$inc:{shop_xp:-FOUNTAIN_COST}},{session}).exec();
        if (debit.matchedCount !== 1) throw new ConflictException('Insufficient balance.');
        const ownership = {save_id:save._id,item_id:item._id};
        const row = await this.inventory.findOne(ownership).session(session).exec();
        const owned = row?.quantity ?? 0;
        if (!Number.isSafeInteger(owned) || owned < 0 || owned >= MAX_BALANCE) throw new ConflictException('Inventory quantity limit exceeded.');
        await this.inventory.updateOne(ownership,{$inc:{quantity:1}},{session,upsert:true,runValidators:true,setDefaultsOnInsert:false}).exec();
        const [created] = await this.purchases.create([{...key,item_id:item._id,quantity:1,unit_price:FOUNTAIN_COST,total_price:FOUNTAIN_COST,currency:'xp',merchant:'fountain',action:'buy',purchased_at:now}],{session});
        return created.toObject();
      });
      if (!receipt) throw new ServiceUnavailableException('Fountain result unavailable. Retry with same request ID.');
      return receipt;
    } finally { await session.endSession(); }
  }

  // userId must come from the authenticated JWT, never from a request body.
  async buyFromShop(userId: string, body: unknown) {
    return this.buyFromMerchant(userId, 'shop', body);
  }

  async buyFromMerchant(
    userId: string,
    merchant: DirectMerchant,
    body: unknown,
  ) {
    return this.executeTrade(userId, merchant, body, 'buy');
  }

  async craftAtForge(userId: string, body: unknown) {
    return this.executeTrade(userId, 'forge', body, 'craft');
  }

  // An economy receipt records consumption as a distinct action, not a paid purchase.
  // Keep empty inventory rows, otherwise starter initialization could refill them.
  async consumeProgressItem(userId: string, body: unknown) {
    const input = parseProgressItem(body);
    if (!/^[a-fA-F0-9]{24}$/.test(userId))
      throw new BadRequestException('Invalid user ID.');
    await this.ensureReady();
    const candidate = await this.items.findOne({code:input.itemCode}).exec();
    if(candidate?.effect?.['type']==='upgrade') {
      const artifacts=this.connection.model<Artifact>(Artifact.name);
      await artifacts.init();
      const indexes=await artifacts.listIndexes();
      if(!indexes.some(i=>i.unique===true&&!i.sparse&&(!i.collation||i.collation.locale==='simple')&&JSON.stringify(i.key)===JSON.stringify({save_id:1,item_id:1,bonus_type:1})&&(!i.partialFilterExpression||JSON.stringify(i.partialFilterExpression)===JSON.stringify({kind:'permanent-upgrade'}))))throw new ServiceUnavailableException('Artifact storage is not ready.');
    }
    const session = await this.connection.startSession();
    try {
      const receipt = await session.withTransaction(async () => {
        const save = await this.saves
          .findOne({ user_id: new Types.ObjectId(userId), slot: 'main' })
          .session(session)
          .exec();
        if (!save) throw new NotFoundException('Save not found.');
        const item = await this.items
          .findOne({ code: input.itemCode })
          .session(session)
          .exec();
        if (!item) throw new NotFoundException('Item not found.');
        const key = { save_id: save._id, request_id: input.requestId };
        const prior = await this.purchases.findOne(key).session(session).exec();
        if (prior) {
          if (
            prior.action !== 'consume' ||
            prior.merchant !== 'inventory' ||
            prior.quantity !== 1 ||
            String(prior.item_id) !== String(item._id)
          )
            throw new ConflictException(
              'Request ID already used for another operation.',
            );
          return prior.toObject();
        }
        const changes = progressFromItem(save, item);
        const ownership = { save_id: save._id, item_id: item._id };
        const stock = await this.inventory
          .findOne(ownership)
          .session(session)
          .exec();
        if (
          !stock ||
          !Number.isSafeInteger(stock.quantity) ||
          stock.quantity < 1 ||
          stock.quantity > MAX_BALANCE
        )
          throw new ConflictException('Item not owned.');
        const used = await this.inventory
          .updateOne(
            { ...ownership, quantity: { $gte: 1, $lte: MAX_BALANCE } },
            { $inc: { quantity: -1 } },
            { session },
          )
          .exec();
        if (used.matchedCount !== 1)
          throw new ConflictException('Item not owned.');
        const progress = await this.saves
          .updateOne(
            { _id: save._id },
            { $set: changes },
            { session, runValidators: true },
          )
          .exec();
        if (progress.matchedCount !== 1)
          throw new ConflictException('Save changed.');
        if(changes.permanent_upgrades){
          if(candidate?.effect?.['type']!=='upgrade')throw new ConflictException('Item definition changed. Retry.');
          const artifacts=this.connection.model<Artifact>(Artifact.name);
          const old=checkedUpgrades(save.permanent_upgrades),next=checkedUpgrades(changes.permanent_upgrades);
          for(const stat of Object.keys(next) as UpgradeStat[]){
            const delta=Math.round((next[stat]-old[stat])*10000)/10000;
            if(delta<=0)continue;
            const key={...ownership,kind:'permanent-upgrade' as const,bonus_type:stat};
            const existing=await artifacts.findOne(key).session(session).exec();
            const count=existing?.upgrade_level??0, value=existing?.bonus_value??0;
            if(!Number.isSafeInteger(count)||count<0||count>=MAX_BALANCE||!Number.isFinite(value)||value<0)throw new ConflictException('Invalid artifact history.');
            await artifacts.updateOne(key,{$set:{upgrade_level:count+1,bonus_value:Math.round((value+delta)*10000)/10000},$setOnInsert:key},{upsert:true,session,runValidators:true}).exec();
          }
        }
        const [created] = await this.purchases.create(
          [
            {
              ...key,
              item_id: item._id,
              quantity: 1,
              unit_price: 0,
              total_price: 0,
              currency: 'credits',
              merchant: 'inventory',
              action: 'consume',
              purchased_at: new Date(),
            },
          ],
          { session },
        );
        return created.toObject();
      });
      if (!receipt)
        throw new ServiceUnavailableException(
          'Item use result unavailable. Retry with the same request ID.',
        );
      return receipt;
    } finally {
      await session.endSession();
    }
  }

  private async executeTrade(
    userId: string,
    merchant: DirectMerchant,
    body: unknown,
    action: EconomyAction,
  ) {
    const input =
      merchant === 'forge'
        ? parseForgeOperation(body, action)
        : parseMerchantPurchase(merchant, body);
    const offer = merchantOffer(merchant, input.itemCode)!;
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) {
      throw new BadRequestException('Invalid user ID.');
    }
    const session = await this.connection.startSession();
    try {
      // All operations run sequentially on one transaction session.
      const receipt = await session.withTransaction(async () => {
        const save = await this.saves
          .findOne({
            user_id: new Types.ObjectId(userId),
            slot: 'main',
          })
          .session(session)
          .exec();
        if (!save) throw new NotFoundException('Save not found.');

        const item = await this.items
          .findOne({ code: input.itemCode })
          .session(session)
          .exec();
        if (!item) throw new NotFoundException('Merchant product not found.');

        const key = { save_id: save._id, request_id: input.requestId };
        const existing = await this.purchases
          .findOne(key)
          .session(session)
          .exec();
        if (existing) {
          if (
            String(existing.item_id) !== String(item._id) ||
            existing.quantity !== input.quantity ||
            existing.merchant !== merchant ||
            (existing.action ?? 'buy') !== action
          ) {
            throw new ConflictException(
              'Request ID already used for another purchase.',
            );
          }
          return existing.toObject();
        }

        // Village prices must agree with the server catalog before charging.
        // Fail closed if seeding is incomplete or the database is out of sync.
        if (
          merchant !== 'shop' &&
          merchant !== 'forge' &&
          (item.price !== offer.price ||
            item.currency !== offer.currency ||
            item.category !== merchant)
        ) {
          throw new ServiceUnavailableException(
            'Merchant catalog is not synchronized.',
          );
        }
        // Forge prices live in the trusted merchant catalog; forge items have no
        // shop price in ItemSchema. The unlock is never accepted from the client.
        if (merchant === 'forge') {
          if (save.forge_trade_unlocked !== true)
            throw new ForbiddenException(
              'Complete The Awakening of the Forge first.',
            );
          if (
            !Number.isSafeInteger(save.current_levels) ||
            save.current_levels - 1 < offer.minLevel
          )
            throw new ForbiddenException('Player level is too low.');
          if (
            offer.unique
              ? item.type !== 'equipment' || !item.gear
              : item.type === 'equipment' || item.gear
          )
            throw new ServiceUnavailableException(
              'Forge catalog is not synchronized.',
            );
        }
        const cost =
          action === 'craft'
            ? {
                unitPrice: 0,
                total: 0,
                currency: 'credits' as const,
                balanceField: 'credits' as const,
              }
            : getPurchaseCost(
                merchant === 'forge' ? offer.price : item.price,
                merchant === 'forge' ? offer.currency : item.currency,
                input.quantity,
              );
        if (action === 'buy') {
          const balance = save[cost.balanceField];
          if (
            !Number.isSafeInteger(balance) ||
            balance < cost.total ||
            balance > MAX_BALANCE
          ) {
            throw new ConflictException('Insufficient or invalid balance.');
          }

          // Debit first. Concurrent purchases of the same save conflict on this
          // write, and the driver retries transient transaction errors.
          const debit = await this.saves
            .updateOne(
              {
                _id: save._id,
                [cost.balanceField]: { $gte: cost.total, $lte: MAX_BALANCE },
              },
              { $inc: { [cost.balanceField]: -cost.total } },
              { session },
            )
            .exec();
          if (debit.matchedCount !== 1)
            throw new ConflictException('Insufficient balance.');
        }

        const ownership = { save_id: save._id, item_id: item._id };
        const row = await this.inventory
          .findOne(ownership)
          .session(session)
          .exec();
        // The current inventory stores aggregate quantities, not individual stacks.
        // Preserve that rule; max_stack is not a cap on total owned items.
        const owned = row?.quantity ?? 0;
        if (
          !Number.isSafeInteger(owned) ||
          owned < 0 ||
          owned > MAX_BALANCE - input.quantity
        ) {
          throw new ConflictException('Inventory quantity limit exceeded.');
        }
        if (offer.unique && owned > 0)
          throw new ConflictException('Equipment already owned.');
        if (action === 'craft') {
          for (const material of offer.recipe!) {
            const ingredient = await this.items
              .findOne({ code: material.itemCode })
              .session(session)
              .exec();
            if (
              !ingredient ||
              ingredient.type === 'equipment' ||
              ingredient.gear
            )
              throw new ServiceUnavailableException(
                'Forge material not available.',
              );
            const materialKey = { save_id: save._id, item_id: ingredient._id };
            const stock = await this.inventory
              .findOne(materialKey)
              .session(session)
              .exec();
            if (
              !stock ||
              !Number.isSafeInteger(stock.quantity) ||
              stock.quantity < material.quantity ||
              stock.quantity > MAX_BALANCE
            )
              throw new ConflictException('Insufficient materials.');
            const used = await this.inventory
              .updateOne(
                {
                  ...materialKey,
                  quantity: { $gte: material.quantity, $lte: MAX_BALANCE },
                },
                { $inc: { quantity: -material.quantity } },
                { session },
              )
              .exec();
            if (used.matchedCount !== 1)
              throw new ConflictException('Insufficient materials.');
          }
        }
        await this.inventory
          .updateOne(
            ownership,
            { $inc: { quantity: input.quantity } },
            {
              session,
              upsert: true,
              runValidators: true,
              setDefaultsOnInsert: false,
            },
          )
          .exec();

        const [created] = await this.purchases.create(
          [
            {
              ...key,
              item_id: item._id,
              quantity: input.quantity,
              unit_price: cost.unitPrice,
              total_price: cost.total,
              currency: cost.currency,
              merchant,
              action,
              purchased_at: new Date(),
            },
          ],
          { session },
        );
        return created.toObject();
      });
      if (!receipt)
        throw new ServiceUnavailableException(
          'Purchase result unavailable. Retry with the same request ID.',
        );
      return receipt;
    } finally {
      await session.endSession();
    }
  }
}
