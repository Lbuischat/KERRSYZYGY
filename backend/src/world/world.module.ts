import { Module } from "@nestjs/common";
import { AccountsModule } from "../users/accounts.module";
import { InventoryModule } from "../inventory/inventory.module";
import { PurchasesModule } from "../purchases/purchases.module";
import { WorldController } from "./world.controller";
import { FarmResourceService } from "./farm-resource.service";
@Module({
  imports: [AccountsModule, InventoryModule, PurchasesModule],
  controllers: [WorldController],
  providers: [FarmResourceService],
  exports: [FarmResourceService],
})
export class WorldModule {}
