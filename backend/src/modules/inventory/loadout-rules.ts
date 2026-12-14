import { BadRequestException } from '@nestjs/common';
import { EQUIPMENT_SLOTS } from '../accounts/save.schema';
import type { HotbarDto, EquipmentDto } from './inventory-input.dto';

type CatalogEntry = { _id: unknown; code: string; gear?: Record<string,unknown>; usable?: boolean; buff?: unknown; effect?: unknown };
export function validateLoadoutOwnership(input: HotbarDto & EquipmentDto, items: readonly CatalogEntry[], owned: ReadonlySet<string>, previousSlots: readonly (string|null)[]): void {
  const byCode = new Map(items.map(item => [item.code,item]));
  for (const code of input.slots) {
    if (code === null) continue;
    const item = byCode.get(code);
    if (!item || (!item.gear && !(item.usable && (item.buff || item.effect)))) throw new BadRequestException('Invalid hotbar item.');
    // Match the original behavior for depleted items already assigned to a shortcut.
    if (!owned.has(String(item._id)) && !previousSlots.includes(code)) throw new BadRequestException('Hotbar item not owned.');
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const code = input.equipment[slot];
    if (code === null) continue;
    const item = byCode.get(code);
    if (!item || item.gear?.['slot'] !== slot || !owned.has(String(item._id))) throw new BadRequestException('Equipment not owned or invalid slot.');
  }
}
