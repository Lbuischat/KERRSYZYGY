import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectConnection, InjectModel } from "@nestjs/mongoose";
import { Connection, Model, Types } from "mongoose";
import { Save, SaveDocument } from "../accounts/save.schema";
import { Item, ItemDocument } from "../inventory/item.schema";
import { Inventory, InventoryDocument } from "../inventory/inventory.schema";
import { FARM_NODES, farmResource } from "./resource-rules";
import { PurchasesService } from "../purchases/purchases.service";

// Internal server operation only. No controller exposes this method. A future
// authoritative movement/interaction system must verify the node and event.
@Injectable()
export class FarmResourceService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Save.name) private readonly saves: Model<SaveDocument>,
    @InjectModel(Item.name) private readonly items: Model<ItemDocument>,
    @InjectModel(Inventory.name)
    private readonly inventory: Model<InventoryDocument>,
    private readonly purchases: PurchasesService,
  ) {}
  async collectVerifiedInteraction(userId: string, node: string) {
    if (
      !/^[a-fA-F0-9]{24}$/.test(userId) ||
      !Object.prototype.hasOwnProperty.call(FARM_NODES, node)
    )
      throw new BadRequestException("Invalid farm interaction.");
    await this.purchases.ensureReady();
    const session = await this.connection.startSession();
    try {
      const result = await session.withTransaction(async () => {
        const save = await this.saves
          .findOne({ user_id: new Types.ObjectId(userId), slot: "main" })
          .session(session)
          .exec();
        if (!save) throw new NotFoundException("Save not found.");
        if (!save.start_completed)
          throw new ConflictException("Start not completed.");
        const now = Date.now();
        const current = save.farm_cooldowns?.get(node) ?? 0;
        const reward = farmResource(node, current, now);
        const item = await this.items
          .findOne({ code: reward.itemCode })
          .session(session)
          .exec();
        if (!item)
          throw new ServiceUnavailableException("Farm item unavailable.");
        const key = { save_id: save._id, item_id: item._id };
        const stock = await this.inventory.findOne(key).session(session).exec();
        const quantity = stock?.quantity ?? 0;
        if (
          !Number.isSafeInteger(quantity) ||
          quantity < 0 ||
          quantity >= 2147483647
        )
          throw new ConflictException("Inventory quantity limit reached.");
        // The save write serializes concurrent harvests. Node IDs come only from FARM_NODES.
        const path = `farm_cooldowns.${node}`;
        const changed = await this.saves
          .updateOne(
            {
              _id: save._id,
              $or: [{ [path]: { $exists: false } }, { [path]: current }],
            },
            { $set: { [path]: reward.readyAt } },
            { session, runValidators: true },
          )
          .exec();
        if (changed.matchedCount !== 1)
          throw new ConflictException("Resource changed.");
        await this.inventory
          .updateOne(
            key,
            { $inc: { quantity: 1 } },
            {
              session,
              upsert: true,
              runValidators: true,
              setDefaultsOnInsert: false,
            },
          )
          .exec();
        return {
          node,
          itemCode: reward.itemCode,
          quantity: 1,
          readyAt: reward.readyAt,
        };
      });
      if (!result)
        throw new ServiceUnavailableException(
          "Farm interaction result unavailable.",
        );
      return result;
    } finally {
      await session.endSession();
    }
  }
}
