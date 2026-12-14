import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class PlayerProfile {
  @Prop({ type: String, default: '', maxlength: 30 })
  username!: string;

  @Prop({ type: String, default: '', maxlength: 40 })
  gender!: string;

  @Prop({ type: String, default: '', maxlength: 40 })
  pronouns!: string;

  @Prop({ type: String, default: '', maxlength: 10 })
  birthday!: string;

  @Prop({ type: String, default: '', maxlength: 40 })
  language!: string;

  @Prop({ type: String, default: '', maxlength: 40 })
  characterName!: string;

  @Prop({ type: String, default: '', maxlength: 500 })
  bio!: string;

  @Prop({ type: Boolean, default: false })
  receiveBirthdayEmails!: boolean;

  @Prop({ type: Boolean, default: false })
  characterCreated!: boolean;
}

export const PlayerProfileSchema = SchemaFactory.createForClass(PlayerProfile);
