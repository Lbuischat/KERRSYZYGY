import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { MongooseModule } from "@nestjs/mongoose";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { databaseOptions } from "./auth/test-environment";
import { AuthModule } from "./auth/auth.module";
import { MongoExceptionFilter } from "./core/exceptions/mongo-exception.filter";
import { InventoryModule } from "./inventory/inventory.module";
import { NasaModule } from "./nasa/nasa.module";
import { PurchasesModule } from "./purchases/purchases.module";
import { AccountsModule } from "./users/accounts.module";
import { QuestsModule } from "./quests/quests.module";
import { WorldModule } from "./world/world.module";
import { CharactersModule } from "./characters/characters.module";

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
