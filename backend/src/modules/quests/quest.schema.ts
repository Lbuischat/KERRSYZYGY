import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
@Schema({collection:'quests'})
export class QuestTemplate {
  @Prop({type:String,required:true}) code!:string;
  @Prop({type:String,required:true}) name!:string;
  @Prop({type:String,required:true}) description!:string;
  @Prop({type:String,enum:['daily'],required:true}) type!:'daily';
  @Prop({type:String,enum:['easy','medium','hard'],required:true}) difficulty!:string;
  @Prop({type:Number,required:true,min:0}) reward_xp!:number;
  @Prop({type:Number,required:true,min:0}) reward_coins!:number;
  @Prop({type:Number,required:true,min:0}) reward_shop_xp!:number;
}
export type QuestTemplateDocument=HydratedDocument<QuestTemplate>;
export const QuestTemplateSchema=SchemaFactory.createForClass(QuestTemplate);
QuestTemplateSchema.index({code:1},{unique:true,partialFilterExpression:{code:{$type:'string'}}});
