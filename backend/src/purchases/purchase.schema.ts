import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { Item } from '../items/item.schema';
import { Save } from '../saves/save.schema';

export type PurchaseDocument = HydratedDocument<Purchase>;

// Original DER fields are retained; request_id makes a retry idempotent.
@Schema({ collection: 'purchases' })
export class Purchase {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Save.name, required: true })
  save_id!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Item.name, required: true })
  item_id!: Types.ObjectId;

  @Prop({
    type: Number,
    required: true,
    min: 1,
    validate: Number.isSafeInteger,
  })
  quantity!: number;

  @Prop({
    type: Number,
    required: true,
    min: 1,
    validate: Number.isSafeInteger,
  })
  unit_price!: number;

  @Prop({
    type: Number,
    required: true,
    min: 1,
    validate: Number.isSafeInteger,
  })
  total_price!: number;

  @Prop({ type: String, required: true, enum: ['credits', 'xp'] })
  currency!: 'credits' | 'xp';

  @Prop({ type: Date, required: true, default: Date.now })
  purchased_at!: Date;

  @Prop({ type: String, required: true })
  request_id!: string;

  @Prop({ type: String, required: true })
  merchant!: string;
}

export const PurchaseSchema = SchemaFactory.createForClass(Purchase);

// Older academic records without a request identifier remain valid in MongoDB.
PurchaseSchema.index(
  { save_id: 1, request_id: 1 },
  {
    unique: true,
    partialFilterExpression: { request_id: { $type: 'string' } },
  },
);
PurchaseSchema.index({ save_id: 1, purchased_at: -1 });
