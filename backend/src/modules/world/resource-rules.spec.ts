import { farmResource, FARM_NODES, mineResource } from "./resource-rules";
import { ITEM_CATALOG } from "../inventory/item-catalog";
import { VILLAGE_ITEM_CATALOG } from "../inventory/village-item-catalog";
import { CHARACTER_RULES } from "../characters/character-rules";
import { parseCharacter } from "../accounts/save-input.dto";
import { parseDiscoveries } from "./world-input";
import { allowedOrigins } from "../../core/cors.config";
describe("World rule foundation", () => {
  it("uses the 11 original farm nodes and 120 second cooldown", () => {
    expect(Object.keys(FARM_NODES)).toHaveLength(11);
    const codes = new Set(
      [...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG].map((i) => i.code),
    );
    for (const code of Object.values(FARM_NODES))
      expect(codes.has(code)).toBe(true);
    expect(farmResource("egg1", 0, 1000)).toEqual({
      itemCode: "farm-egg",
      readyAt: 121000,
    });
    expect(() => farmResource("egg1", 121000, 120999)).toThrow();
    expect(farmResource("egg1", 121000, 121000).readyAt).toBe(241000);
    expect(() => farmResource("__proto__", 0, 1000)).toThrow();
  });
  it("requires guardian, pickaxe, quest stage, level and three hits for mining", () => {
    const state = {
      guardianDefeated: true,
      hasPickaxe: true,
      questStage: 2,
      angularLevel: 3,
      hits: 3,
      mined: [],
    };
    expect(mineResource("steel-a", state)).toEqual({
      itemCode: "forge-astral-steel",
      quantity: 1,
    });
    for (const override of [
      { guardianDefeated: false },
      { hasPickaxe: false },
      { questStage: 1 },
      { angularLevel: 2 },
      { hits: 2 },
      { mined: ["steel-a"] },
    ])
      expect(() =>
        mineResource("steel-a", { ...state, ...override }),
      ).toThrow();
  });
  it("matches all selectable characters", () => {
    expect(CHARACTER_RULES).toHaveLength(20);
    for (const character of CHARACTER_RULES)
      expect(parseCharacter({ characterId: character.id }).characterId).toBe(
        character.id,
      );
  });
  it("allows only original visual discovery ids, no economic fields", () => {
    expect(parseDiscoveries({ regions: ["village", "farm"] })).toEqual([
      "village",
      "farm",
    ]);
    for (const body of [
      { regions: ["farm", "farm"] },
      { regions: ["combat"] },
      { regions: ["farm"], credits: 1 },
      { regions: [{}] },
    ])
      expect(() => parseDiscoveries(body)).toThrow();
  });
  it("restricts CORS to known local or configured secure origins", () => {
    expect(allowedOrigins(undefined)).toEqual([
      "http://localhost:4200",
      "http://127.0.0.1:4200",
    ]);
    expect(
      allowedOrigins("https://example.invalid,https://example.invalid"),
    ).toEqual(["https://example.invalid"]);
    for (const origin of [
      "*",
      "http://example.invalid",
      "https://example.invalid/path",
    ])
      expect(() => allowedOrigins(origin)).toThrow();
  });
});
