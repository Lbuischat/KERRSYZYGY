import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SavesService } from '../saves/saves.service';
import { Save, EQUIPMENT_SLOTS, emptyEquipment } from '../saves/save.schema';
import type { EquipmentSlots } from '../saves/save.schema';
import { Item, ItemDocument } from '../items/item.schema';
import { ITEM_CATALOG, STARTER_ITEMS } from '../items/item-catalog';
import { VILLAGE_ITEM_CATALOG } from '../items/village-item-catalog';
import { Inventory, InventoryDocument } from './inventory.schema';
import { parseHotbar, parseEquipment, parseLoadout } from './inventory-input.dto';
import { validateLoadoutOwnership } from './loadout-rules';

@Injectable()
export class InventoryService implements OnModuleInit {
  constructor(
    @InjectModel(Inventory.name)
    private readonly inventoryModel: Model<InventoryDocument>,
    @InjectModel(Item.name)
    private readonly itemModel: Model<ItemDocument>,
    private readonly savesService: SavesService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.itemModel.init();
    await this.inventoryModel.init();

    // Update the known definitions without replacing MongoDB ObjectIds.
    for (const item of [...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG]) {
      await this.itemModel
        .updateOne(
          { code: item.code },
          { $set: item },
          { upsert: true, runValidators: true },
        )
        .exec();
    }
  }

  private async requireSave(userId: string) {
    const save = await this.savesService.getCurrentSave(userId);
    if (!save) {
      throw new NotFoundException('Save not found.');
    }
    return save;
  }

  // Canonical catalog for rendering inventory, including non-sale resources.
  // This endpoint is read-only; owning a definition never implies owning an item.
  async getCatalog() {
    const codes = [...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG].map(
      (item) => item.code,
    );
    return this.itemModel
      .find({ code: { $in: codes } })
      .select(
        'code name description category type price currency subcategory inventory_category icon rarity usable max_stack gear buff effect',
      )
      .sort({ code: 1 })
      .lean()
      .exec();
  }

  async getCurrentInventory(userId: string) {
    const save = await this.requireSave(userId);
    return this.inventoryModel
      .find({ save_id: save._id, quantity: { $gt: 0 } })
      .sort({ _id: 1 })
      .populate('item_id')
      .lean()
      .exec();
  }

  async initializeInventory(userId: string) {
    const save = await this.requireSave(userId);

    // No client-supplied item identifiers or quantities. Never refill a row.
    // Future consumption must retain zero-quantity rows for starter items.
    for (const starter of STARTER_ITEMS) {
      const item = await this.itemModel.findOne({ code: starter.code }).exec();
      if (!item) {
        throw new NotFoundException('Starter item not found.');
      }
      const filter = { save_id: save._id, item_id: item._id };
      try {
        await this.inventoryModel
          .updateOne(
            filter,
            { $setOnInsert: { quantity: starter.quantity } },
            { upsert: true, runValidators: true },
          )
          .exec();
      } catch (error: unknown) {
        // Two concurrent initializations can race on the unique index.
        if (
          typeof error !== 'object' ||
          error === null ||
          !('code' in error) ||
          error.code !== 11000 ||
          !(await this.inventoryModel.exists(filter))
        ) {
          throw error;
        }
      }
    }

    return this.getCurrentInventory(userId);
  }

  async getHotbar(userId: string) {
    const save = await this.requireSave(userId);
    return save.hotbar ?? [null, null, null];
  }

  async updateHotbar(userId: string, body: unknown) {
    const save = await this.requireSave(userId);
    const { slots } = parseHotbar(body);
    const seen = slots.filter((code): code is string => code !== null);

    // The caller cannot supply another save or create inventory items.
    for (const code of seen) {
      const item = await this.itemModel.findOne({ code }).exec();
      if (!item) {
        throw new BadRequestException(`Unknown item: ${code}.`);
      }
      if (!item.gear && !(item.usable && (item.buff || item.effect))) {
        throw new BadRequestException(`Item cannot be assigned: ${code}.`);
      }
      const owned = await this.inventoryModel.exists({
        save_id: save._id,
        item_id: item._id,
        quantity: { $gt: 0 },
      });
      // Retain previously assigned shortcuts when their stack runs out,
      // matching Angular's behavior. Never allow a new unowned shortcut.
      if (!owned && !save.hotbar?.includes(code)) {
        throw new BadRequestException(
          `Item is not in your inventory: ${code}.`,
        );
      }
    }

    const updated: unknown = await save
      .updateOne({ $set: { hotbar: slots } }, { runValidators: true })
      .exec();
    if (
      typeof updated !== 'object' ||
      updated === null ||
      !('matchedCount' in updated) ||
      updated.matchedCount !== 1
    ) {
      throw new NotFoundException('Save not found.');
    }
    return slots;
  }

  async getEquipment(userId: string): Promise<EquipmentSlots> {
    const save = await this.requireSave(userId);
    const result = emptyEquipment();
    const codes = EQUIPMENT_SLOTS.map((slot) => save.equipment?.[slot]).filter(
      (code): code is string => typeof code === 'string',
    );
    if (codes.length === 0) return result;

    // Read the catalog and ownership in batches; do not cache across requests.
    const items = await this.itemModel
      .find({ code: { $in: codes } })
      .select({ _id: 1, code: 1, gear: 1 })
      .lean()
      .exec();
    const itemsByCode = new Map(items.map((item) => [item.code, item]));
    const validItems = EQUIPMENT_SLOTS.flatMap((slot) => {
      const code = save.equipment?.[slot];
      if (typeof code !== 'string') return [];
      const item = itemsByCode.get(code);
      return item?.gear?.['slot'] === slot ? [{ slot, code, item }] : [];
    });
    if (validItems.length === 0) return result;

    const owned = await this.inventoryModel
      .find({
        save_id: save._id,
        item_id: { $in: validItems.map(({ item }) => item._id) },
        quantity: { $gt: 0 },
      })
      .select({ _id: 0, item_id: 1 })
      .lean()
      .exec();
    const ownedIds = new Set(owned.map((row) => String(row.item_id)));
    for (const { slot, code, item } of validItems) {
      if (ownedIds.has(String(item._id))) result[slot] = code;
    }
    return result;
  }

  async updateEquipment(
    userId: string,
    body: unknown,
  ): Promise<EquipmentSlots> {
    const save = await this.requireSave(userId);
    const { equipment } = parseEquipment(body);
    for (const slot of EQUIPMENT_SLOTS) {
      const code = equipment[slot];
      if (code === null) continue;
      const item = await this.itemModel.findOne({ code }).exec();
      if (!item || item.gear?.['slot'] !== slot) {
        throw new BadRequestException(
          `Item is not valid for slot ${slot}: ${code}.`,
        );
      }
      const owned = await this.inventoryModel.exists({
        save_id: save._id,
        item_id: item._id,
        quantity: { $gt: 0 },
      });
      if (!owned) {
        throw new BadRequestException(
          `Item is not in your inventory: ${code}.`,
        );
      }
    }
    const updated: unknown = await save
      .updateOne({ $set: { equipment } }, { runValidators: true })
      .exec();
    if (
      typeof updated !== 'object' ||
      updated === null ||
      !('matchedCount' in updated) ||
      updated.matchedCount !== 1
    ) {
      throw new NotFoundException('Save not found.');
    }
    return equipment;
  }

  // Update both loadout fields atomically; never write a wallet or inventory quantity.
  async updateLoadout(userId: string, body: unknown) {
    const requested = parseLoadout(body);
    const save = await this.requireSave(userId);
    const model = this.inventoryModel.db.model<Save>(Save.name);
    const session = await this.inventoryModel.db.startSession();
    try {
      return await session.withTransaction(async () => {
        const current = await model.findOne({_id:save._id,user_id:save.user_id,slot:'main'}).session(session).lean().exec();
        if (!current) throw new NotFoundException('Save not found.');
        const codes = [...new Set([...requested.slots,...Object.values(requested.equipment)].filter((code): code is string => code !== null))];
        const items = await this.itemModel.find({code:{$in:codes}}).session(session).lean().exec();
        const owned = await this.inventoryModel.find({save_id:save._id,item_id:{$in:items.map(item=>item._id)},quantity:{$gt:0}}).session(session).lean().exec();
        validateLoadoutOwnership(requested, items, new Set(owned.map(row=>String(row.item_id))), current.hotbar ?? []);
        const update = await model.updateOne({_id:save._id,user_id:save.user_id,slot:'main'},{$set:{hotbar:requested.slots,equipment:requested.equipment}},{session,runValidators:true}).exec();
        if (update.matchedCount !== 1) throw new NotFoundException('Save not found.');
        return requested;
      });
    } finally { await session.endSession(); }
  }

}
