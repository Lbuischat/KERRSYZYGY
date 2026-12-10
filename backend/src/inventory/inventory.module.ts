import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { Item, ItemSchema } from '../items/item.schema';
import { AccountsModule } from '../users/accounts.module';
import { InventoryController } from './inventory.controller';
import { Inventory, InventorySchema } from './inventory.schema';
import { InventoryService } from './inventory.service';

@Module({
  imports: [
    AuthModule,
    AccountsModule,
    MongooseModule.forFeature([
      { name: Item.name, schema: ItemSchema },
      { name: Inventory.name, schema: InventorySchema },
    ]),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
  // Purchases reuse these models instead of registering separate providers.
  exports: [MongooseModule],
})
export class InventoryModule {}
