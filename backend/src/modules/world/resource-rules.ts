import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
// Exact resource identifiers from farm-runtime.ts and forge-runtime.ts.
export const FARM_NODES = {
  moonflower: "farm-flower",
  herb: "farm-herb",
  crystal: "farm-crystal",
  flower2: "farm-flower",
  egg1: "farm-egg",
  egg2: "farm-egg",
  milk: "farm-milk",
  apple: "farm-apple",
  carrot: "farm-carrot",
  wheat: "farm-wheat",
  sunflower: "farm-flower",
} as const;
export const FARM_COOLDOWN_MS = 120_000;
export const MINE_NODES = {
  "iron-a": ["forge-iron", 0],
  "iron-b": ["forge-iron", 0],
  "iron-c": ["forge-iron", 0],
  crystal: ["forge-crystal", 0],
  "steel-a": ["forge-astral-steel", 3],
  "steel-b": ["forge-astral-steel", 3],
  "ancient-a": ["forge-ancient-crystal", 5],
  "ancient-b": ["forge-ancient-crystal", 5],
  "singularity-a": ["forge-singularity", 8],
  "singularity-b": ["forge-singularity", 8],
} as const;
export const WOOD_NODES = ["wood-a", "wood-b", "wood-c"] as const;
export function farmResource(node: string, readyAt: number, now: number) {
  if (!Object.prototype.hasOwnProperty.call(FARM_NODES, node))
    throw new BadRequestException("Unknown farm resource.");
  if (
    !Number.isSafeInteger(readyAt) ||
    readyAt < 0 ||
    !Number.isSafeInteger(now) ||
    now < 0
  )
    throw new ConflictException("Invalid resource state.");
  if (readyAt > now) throw new ConflictException("Resource is regenerating.");
  return {
    itemCode: FARM_NODES[node as keyof typeof FARM_NODES],
    readyAt: now + FARM_COOLDOWN_MS,
  };
}
// Rule-only foundation. A trusted combat/movement service must supply these values.
// The client must never be allowed to submit guardianDefeated, level or hit count.
export function mineResource(
  node: string,
  state: {
    guardianDefeated: boolean;
    hasPickaxe: boolean;
    questStage: number;
    angularLevel: number;
    hits: number;
    mined: readonly string[];
  },
) {
  if (!Object.prototype.hasOwnProperty.call(MINE_NODES, node))
    throw new BadRequestException("Unknown mine resource.");
  const [itemCode, minLevel] = MINE_NODES[node as keyof typeof MINE_NODES];
  if (
    !state.guardianDefeated ||
    !state.hasPickaxe ||
    state.questStage < 2 ||
    !Number.isSafeInteger(state.angularLevel) ||
    state.angularLevel < minLevel ||
    state.hits !== 3
  )
    throw new ForbiddenException("Mining requirements not met.");
  if (state.mined.includes(node))
    throw new ConflictException("Resource already mined.");
  return { itemCode, quantity: 1 };
}
