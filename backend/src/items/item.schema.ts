import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type ItemDocument = HydratedDocument<Item>;

@Schema({ collection: 'items' })
export class Item {
  // Stable identifier used by the Angular catalog; MongoDB keeps its ObjectId.
  @Prop({ type: String, required: true, trim: true })
  code!: string;

  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, required: true })
  description!: string;

  @Prop({ type: String, required: true })
  category!: string;

  @Prop({ type: String, required: true })
  type!: string;

  @Prop({ type: Number, min: 0 })
  price?: number;

  @Prop({ type: String, enum: ['credits', 'xp'] })
  currency?: string;

  @Prop({ type: String })
  subcategory?: string;

  @Prop({ type: String })
  inventory_category?: string;

  @Prop({ type: String })
  icon?: string;

  @Prop({ type: String })
  rarity?: string;

  @Prop({ type: Boolean })
  usable?: boolean;

  @Prop({ type: Number, min: 1 })
  max_stack?: number;

  @Prop({ type: MongooseSchema.Types.Mixed })
  gear?: Record<string, unknown>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  buff?: Record<string, unknown> | null;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  effect?: Record<string, unknown> | null;
}

export const ItemSchema = SchemaFactory.createForClass(Item);

// Academic documents without a code are not silently migrated or overwritten.
ItemSchema.index(
  { code: 1 },
  { unique: true, partialFilterExpression: { code: { $type: 'string' } } },
);
