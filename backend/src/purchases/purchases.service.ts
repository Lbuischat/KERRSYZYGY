import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { Inventory, InventoryDocument } from '../inventory/inventory.schema';
import { ITEM_CATALOG } from '../items/item-catalog';
import { Item, ItemDocument } from '../items/item.schema';
import { Save, SaveDocument } from '../saves/save.schema';
import { Purchase, PurchaseDocument } from './purchase.schema';

const MAX_BALANCE = 2147483647;
// Only products already offered by the existing shop. Forge/loot/starter items
// are not purchasable merely because they exist in the item collection.
const SHOP_CODES = new Set(
  ITEM_CATALOG.filter((item) => 'price' in item && 'currency' in item).map(
    (item) => item.code,
  ),
);

export interface ShopPurchaseInput {
  itemCode: string;
  quantity: number;
  requestId: string;
}

export function parseShopPurchase(body: unknown): ShopPurchaseInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid purchase data.');
  }
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 3 ||
    typeof data.itemCode !== 'string' ||
    !SHOP_CODES.has(data.itemCode) ||
    typeof data.quantity !== 'number' ||
    !Number.isSafeInteger(data.quantity) ||
    data.quantity < 1 ||
    data.quantity > MAX_BALANCE ||
    typeof data.requestId !== 'string' ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)
  ) {
    throw new BadRequestException(
      'Invalid shop product, quantity or request ID.',
    );
  }
  return {
    itemCode: data.itemCode,
    quantity: data.quantity,
    requestId: data.requestId,
  };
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
        '_id item_id quantity unit_price total_price currency purchased_at request_id merchant',
      )
      .sort({ purchased_at: -1, _id: -1 })
      .limit(100)
      .lean()
      .exec();
  }

  // userId must come from the authenticated JWT, never from a request body.
  async buyFromShop(userId: string, body: unknown) {
    const input = parseShopPurchase(body);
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
        if (!item) throw new NotFoundException('Shop product not found.');

        const key = { save_id: save._id, request_id: input.requestId };
        const existing = await this.purchases
          .findOne(key)
          .session(session)
          .exec();
        if (existing) {
          if (
            String(existing.item_id) !== String(item._id) ||
            existing.quantity !== input.quantity ||
            existing.merchant !== 'shop'
          ) {
            throw new ConflictException(
              'Request ID already used for another purchase.',
            );
          }
          return existing.toObject();
        }

        const cost = getPurchaseCost(item.price, item.currency, input.quantity);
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
              merchant: 'shop',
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
