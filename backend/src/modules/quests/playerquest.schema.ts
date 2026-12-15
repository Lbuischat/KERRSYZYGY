import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongoSchema, Types } from "mongoose";
import { Save } from "../accounts/save.schema";

// DER: playerquests keeps save_id, quest_id, status, assigned_at, completed_at.
// Personal tasks have no shared quest template. They are explicitly non-rewarding.
@Schema({ collection: "playerquests" })
export class PlayerQuest {
  @Prop({ type: MongoSchema.Types.ObjectId, ref: Save.name, required: true })
  save_id!: Types.ObjectId;
  @Prop({ type: MongoSchema.Types.ObjectId, ref: "Quest" })
  quest_id?: Types.ObjectId;
  @Prop({ type: String, enum: ["personal"], required: true }) kind!: "personal";
  @Prop({ type: String, required: true, maxlength: 80 }) client_id!: string;
  @Prop({ type: String, required: true, maxlength: 120 }) title!: string;
  @Prop({ type: String, maxlength: 1000, default: "" }) details!: string;
  @Prop({ type: String, enum: ["normal", "focus"], required: true }) mode!:
    "normal" | "focus";
  @Prop({ type: String, enum: ["easy", "medium", "hard"], required: true })
  difficulty!: string;
  @Prop({ type: Number, min: 0, max: 86400, required: true })
  duration_seconds!: number;
  @Prop({
    type: String,
    enum: ["pending", "active", "completed", "archived"],
    default: "pending",
  })
  status!: string;
  @Prop({ type: Date, required: true, default: Date.now }) assigned_at!: Date;
  @Prop({ type: Date, default: null }) completed_at!: Date | null;
  @Prop({ type: Date, default: null }) started_at!: Date | null;
  @Prop({ type: Date, default: null }) ends_at!: Date | null;
  @Prop({ type: Number, default: 0, min: 0, validate: Number.isSafeInteger })
  revision!: number;
}
export type PlayerQuestDocument = HydratedDocument<PlayerQuest>;
export const PlayerQuestSchema = SchemaFactory.createForClass(PlayerQuest);
PlayerQuestSchema.index(
  { save_id: 1, client_id: 1 },
  { unique: true, partialFilterExpression: { kind: "personal" } },
);
PlayerQuestSchema.index({ save_id: 1, kind: 1, _id: -1 });
