import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types, Schema as MongooseSchema } from "mongoose";
import { User } from "./user.schema";
import { PlayerProfile, PlayerProfileSchema } from "./player-profile.schema";
import { emptyUpgrades, UPGRADE_LIMITS } from "../purchases/progression";
import type { PermanentUpgrades } from "../purchases/progression";

import type { DailyState } from '../quests/daily-rules';

export type SaveDocument = HydratedDocument<Save>;

export const EQUIPMENT_SLOTS = [
  "melee",
  "ranged",
  "armor",
  "accessory",
] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];
export type EquipmentSlots = Record<EquipmentSlot, string | null>;

export function emptyEquipment(): EquipmentSlots {
  return { melee: null, ranged: null, armor: null, accessory: null };
}

const EquipmentSchema = new MongooseSchema<EquipmentSlots>(
  {
    melee: { type: String, default: null },
    ranged: { type: String, default: null },
    armor: { type: String, default: null },
    accessory: { type: String, default: null },
  },
  { _id: false },
);

@Schema({
  collection: "saves",
  timestamps: {
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
})
export class Save {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: User.name,
    required: true,
  })
  user_id!: Types.ObjectId;

  @Prop({ type: String, enum: ["main"] })
  slot?: string;

  @Prop({ type: String, default: "world" })
  current_location!: string;

  @Prop({ type: Number, required: true, default: 1, min: 1 })
  current_levels!: number;

  @Prop({ type: Number, required: true, default: 100, min: 0 })
  current_health!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  sol!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  singularities!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  prism!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  xp!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  credits!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  shop_xp!: number;

  @Prop({ type: Number, default: 1, min: 1 })
  world_level!: number;

  @Prop({ type: Boolean, default: false })
  tutorial_completed!: boolean;

  @Prop({ type: Boolean, default: false })
  start_completed!: boolean;

  @Prop({ type: PlayerProfileSchema, default: undefined })
  profile?: PlayerProfile;

  // Starter grants are initialized once, inside the same transaction as inventory.
  @Prop({ type: Boolean, default: false })
  starter_inventory_initialized?: boolean;

  // Stable Angular item codes, not MongoDB ObjectIds. One hotbar per save.
  @Prop({
    type: [String],
    default: () => [null, null, null],
    validate: {
      validator: (slots: (string | null)[]) =>
        Array.isArray(slots) &&
        slots.length === 3 &&
        slots.every((slot) => slot === null || typeof slot === "string") &&
        new Set(slots.filter((slot) => slot !== null)).size ===
          slots.filter((slot) => slot !== null).length,
      message: "Invalid hotbar slots.",
    },
  })
  hotbar?: (string | null)[];

  @Prop({ type: EquipmentSchema, default: emptyEquipment })
  equipment?: EquipmentSlots;

  // Server-owned milestone; only a validated quest completion may unlock Brann.
  @Prop({ type: Boolean, default: false })
  forge_trade_unlocked?: boolean;

  // Server-managed state of O Despertar da Forja. Never accept these fields from a client.
  @Prop({ type: Number, enum: [0, 1, 2, 3], default: 0 })
  forge_quest_stage?: number;

  @Prop({ type: Boolean, default: false })
  forge_guardian_defeated?: boolean;

  @Prop({ type: [String], default: () => [] })
  forge_mined_nodes?: string[];

  @Prop({ type: [String], default: () => [] })
  forge_wood_nodes?: string[];

  // Permanent bonuses are written only by a validated item-use transaction.
  @Prop({
    type: new MongooseSchema<PermanentUpgrades>(
      Object.fromEntries(
        Object.entries(UPGRADE_LIMITS).map(([key, max]) => [
          key,
          { type: Number, default: 0, min: 0, max },
        ]),
      ),
      { _id: false },
    ),
    default: emptyUpgrades,
  })
  permanent_upgrades?: PermanentUpgrades;

  // Current paid Sirius discovery (virtual credits only).
  @Prop({ type: String, maxlength: 24 })
  astronomical_observation_id?: string;

  @Prop({ type: Number, min: 0 })
  astronomical_observation_expires_at?: number;

  // Visual map discovery only; not proof of position or quest completion.
  @Prop({ type: [String], enum: ["village", "farm"], default: () => [] })
  visual_discoveries?: string[];

  // Fixed one-time exploration reward, granted only by the server.
  @Prop({ type: Boolean, default: false })
  lyra_treasure_claimed?: boolean;

  // Server-managed farm respawn times, never writable by a client.
  @Prop({ type: Map, of: Number, default: () => new Map() })
  farm_cooldowns?: Map<string, number>;

  // Optional cloud settings; absent on older saves. Never a source of combat state.
  @Prop({ type: MongooseSchema.Types.Mixed, default: undefined })
  cloud_preferences?: Record<string, unknown>;

  @Prop({ type: Number, min: 0, default: 0, validate: Number.isSafeInteger })
  preferences_revision?: number;

  // Visual resume hint, not authoritative position. The client must collision-check it.
  @Prop({type: new MongooseSchema({x:{type:Number,required:true,min:0,max:2500},y:{type:Number,required:true,min:0,max:2500}},{_id:false}),default:undefined})
  resume_position?: {x:number;y:number};

  @Prop({type:Number,default:0,min:0,validate:Number.isSafeInteger})
  checkpoint_revision?: number;

  // Daily state is committed atomically with server rewards; no client-owned counter.
  @Prop({type:new MongooseSchema({date:{type:String,required:true},order:{type:[Number],required:true},completed:{type:Number,min:0,max:10,required:true},changes:{type:Number,min:0,max:3,required:true},revision:{type:Number,min:0,max:13,required:true}},{_id:false}),default:undefined})
  daily_progress?:DailyState;

  created_at!: Date;

  updated_at!: Date;
}

export const SaveSchema = SchemaFactory.createForClass(Save);

SaveSchema.index(
  { user_id: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      slot: "main",
    },
  },
);
