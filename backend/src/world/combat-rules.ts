import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { checkedUpgrades, PermanentUpgrades } from "../purchases/progression";

// Pure server rules mirrored from Enemy, InventoryService and ItemEffectsRuntimeService.
// Only a trusted simulation may provide the current vitals or elapsed simulation time.
export type CombatBuffKind =
  | "health"
  | "stamina"
  | "defense"
  | "staminaEfficiency"
  | "speed"
  | "damage"
  | "xpGain";
const kinds: readonly string[] = [
  "health",
  "stamina",
  "defense",
  "staminaEfficiency",
  "speed",
  "damage",
  "xpGain",
];
export interface CombatBuff {
  type: CombatBuffKind;
  value: number;
  remaining: number;
}
export interface CombatVitals {
  health: number;
  stamina: number;
  maxHealth: number;
  maxStamina: number;
  buffs: readonly CombatBuff[];
}
export function enemyRules(
  kind: "slime" | "elite" | "guardian" | "cave",
  tier = 0,
) {
  if (
    !["slime", "elite", "guardian", "cave"].includes(kind) ||
    !Number.isInteger(tier) ||
    (kind === "cave" ? tier < 1 || tier > 3 : tier !== 0)
  )
    throw new BadRequestException("Invalid enemy definition.");
  const stone = kind === "guardian" || kind === "cave";
  return {
    health: tier
      ? 180 + tier * 90
      : kind === "guardian"
        ? 260
        : kind === "elite"
          ? 350
          : 100,
    touchDamage: stone ? 23 + tier * 4 : kind === "elite" ? 80 : 10,
    attackRange: stone ? 185 : kind === "elite" ? 310 : 165,
    viewRange: stone ? 240 : kind === "elite" ? 390 : 260,
  };
}
export function vitalLimits(
  level: number,
  upgrades?: Partial<PermanentUpgrades>,
) {
  if (!Number.isSafeInteger(level) || level < 1 || level > 2147483647)
    throw new ServiceUnavailableException("Invalid level.");
  const u = checkedUpgrades(upgrades);
  const tier = Math.floor((level - 1) / 7);
  return {
    maxHealth: 100 + tier * 10 + u.maxHealth,
    maxStamina: 100 + tier * 5 + u.maxStamina,
  };
}
function validAmount(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}
function validateVitals(v: CombatVitals) {
  if (
    ![v.health, v.stamina, v.maxHealth, v.maxStamina].every(validAmount) ||
    v.maxHealth <= 0 ||
    v.maxStamina <= 0 ||
    v.health > v.maxHealth ||
    v.stamina > v.maxStamina ||
    !Array.isArray(v.buffs) ||
    v.buffs.some(
      (b) =>
        !kinds.includes(b.type) ||
        !validAmount(b.value) ||
        !validAmount(b.remaining) ||
        b.remaining <= 0,
    )
  )
    throw new ServiceUnavailableException("Invalid authoritative vitals.");
}
export function combatModifiers(
  v: CombatVitals,
  upgrades?: Partial<PermanentUpgrades>,
) {
  validateVitals(v);
  const u = checkedUpgrades(upgrades);
  const sum = (type: CombatBuffKind) =>
    v.buffs.filter((b) => b.type === type).reduce((n, b) => n + b.value, 0);
  return {
    regeneration: Math.min(10, sum("health")),
    defense: Math.min(8, sum("defense")),
    staminaCostMultiplier: 1 - Math.min(0.35, sum("staminaEfficiency")),
    speedMultiplier: 1 + u.speed + Math.min(0.3, sum("speed")),
    damageMultiplier: 1 + u.damage + Math.min(0.5, sum("damage")),
  };
}
// Computes the next state, without consuming stock or changing the database.
// Time-limited effects use simulation seconds, not time spent offline or paused.
export function planCombatItem(
  v: CombatVitals,
  item: {
    usable?: boolean;
    gear?: unknown;
    buff?: Record<string, unknown> | null;
    effect?: Record<string, unknown> | null;
  },
): CombatVitals {
  validateVitals(v);
  if (!item.usable || item.gear || (!item.buff && !item.effect))
    throw new BadRequestException("Not a combat consumable.");
  if (v.health <= 0) throw new ConflictException("Player is defeated.");
  const b = item.buff;
  const e = item.effect;
  if (
    e &&
    (e.type !== "dualRestore" ||
      !validAmount(e.health) ||
      !validAmount(e.stamina))
  )
    throw new BadRequestException("Effect requires another operation.");
  if (
    b &&
    (!kinds.includes(b.type as string) ||
      !validAmount(b.value) ||
      b.value <= 0 ||
      (b.duration !== undefined &&
        (!validAmount(b.duration) || b.duration <= 0)))
  )
    throw new ServiceUnavailableException("Invalid combat item definition.");
  if (
    b &&
    b.duration === undefined &&
    b.type !== "health" &&
    b.type !== "stamina"
  )
    throw new ServiceUnavailableException("Unsupported instant effect.");
  const missingHp = v.health < v.maxHealth,
    missingStamina = v.stamina < v.maxStamina;
  if (
    (b?.duration === undefined && b?.type === "health" && !missingHp) ||
    (b?.duration === undefined && b?.type === "stamina" && !missingStamina) ||
    (e &&
      b?.duration === undefined &&
      !((e.health as number) > 0 && missingHp) &&
      !((e.stamina as number) > 0 && missingStamina))
  )
    throw new ConflictException("No restoration needed.");
  let health = v.health,
    stamina = v.stamina;
  const buffs = v.buffs.map((x) => ({ ...x }));
  if (e) {
    health += e.health as number;
    stamina += e.stamina as number;
  }
  if (b) {
    if (b.duration !== undefined)
      buffs.push({
        type: b.type as CombatBuffKind,
        value: b.value as number,
        remaining: b.duration as number,
      });
    else if (b.type === "health") health += b.value as number;
    else stamina += b.value as number;
  }
  return {
    ...v,
    health: Math.min(v.maxHealth, health),
    stamina: Math.min(v.maxStamina, stamina),
    buffs,
  };
}
