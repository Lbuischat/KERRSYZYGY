import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectConnection, InjectModel } from "@nestjs/mongoose";
import { ClientSession, Connection, Model, Types } from "mongoose";
import { Save, SaveDocument } from "../accounts/save.schema";
import { Item, ItemDocument } from "../inventory/item.schema";
import { Inventory, InventoryDocument } from "../inventory/inventory.schema";
import { PurchasesService } from "../purchases/purchases.service";
import { MAX_PROGRESS, progressFromItem } from "../purchases/progression";
import { mineResource, MINE_NODES, WOOD_NODES } from "./resource-rules";

// Values from ForgeRuntime and its wallet.reward callback in GameWorld.
export const FORGE_QUEST_MATERIALS = {
  "forge-iron": 3,
  "forge-wood": 2,
  "forge-crystal": 1,
} as const;
export const FORGE_QUEST_GEAR = [
  "forge-sword",
  "forge-catalyst",
  "forge-apprentice-armor",
] as const;
export const FORGE_QUEST_REWARD = { xp: 50, credits: 100, shopXp: 25 } as const;
export type ForgeQuestCommand = "accept" | "receive-pickaxe" | "complete";
export function parseForgeQuestCommand(raw: unknown): ForgeQuestCommand {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).length !== 1 ||
    !Object.prototype.hasOwnProperty.call(raw, "action")
  )
    throw new BadRequestException("Invalid forge quest command.");
  const action = (raw as { action: unknown }).action;
  if (
    action !== "accept" &&
    action !== "receive-pickaxe" &&
    action !== "complete"
  )
    throw new BadRequestException("Invalid forge quest command.");
  return action;
}
export function forgeQuestState(
  save: Pick<
    Save,
    | "forge_quest_stage"
    | "forge_guardian_defeated"
    | "forge_mined_nodes"
    | "forge_wood_nodes"
    | "forge_trade_unlocked"
  >,
) {
  const stage = save.forge_quest_stage ?? 0;
  const mined = save.forge_mined_nodes ?? [];
  const wood = save.forge_wood_nodes ?? [];
  if (
    ![0, 1, 2, 3].includes(stage) ||
    !Array.isArray(mined) ||
    !Array.isArray(wood) ||
    mined.some((n) => !Object.prototype.hasOwnProperty.call(MINE_NODES, n)) ||
    wood.some((n) => !(WOOD_NODES as readonly string[]).includes(n)) ||
    new Set(mined).size !== mined.length ||
    new Set(wood).size !== wood.length ||
    (stage === 3) !== (save.forge_trade_unlocked === true)
  )
    throw new ConflictException("Forge quest requires reconciliation.");
  return {
    stage,
    guardianDefeated: save.forge_guardian_defeated === true,
    mined: [...mined],
    wood: [...wood],
    unlocked: save.forge_trade_unlocked === true,
  };
}
function checkedBalance(value: number, increase: number) {
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_PROGRESS - increase
  )
    throw new ConflictException("Invalid reward balance.");
  return value + increase;
}

@Injectable()
export class ForgeQuestService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Save.name) private readonly saves: Model<SaveDocument>,
    @InjectModel(Item.name) private readonly items: Model<ItemDocument>,
    @InjectModel(Inventory.name)
    private readonly inventory: Model<InventoryDocument>,
    private readonly purchases: PurchasesService,
  ) {}
  private owner(user: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(user))
      throw new BadRequestException("Invalid account.");
    return { user_id: new Types.ObjectId(user), slot: "main" };
  }
  async get(user: string) {
    const save = await this.saves.findOne(this.owner(user)).exec();
    if (!save) throw new NotFoundException("Save not found.");
    if (!save.start_completed) throw new ForbiddenException("Start not completed.");
    return forgeQuestState(save);
  }
  private async transaction<T>(
    user: string,
    fn: (save: SaveDocument, session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const owner = this.owner(user);
    await this.purchases.ensureReady();
    const session = await this.connection.startSession();
    try {
      const result = await session.withTransaction(async () => {
        const save = await this.saves.findOne(owner).session(session).exec();
        if (!save) throw new NotFoundException("Save not found.");
        if (!save.start_completed)
          throw new ForbiddenException("Start not completed.");
        return fn(save, session);
      });
      if (result === undefined)
        throw new ServiceUnavailableException(
          "Forge quest result unavailable.",
        );
      return result;
    } finally {
      await session.endSession();
    }
  }
  private async update(
    save: SaveDocument,
    session: ClientSession,
    changes: Partial<Save>,
  ) {
    // The save is written in the same transaction as inventory. Concurrent mutations
    // of this document conflict at MongoDB and are retried by withTransaction.
    const result = await this.saves
      .updateOne(
        { _id: save._id, user_id: save.user_id, slot: "main" },
        { $set: changes },
        { session, runValidators: true },
      )
      .exec();
    if (result.matchedCount !== 1) throw new ConflictException("Save changed.");
    return forgeQuestState({ ...forgeQuestStateSource(save), ...changes });
  }
  private async stock(
    save: SaveDocument,
    session: ClientSession,
    code: string,
  ) {
    const item = await this.items.findOne({ code }).session(session).exec();
    if (!item) throw new ServiceUnavailableException("Forge item unavailable.");
    const key = { save_id: save._id, item_id: item._id };
    const row = await this.inventory.findOne(key).session(session).exec();
    const quantity = row?.quantity ?? 0;
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > MAX_PROGRESS
    )
      throw new ConflictException("Invalid inventory quantity.");
    return { key, quantity };
  }
  private async grant(
    save: SaveDocument,
    session: ClientSession,
    code: string,
    unique = false,
  ) {
    const { key, quantity } = await this.stock(save, session, code);
    if (unique && quantity > 0) return;
    if (quantity >= MAX_PROGRESS)
      throw new ConflictException("Inventory limit reached.");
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
  }
  async command(user: string, raw: unknown) {
    const action = parseForgeQuestCommand(raw);
    return this.transaction(user, async (save, session) => {
      const state = forgeQuestState(save);
      if (action === "accept")
        return state.stage >= 1
          ? state
          : this.update(save, session, { forge_quest_stage: 1 });
      if (action === "receive-pickaxe") {
        if (state.stage < 1)
          throw new ForbiddenException("Accept the quest first.");
        if (state.stage >= 2) return state;
        const next = await this.update(save, session, { forge_quest_stage: 2 });
        await this.grant(save, session, "forge-pickaxe", true);
        return next;
      }
      if (state.stage === 3) return state;
      if (state.stage !== 2 || !state.guardianDefeated)
        throw new ForbiddenException("Forge quest requirements not met.");
      const progress = progressFromItem(save, {
        usable: true,
        effect: { type: "xp", value: FORGE_QUEST_REWARD.xp },
      });
      const next = await this.update(save, session, {
        ...progress,
        credits: checkedBalance(save.credits, FORGE_QUEST_REWARD.credits),
        shop_xp: checkedBalance(save.shop_xp, FORGE_QUEST_REWARD.shopXp),
        forge_quest_stage: 3,
        forge_trade_unlocked: true,
      });
      for (const [code, amount] of Object.entries(FORGE_QUEST_MATERIALS)) {
        const { key, quantity } = await this.stock(save, session, code);
        if (quantity < amount)
          throw new ConflictException("Missing forge materials.");
        const result = await this.inventory
          .updateOne(
            { ...key, quantity: { $gte: amount, $lte: MAX_PROGRESS } },
            { $inc: { quantity: -amount } },
            { session, runValidators: true },
          )
          .exec();
        if (result.matchedCount !== 1)
          throw new ConflictException("Inventory changed.");
      }
      for (const code of FORGE_QUEST_GEAR)
        await this.grant(save, session, code, true);
      return next;
    });
  }
  // INTERNAL ONLY: never call from a controller using client-reported combat results.
  async recordVerifiedGuardianDefeat(user: string) {
    return this.transaction(user, async (save, session) => {
      const state = forgeQuestState(save);
      if (state.guardianDefeated) return state;
      if (state.stage < 2) throw new ForbiddenException("Receive the pickaxe before the guardian encounter.");
      const pickaxe = await this.stock(save, session, "forge-pickaxe");
      if (pickaxe.quantity < 1) throw new ForbiddenException("Pickaxe required.");
      return this.update(save, session, { forge_guardian_defeated: true });
    });
  }
  // INTERNAL ONLY: an authoritative interaction service must verify proximity and hits.
  async collectVerifiedWood(user: string, node: string) {
    if (!(WOOD_NODES as readonly string[]).includes(node))
      throw new BadRequestException("Unknown wood node.");
    return this.transaction(user, async (save, session) => {
      const state = forgeQuestState(save);
      if (state.wood.includes(node)) return state;
      const next = await this.update(save, session, {
        forge_wood_nodes: [...state.wood, node],
      });
      await this.grant(save, session, "forge-wood");
      return next;
    });
  }
  async collectVerifiedOre(user: string, node: string, verifiedHits: number) {
    return this.transaction(user, async (save, session) => {
      const state = forgeQuestState(save);
      if (state.mined.includes(node)) return state;
      const pickaxe = await this.stock(save, session, "forge-pickaxe");
      const reward = mineResource(node, {
        guardianDefeated: state.guardianDefeated,
        hasPickaxe: pickaxe.quantity > 0,
        questStage: state.stage,
        angularLevel: save.current_levels - 1,
        hits: verifiedHits,
        mined: state.mined,
      });
      const next = await this.update(save, session, {
        forge_mined_nodes: [...state.mined, node],
      });
      await this.grant(save, session, reward.itemCode);
      return next;
    });
  }
}
function forgeQuestStateSource(save: SaveDocument) {
  return {
    forge_quest_stage: save.forge_quest_stage,
    forge_guardian_defeated: save.forge_guardian_defeated,
    forge_mined_nodes: save.forge_mined_nodes,
    forge_wood_nodes: save.forge_wood_nodes,
    forge_trade_unlocked: save.forge_trade_unlocked,
  };
}
