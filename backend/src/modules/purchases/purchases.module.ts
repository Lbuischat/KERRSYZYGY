import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { AuthModule } from "../auth/auth.module";
import { InventoryModule } from "../inventory/inventory.module";
import { AccountsModule } from "../accounts/accounts.module";
import { Artifact, ArtifactSchema } from '../inventory/artifact.schema';
import { Purchase, PurchaseSchema } from "./purchase.schema";
import { PurchasesController } from "./purchases.controller";
import { PurchasesService } from "./purchases.service";

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    InventoryModule,
    MongooseModule.forFeature([
      { name: Purchase.name, schema: PurchaseSchema },
      { name: Artifact.name, schema: ArtifactSchema },
    ]),
  ],
  controllers: [PurchasesController],
  providers: [PurchasesService],
  exports: [PurchasesService],
})
export class PurchasesModule {}
