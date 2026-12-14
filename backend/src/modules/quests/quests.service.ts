import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { SavesService } from "../accounts/saves.service";
import { PlayerQuest, PlayerQuestDocument } from "./playerquest.schema";
import {
  parsePersonalQuest,
  parseQuestCommand,
  questTransition,
} from "./quest-input";

@Injectable()
export class QuestsService {
  constructor(
    private readonly saves: SavesService,
    @InjectModel(PlayerQuest.name)
    private readonly quests: Model<PlayerQuestDocument>,
  ) {}
  private async owner(user: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(user))
      throw new BadRequestException("Invalid account.");
    const save = await this.saves.getCurrentSave(user);
    if (!save) throw new NotFoundException("Save not found.");
    return { save_id: save._id, kind: "personal" as const };
  }
  async list(user: string, before?: string) {
    const owner = await this.owner(user);
    if (
      before !== undefined &&
      (typeof before !== "string" || !/^[a-fA-F0-9]{24}$/.test(before))
    )
      throw new BadRequestException("Invalid cursor.");
    const rows = await this.quests
      .find({
        ...owner,
        ...(before ? { _id: { $lt: new Types.ObjectId(before) } } : {}),
      })
      .sort({ _id: -1 })
      .limit(51)
      .lean()
      .exec();
    const tasks = rows.slice(0, 50);
    return {
      tasks,
      nextCursor: rows.length > 50 ? String(tasks[49]._id) : null,
    };
  }
  async create(user: string, raw: unknown) {
    const d = parsePersonalQuest(raw);
    const key = { ...(await this.owner(user)), client_id: d.clientId };
    await this.quests.init();
    const indexes = await this.quests.listIndexes();
    if (
      !indexes.some(
        (i) =>
          i.unique === true &&
          !i.sparse &&
          (!i.collation || i.collation.locale === "simple") &&
          JSON.stringify(i.key) ===
            JSON.stringify({ save_id: 1, client_id: 1 }) &&
          (!i.partialFilterExpression ||
            JSON.stringify(i.partialFilterExpression) ===
              JSON.stringify({ kind: "personal" })),
      )
    ) {
      throw new ServiceUnavailableException("Quest storage is not ready.");
    }
    const fields = {
      title: d.title,
      details: d.details,
      mode: d.mode,
      difficulty: d.difficulty,
      duration_seconds: d.durationSeconds,
    };
    let row: PlayerQuestDocument | null;
    try {
      row = await this.quests
        .findOneAndUpdate(
          key,
          { $setOnInsert: { ...key, ...fields } },
          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        )
        .exec();
    } catch (err) {
      if ((err as { code?: number })?.code !== 11000) throw err;
      row = await this.quests.findOne(key).exec();
    }
    if (!row || Object.entries(fields).some(([k, v]) => row!.get(k) !== v))
      throw new ConflictException("Quest ID already used.");
    return row;
  }
  async change(user: string, id: string, raw: unknown) {
    if (!/^[a-fA-F0-9]{24}$/.test(id))
      throw new BadRequestException("Invalid quest ID.");
    const input = parseQuestCommand(raw);
    const key = { ...(await this.owner(user)), _id: new Types.ObjectId(id) };
    const task = await this.quests.findOne(key).exec();
    if (!task) throw new NotFoundException("Quest not found.");
    if (task.revision !== input.revision)
      throw new ConflictException("Quest changed. Reload before retrying.");
    const changes = questTransition(task, input.action, new Date());
    const result = await this.quests
      .findOneAndUpdate(
        { ...key, revision: input.revision },
        { $set: changes, $inc: { revision: 1 } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result)
      throw new ConflictException("Quest changed. Reload before retrying.");
    return result;
  }
}
