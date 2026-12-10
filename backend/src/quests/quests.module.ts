import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { AccountsModule } from "../users/accounts.module";
import { PlayerQuest, PlayerQuestSchema } from "./playerquest.schema";
import { QuestsController } from "./quests.controller";
import { QuestsService } from "./quests.service";
@Module({
  imports: [
    AccountsModule,
    MongooseModule.forFeature([
      { name: PlayerQuest.name, schema: PlayerQuestSchema },
    ]),
  ],
  controllers: [QuestsController],
  providers: [QuestsService],
})
export class QuestsModule {}
