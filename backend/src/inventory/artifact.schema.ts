import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongoSchema, Types } from 'mongoose';
import { UPGRADE_LIMITS } from '../purchases/progression';
import type { UpgradeStat } from '../purchases/progression';

// DER artifacts: audit of actual permanent upgrade item applications.
// saves.permanent_upgrades remains authoritative for gameplay; no independent bonus.
@Schema({collection:'artifacts'})
export class Artifact {
 @Prop({type:MongoSchema.Types.ObjectId,ref:'Save',required:true}) save_id!:Types.ObjectId;
 @Prop({type:MongoSchema.Types.ObjectId,ref:'Item',required:true}) item_id!:Types.ObjectId;
 @Prop({type:String,enum:['permanent-upgrade'],required:true}) kind!:'permanent-upgrade';
 @Prop({type:String,enum:Object.keys(UPGRADE_LIMITS),required:true}) bonus_type!:UpgradeStat;
 @Prop({type:Number,required:true,min:1,validate:Number.isSafeInteger}) upgrade_level!:number;
 @Prop({type:Number,required:true,min:0}) bonus_value!:number;
}
export type ArtifactDocument=HydratedDocument<Artifact>;
export const ArtifactSchema=SchemaFactory.createForClass(Artifact);
ArtifactSchema.index({save_id:1,item_id:1,bonus_type:1},{unique:true,partialFilterExpression:{kind:'permanent-upgrade'}});
