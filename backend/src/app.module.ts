import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { User, UserSchema } from './users/user.schema';
import { UsersService } from './users/users.service';
import { UsersController } from './users/users.controller';

import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { NasaController } from './nasa/nasa.controller';
import { NasaService } from './nasa/nasa.service';

import { Save, SaveSchema } from './saves/save.schema';
import { SavesService } from './saves/saves.service';
import { SavesController } from './saves/saves.controller';

import { Item, ItemSchema } from './items/item.schema';
import { Inventory, InventorySchema } from './inventory/inventory.schema';
import { InventoryService } from './inventory/inventory.service';
import { InventoryController } from './inventory/inventory.controller';
import { Purchase, PurchaseSchema } from './purchases/purchase.schema';
import { PurchasesService } from './purchases/purchases.service';
import { PurchasesController } from './purchases/purchases.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
      }),
    }),

    MongooseModule.forFeature([
      {
        name: User.name,
        schema: UserSchema,
      },
      {
        name: Save.name,
        schema: SaveSchema,
      },
      {
        name: Item.name,
        schema: ItemSchema,
      },
      {
        name: Inventory.name,
        schema: InventorySchema,
      },
      {
        name: Purchase.name,
        schema: PurchaseSchema,
      },
    ]),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '1h',
          algorithm: 'HS256',
        },
      }),
    }),
  ],

  controllers: [
    AppController,
    UsersController,
    SavesController,
    InventoryController,
    PurchasesController,
    NasaController,
  ],

  providers: [
    AppService,
    UsersService,
    JwtAuthGuard,
    SavesService,
    InventoryService,
    PurchasesService,
    NasaService,
  ],
})
export class AppModule {}
