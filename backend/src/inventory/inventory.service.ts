import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SavesService } from '../saves/saves.service';
import { EQUIPMENT_SLOTS, emptyEquipment } from '../saves/save.schema';
import type { EquipmentSlots } from '../saves/save.schema';
import { Item, ItemDocument } from '../items/item.schema';
import { ITEM_CATALOG, STARTER_ITEMS } from '../items/item-catalog';
import { Inventory, InventoryDocument } from './inventory.schema';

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
    for (const item of ITEM_CATALOG) {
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Invalid hotbar data.');
    }
    const data = body as Record<string, unknown>;
    if (Object.keys(data).length !== 1 || !Array.isArray(data['slots'])) {
      throw new BadRequestException('Only slots is allowed.');
    }
    const requested: unknown[] = data['slots'];
    if (requested.length !== 3) {
      throw new BadRequestException('Exactly three slots are required.');
    }

    const slots: (string | null)[] = [];
    const seen = new Set<string>();
    for (const entry of requested) {
      if (entry === null) {
        slots.push(null);
        continue;
      }
      if (
        typeof entry !== 'string' ||
        !/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry)
      ) {
        throw new BadRequestException('Invalid item code.');
      }
      if (seen.has(entry)) {
        throw new BadRequestException('An item cannot occupy two slots.');
      }
      seen.add(entry);
      slots.push(entry);
    }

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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Invalid equipment data.');
    }
    const data = body as Record<string, unknown>;
    if (
      Object.keys(data).length !== 1 ||
      !data['equipment'] ||
      typeof data['equipment'] !== 'object' ||
      Array.isArray(data['equipment'])
    ) {
      throw new BadRequestException('Only equipment is allowed.');
    }
    const requested = data['equipment'] as Record<string, unknown>;
    if (
      Object.keys(requested).length !== EQUIPMENT_SLOTS.length ||
      !EQUIPMENT_SLOTS.every((slot) =>
        Object.prototype.hasOwnProperty.call(requested, slot),
      )
    ) {
      throw new BadRequestException(
        'Exactly four equipment slots are required.',
      );
    }

    const equipment = emptyEquipment();
    const seen = new Set<string>();
    for (const slot of EQUIPMENT_SLOTS) {
      const code = requested[slot];
      if (code === null) continue;
      if (typeof code !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(code)) {
        throw new BadRequestException('Invalid item code.');
      }
      if (seen.has(code)) {
        throw new BadRequestException('An item cannot occupy two slots.');
      }
      seen.add(code);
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
      equipment[slot] = code;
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
}
