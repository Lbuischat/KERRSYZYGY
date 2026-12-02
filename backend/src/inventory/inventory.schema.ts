import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, Schema as MongooseSchema } from 'mongoose';
import { Save } from '../saves/save.schema';
import { Item } from '../items/item.schema';

export type InventoryDocument = HydratedDocument<Inventory>;

@Schema({ collection: 'inventory' })
export class Inventory {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Save.name, required: true })
  save_id!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Item.name, required: true })
  item_id!: Types.ObjectId;

  @Prop({
    type: Number,
    required: true,
    // Keep zero-quantity rows: they prevent repeated starter grants.
    min: 0,
    max: 2147483647,
    validate: Number.isSafeInteger,
  })
  quantity!: number;
}

export const InventorySchema = SchemaFactory.createForClass(Inventory);

InventorySchema.index({ save_id: 1, item_id: 1 }, { unique: true });
