import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { AccountsModule } from "../accounts/accounts.module";
import { PlayerQuest, PlayerQuestSchema } from "./playerquest.schema";
import { QuestsController } from "./quests.controller";
import { QuestTemplate, QuestTemplateSchema } from './quest.schema';
import { DailyService } from './daily.service';
import { QuestsService } from "./quests.service";
@Module({
  imports: [
    AccountsModule,
    MongooseModule.forFeature([
      { name: PlayerQuest.name, schema: PlayerQuestSchema },
      { name: QuestTemplate.name, schema: QuestTemplateSchema },
    ]),
  ],
  controllers: [QuestsController],
  providers: [QuestsService, DailyService],
})
export class QuestsModule {}
