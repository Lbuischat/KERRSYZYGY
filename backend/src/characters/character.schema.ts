import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongoSchema, Types } from 'mongoose';

// DER: characters is the canonical catalogue; existing sample records are retained.
// The real Angular catalogue has a passive, not independently levelled skills.
@Schema({ collection: 'characters' })
export class Character {
  @Prop({ type: String, required: true }) code!: string;
  @Prop({ type: String, required: true }) name!: string;
  @Prop({ type: String, required: true }) character_class!: string;
  @Prop({ type: String, required: true }) weapon!: string;
  @Prop({ type: MongoSchema.Types.Mixed, required: true }) passive!: { name: string; kind: string; percent: number };
}
export type CharacterDocument = HydratedDocument<Character>;
export const CharacterSchema = SchemaFactory.createForClass(Character);
CharacterSchema.index({code:1}, {unique:true, partialFilterExpression:{code:{$type:'string'}}});

// DER link: level and health remain authoritative in saves, not a second mutable copy.
@Schema({ collection: 'playercharacters' })
export class PlayerCharacter {
  @Prop({type:MongoSchema.Types.ObjectId, ref:'Save', required:true}) save_id!:Types.ObjectId;
  @Prop({type:MongoSchema.Types.ObjectId, ref:Character.name, required:true}) character_id!:Types.ObjectId;
  @Prop({type:String, enum:['selected'], required:true}) slot!:'selected';
  @Prop({type:Date, required:true}) selected_at!:Date;
}
export type PlayerCharacterDocument = HydratedDocument<PlayerCharacter>;
export const PlayerCharacterSchema = SchemaFactory.createForClass(PlayerCharacter);
PlayerCharacterSchema.index({save_id:1,slot:1},{unique:true,partialFilterExpression:{slot:'selected'}});
