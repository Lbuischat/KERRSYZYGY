import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { MongooseModule } from "@nestjs/mongoose";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { databaseOptions } from "./core/test-environment";
import { AuthModule } from "./modules/auth/auth.module";
import { MongoExceptionFilter } from "./core/exceptions/mongo-exception.filter";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { NasaModule } from "./modules/nasa/nasa.module";
import { PurchasesModule } from "./modules/purchases/purchases.module";
import { AccountsModule } from "./modules/accounts/accounts.module";
import { QuestsModule } from "./modules/quests/quests.module";
import { WorldModule } from "./modules/world/world.module";
import { CharactersModule } from "./modules/characters/characters.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => databaseOptions(configService),
    }),
    AuthModule,
    AccountsModule,
    InventoryModule,
    PurchasesModule,
    NasaModule,
    QuestsModule,
    WorldModule,
    CharactersModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_FILTER, useClass: MongoExceptionFilter },
    AppService,
  ],
})
export class AppModule {}
