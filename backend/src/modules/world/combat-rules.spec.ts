import {
  combatModifiers,
  enemyRules,
  planCombatItem,
  vitalLimits,
} from "./combat-rules";
import { ITEM_CATALOG } from "../inventory/item-catalog";
import { VILLAGE_ITEM_CATALOG } from "../inventory/village-item-catalog";
const wounded = () => ({
  health: 25,
  stamina: 20,
  maxHealth: 100,
  maxStamina: 100,
  buffs: [],
});
describe("Server combat rule foundation", () => {
  it("preserves enemy health and touch damage", () => {
    expect(
      ["slime", "elite", "guardian"].map(
        (k) => enemyRules(k as "slime").health,
      ),
    ).toEqual([100, 350, 260]);
    expect([1, 2, 3].map((t) => enemyRules("cave", t).health)).toEqual([
      270, 360, 450,
    ]);
    expect(enemyRules("cave", 3).touchDamage).toBe(35);
    expect(() => enemyRules("cave", 4)).toThrow();
  });
  it("keeps level offset and permanent bonuses", () => {
    expect(vitalLimits(8, { maxHealth: 20, maxStamina: 10 })).toEqual({
      maxHealth: 130,
      maxStamina: 115,
    });
    expect(vitalLimits(1)).toEqual({ maxHealth: 100, maxStamina: 100 });
  });
  it("caps immediate restoration and preserves the original state", () => {
    const v = wounded();
    const next = planCombatItem(v, {
      usable: true,
      buff: { type: "health", value: 80 },
    });
    expect(next.health).toBe(100);
    expect(v.health).toBe(25);
    expect(() =>
      planCombatItem(next, {
        usable: true,
        buff: { type: "health", value: 5 },
      }),
    ).toThrow();
  });
  it("applies mixed instant and timed effects", () => {
    const next = planCombatItem(wounded(), {
      usable: true,
      effect: { type: "dualRestore", health: 15, stamina: 8 },
      buff: { type: "defense", value: 4, duration: 12 },
    });
    expect(next.health).toBe(40);
    expect(next.stamina).toBe(28);
    expect(next.buffs).toEqual([{ type: "defense", value: 4, remaining: 12 }]);
  });
  it("caps temporary bonuses independently of permanent upgrades", () => {
    let v = planCombatItem(wounded(), {
      usable: true,
      buff: { type: "damage", value: 0.5, duration: 10 },
    });
    v = planCombatItem(v, {
      usable: true,
      buff: { type: "damage", value: 0.5, duration: 10 },
    });
    expect(combatModifiers(v, { damage: 0.7 }).damageMultiplier).toBeCloseTo(
      2.2,
    );
  });
  it("rejects invalid vitals, noncombat items and defeated players", () => {
    expect(() =>
      planCombatItem(
        { ...wounded(), health: 0 },
        { usable: true, buff: { type: "health", value: 10 } },
      ),
    ).toThrow();
    expect(() =>
      planCombatItem(wounded(), {
        usable: true,
        effect: { type: "xp", value: 100 },
      }),
    ).toThrow();
    expect(() =>
      planCombatItem(
        { ...wounded(), stamina: NaN },
        { usable: true, buff: { type: "health", value: 10 } },
      ),
    ).toThrow();
  });
  it("supports the existing catalog combat definitions without silently dropping effects", () => {
    const items = [...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG].filter(
      (i) =>
        i.usable &&
        (i.buff || i.effect?.type === "dualRestore") &&
        (!i.effect || i.effect.type === "dualRestore"),
    );
    expect(items.length).toBeGreaterThan(10);
    for (const item of items)
      expect(() => planCombatItem(wounded(), item)).not.toThrow();
  });
});
