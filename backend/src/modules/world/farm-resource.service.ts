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

// Server-authoritative quantities and cooldowns. Physical proximity is not yet authoritative.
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
  async status(userId: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(userId)) throw new BadRequestException("Invalid account.");
    const save = await this.saves.findOne({user_id:new Types.ObjectId(userId),slot:"main",start_completed:true}).exec();
    if (!save) throw new NotFoundException("Started save not found.");
    return {cooldowns:Object.fromEntries(Object.keys(FARM_NODES).map(node=>[node,save.farm_cooldowns?.get(node)??0])), now:Date.now()};
  }
  // Internal path reserved for an authoritative movement service.
  async collectVerifiedInteraction(userId:string,node:string){return this.collectNode(userId,node);}
  // Bounded node claim, NOT proof of physical movement. Server owns item and cooldown.
  // The previous cooldown acts as the version: the same claim cannot grant twice.
  async claimBoundedNode(userId:string,node:string,expectedReadyAt:number){
    if(!Number.isSafeInteger(expectedReadyAt)||expectedReadyAt<0)throw new BadRequestException("Invalid cooldown version.");
    return this.collectNode(userId,node,expectedReadyAt);
  }
  private async collectNode(userId: string, node: string, expectedReadyAt?: number) {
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
        if (expectedReadyAt !== undefined && current !== expectedReadyAt)
          throw new ConflictException("Resource changed. Reload before retrying.");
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
