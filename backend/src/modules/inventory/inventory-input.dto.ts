import { BadRequestException } from '@nestjs/common';
import { EQUIPMENT_SLOTS, emptyEquipment } from '../accounts/save.schema';
import type { EquipmentSlots } from '../accounts/save.schema';

export interface HotbarDto {
  slots: (string | null)[];
}
export interface EquipmentDto {
  equipment: EquipmentSlots;
}

export function parseHotbar(body: unknown): HotbarDto {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid hotbar data.');
  }
  const data = body as Record<string, unknown>;
  if (Object.keys(data).length !== 1 || !Array.isArray(data['slots'])) {
    throw new BadRequestException('Only slots is allowed.');
  }
  const requested: unknown[] = data['slots'];
  if (requested.length !== 3) {
    throw new BadRequestException('Exactly three slots are required.');
  }

  const slots: (string | null)[] = [];
  const seen = new Set<string>();
  for (const entry of requested) {
    if (entry === null) {
      slots.push(null);
      continue;
    }
    if (typeof entry !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry)) {
      throw new BadRequestException('Invalid item code.');
    }
    if (seen.has(entry)) {
      throw new BadRequestException('An item cannot occupy two slots.');
    }
    seen.add(entry);
    slots.push(entry);
  }

  return { slots };
}

export function parseEquipment(body: unknown): EquipmentDto {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid equipment data.');
  }
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 1 ||
    !data['equipment'] ||
    typeof data['equipment'] !== 'object' ||
    Array.isArray(data['equipment'])
  ) {
    throw new BadRequestException('Only equipment is allowed.');
  }
  const requested = data['equipment'] as Record<string, unknown>;
  if (
    Object.keys(requested).length !== EQUIPMENT_SLOTS.length ||
    !EQUIPMENT_SLOTS.every((slot) =>
      Object.prototype.hasOwnProperty.call(requested, slot),
    )
  ) {
    throw new BadRequestException('Exactly four equipment slots are required.');
  }

  const equipment = emptyEquipment();
  const seen = new Set<string>();
  for (const slot of EQUIPMENT_SLOTS) {
    const code = requested[slot];
    if (code === null) continue;
    if (typeof code !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(code)) {
      throw new BadRequestException('Invalid item code.');
    }
    if (seen.has(code)) {
      throw new BadRequestException('An item cannot occupy two slots.');
    }
    seen.add(code);
    equipment[slot] = code;
  }
  return { equipment };
}

// A loadout is one user intent; validate both parts before writing either.
export function parseLoadout(body: unknown): HotbarDto & EquipmentDto {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid loadout.');
  const data = body as Record<string, unknown>;
  if (Object.keys(data).length !== 2 || !Object.prototype.hasOwnProperty.call(data,'slots') || !Object.prototype.hasOwnProperty.call(data,'equipment')) throw new BadRequestException('Invalid loadout fields.');
  return {...parseHotbar({slots:data['slots']}), ...parseEquipment({equipment:data['equipment']})};
}
