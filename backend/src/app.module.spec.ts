import { Test } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { getConnectionToken } from "@nestjs/mongoose";
import { JwtService } from "@nestjs/jwt";
import request from "supertest";
import { AppModule } from "./app.module";
import { UsersService } from "./modules/accounts/users.service";
import { SavesService } from "./modules/accounts/saves.service";
import { InventoryService } from "./modules/inventory/inventory.service";
import { PurchasesService } from "./modules/purchases/purchases.service";
import { NasaService } from "./modules/nasa/nasa.service";
import { ObservatoryService } from "./modules/nasa/observatory.service";
import { ITEM_CATALOG } from "./modules/inventory/item-catalog";
import { VILLAGE_ITEM_CATALOG } from "./modules/inventory/village-item-catalog";
import { CHARACTER_RULES } from "./modules/characters/character-rules";
import { DAILY_TEMPLATES } from "./modules/quests/daily-rules";

// Exercise the real module graph and HTTP routing without a database connection.
describe("AppModule wiring (offline)", () => {
  it("registers each model once, seeds once, and preserves protected routes", async () => {
    const seeded: string[] = [];
    const registrations: string[] = [];
    const models: Record<string, object> = {};
    const connection = {
      models,
      model(name: string) {
        registrations.push(name);
        const model = {
          init: async () => undefined,
          updateOne: (filter: { code: string }) => ({
            exec: async () => {
              if (!["Item","Character","QuestTemplate"].includes(name)) throw new Error("Unexpected model write");
              seeded.push(`${name}:${filter.code}`);
            },
          }),
        };
        models[name] = model;
        return model;
      },
      close: async () => undefined,
    };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getConnectionToken())
      .useValue(connection)
      .overrideProvider(ConfigService)
      .useValue({
        get: (key:string) => key==="JWT_SECRET" ? "test-only-module-wiring-secret" : undefined,
        getOrThrow: (key: string) => {
          if (key !== "JWT_SECRET") throw new Error("Unexpected configuration");
          return "test-only-module-wiring-secret";
        },
      })
      .compile();
    const app = module.createNestApplication();
    try {
      await app.init();
      expect(registrations.sort()).toEqual([
        "Artifact",
        "Character",
        "Inventory",
        "Item",
        "PlayerCharacter",
        "PlayerQuest",
        "Purchase",
        "QuestTemplate",
        "Save",
        "User",
      ]);
      expect(seeded.sort()).toEqual(
        [...[...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG].map(item=>`Item:${item.code}`),
          ...CHARACTER_RULES.map(rule=>`Character:${rule.id}`),
          ...DAILY_TEMPLATES.map(t=>`QuestTemplate:daily-${t[0]}`)].sort(),
      );
      for (const service of [
        UsersService,
        SavesService,
        InventoryService,
        PurchasesService,
        NasaService,
        ObservatoryService,
      ]) {
        expect(module.get(service, { each: true })).toHaveLength(1);
      }
      const http = request(app.getHttpServer());
      await http.get("/").expect(200);
      await http.get("/test").expect(200);
      for (const [method, path] of [
        ["get", "/users"],
        ["get", "/users/me"],
        ["get", "/saves/me"],
        ["get", "/saves/me/preferences"],
        ["get", "/saves/me/checkpoint"],
        ["patch", "/saves/me/checkpoint"],
        ["get", "/saves/me/character"],
        ["get", "/quests/me/daily"],
        ["post", "/quests/me/daily/command"],
        ["patch", "/saves/me/preferences"],
        ["post", "/saves/me"],
        ["patch", "/saves/me"],
        ["patch", "/saves/me/profile"],
        ["patch", "/saves/me/character"],
        ["patch", "/saves/me/tutorial"],
        ["patch", "/saves/me/start"],
        ["get", "/inventory/me"],
        ["get", "/inventory/catalog"],
        ["post", "/inventory/me/initialize"],
        ["get", "/inventory/me/hotbar"],
        ["patch", "/inventory/me/hotbar"],
        ["get", "/inventory/me/equipment"],
        ["patch", "/inventory/me/equipment"],
        ["get", "/purchases/catalog"],
        ["get", "/purchases/me"],
        ["get", "/purchases/me/economy"],
        ["get", "/purchases/me/receipt/test-request-12345678"],
        ["post", "/purchases/shop"],
        ["post", "/purchases/guild"],
        ["post", "/purchases/farm"],
        ["post", "/purchases/forge"],
        ["post", "/purchases/forge/craft"],
        ["post", "/purchases/me/use-progression-item"],
        ["get", "/nasa/observatory/status"],
        ["post", "/nasa/observatory/unlock"],
        ["get", "/nasa/observation"],
        ["get", "/characters/catalog"],
        ["get", "/world/me/discoveries"],
        ["get", "/world/me/forge-quest"],
        ["post", "/world/me/forge-quest/command"],
        ["patch", "/world/me/discoveries"],
        ["get", "/quests/me/personal"],
        ["post", "/quests/me/personal"],
        ["patch", "/quests/me/personal/000000000000000000000001"],
      ] as const) {
        await http[method](path).expect(401);
      }
      for (const path of ["/users", "/users/login", "/users/google"]) {
        await http.post(path).send({}).expect(400);
      }
      const token = module
        .get(JwtService)
        .sign({ sub: "000000000000000000000001" });
      const catalog = await http
        .get("/purchases/catalog")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);
      expect(catalog.body.offers).toHaveLength(92);
    } finally {
      await app.close();
    }
  });
});
