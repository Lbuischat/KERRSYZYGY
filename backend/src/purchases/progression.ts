import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';

// Same level formula and permanent upgrade limits as the Angular player/upgrade services.
export const MAX_PROGRESS = 2147483647;
export const UPGRADE_LIMITS = {
  maxHealth: 250,
  maxStamina: 180,
  damage: 0.7,
  speed: 0.3,
  xpGain: 0.5,
} as const;
export type UpgradeStat = keyof typeof UPGRADE_LIMITS;
export type PermanentUpgrades = Record<UpgradeStat, number>;
export const emptyUpgrades = (): PermanentUpgrades => ({
  maxHealth: 0,
  maxStamina: 0,
  damage: 0,
  speed: 0,
  xpGain: 0,
});
export function checkedUpgrades(
  raw?: Partial<PermanentUpgrades> | null,
): PermanentUpgrades {
  const result = emptyUpgrades();
  for (const stat of Object.keys(UPGRADE_LIMITS) as UpgradeStat[]) {
    const value = raw?.[stat] ?? 0;
    if (!Number.isFinite(value) || value < 0 || value > UPGRADE_LIMITS[stat])
      throw new ServiceUnavailableException('Invalid saved upgrades.');
    result[stat] = value;
  }
  return result;
}
export function parseProgressItem(body: unknown): {
  itemCode: string;
  requestId: string;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new BadRequestException('Invalid item use.');
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 2 ||
    typeof data.itemCode !== 'string' ||
    !/^[a-z0-9-]{1,100}$/.test(data.itemCode) ||
    typeof data.requestId !== 'string' ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)
  )
    throw new BadRequestException('Invalid item use.');
  return { itemCode: data.itemCode, requestId: data.requestId };
}
function integer(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_PROGRESS
  )
    throw new ServiceUnavailableException('Invalid saved progression.');
  return value;
}
export function progressFromItem(
  save: {
    current_levels: number;
    xp: number;
    shop_xp: number;
    permanent_upgrades?: Partial<PermanentUpgrades>;
  },
  item: {
    usable?: boolean;
    gear?: unknown;
    buff?: unknown;
    effect?: Record<string, unknown> | null;
  },
) {
  // Health, stamina, timed buffs and mixed effects need authoritative combat state.
  // Do not consume those items here or silently drop their effects.
  if (!item.usable || item.gear || item.buff || !item.effect)
    throw new BadRequestException(
      'Item effect not supported by this operation.',
    );
  const effect = item.effect;
  const upgrades = checkedUpgrades(save.permanent_upgrades);
  if (effect.type === 'upgrade') {
    if (
      !effect.stats ||
      typeof effect.stats !== 'object' ||
      Array.isArray(effect.stats)
    )
      throw new ServiceUnavailableException('Invalid upgrade definition.');
    const stats = effect.stats as Record<string, unknown>;
    let changed = false;
    for (const [key, increase] of Object.entries(stats)) {
      if (
        !Object.prototype.hasOwnProperty.call(UPGRADE_LIMITS, key) ||
        typeof increase !== 'number' ||
        !Number.isFinite(increase) ||
        increase <= 0
      )
        throw new ServiceUnavailableException('Invalid upgrade definition.');
      const stat = key as UpgradeStat;
      const next = Math.min(
        UPGRADE_LIMITS[stat],
        Math.round((upgrades[stat] + increase) * 10000) / 10000,
      );
      if (next > upgrades[stat]) {
        upgrades[stat] = next;
        changed = true;
      }
    }
    if (!changed) throw new ConflictException('Upgrade limit reached.');
    return { permanent_upgrades: upgrades };
  }
  if (effect.type !== 'xp' && effect.type !== 'shopXp')
    throw new BadRequestException(
      'Item effect not supported by this operation.',
    );
  const amount = integer(effect.value);
  if (amount < 1 || amount > 100000)
    throw new ServiceUnavailableException('Invalid item reward.');
  if (effect.type === 'shopXp') {
    const total = integer(save.shop_xp) + amount;
    if (total > MAX_PROGRESS)
      throw new ConflictException('Shop XP limit reached.');
    return { shop_xp: total };
  }
  let level = integer(save.current_levels);
  if (level < 1) throw new ServiceUnavailableException('Invalid saved level.');
  let xp = integer(save.xp);
  const required = () => 50 + (level - 1) * 5;
  if (xp >= required())
    throw new ServiceUnavailableException('Saved XP needs reconciliation.');
  // Permanent bonus is authoritative; timed XP bonuses are not yet integrated.
  xp += Math.ceil(amount * (1 + upgrades.xpGain));
  while (xp >= required()) {
    xp -= required();
    level++;
  }
  if (xp > MAX_PROGRESS || level > MAX_PROGRESS)
    throw new ConflictException('Progression limit reached.');
  return { xp, current_levels: level };
}
