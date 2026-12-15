import { Module } from "@nestjs/common";
import { AccountsModule } from "../accounts/accounts.module";
import { InventoryModule } from "../inventory/inventory.module";
import { PurchasesModule } from "../purchases/purchases.module";
import { WorldController } from "./world.controller";
import { FarmResourceController } from "./farm-resource.controller";
import { FarmResourceService } from "./farm-resource.service";
import { ForgeQuestService } from "./forge-quest.service";
import { ForgeQuestController } from "./forge-quest.controller";
@Module({
  imports: [AccountsModule, InventoryModule, PurchasesModule],
  controllers: [WorldController, ForgeQuestController, FarmResourceController],
  providers: [FarmResourceService, ForgeQuestService],
  exports: [FarmResourceService, ForgeQuestService],
})
export class WorldModule {}
