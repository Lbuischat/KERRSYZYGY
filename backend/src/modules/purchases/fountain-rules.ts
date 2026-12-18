import { BadRequestException } from '@nestjs/common';
import { randomInt } from 'node:crypto';

export const FOUNTAIN_COST = 250;
export const FOUNTAIN_LIMIT = 4;
export const FOUNTAIN_POOLS = [
  { weight: 60, codes: ['crimson-salve','field-berry-mix','trail-ration','iron-shard','copper-filament','crystal-dust'] },
  { weight: 25, codes: ['endurance-drink','plasma-magazine','aether-weave','reinforced-fiber'] },
  { weight: 10, codes: ['ironheart-tea','comet-alloy','meteor-glass'] },
  { weight: 4, codes: ['moonwater-elixir','void-edge','singularity-ore'] },
  { weight: 1, codes: ['phoenix-dew','supernova-core','starlight-essence'] },
] as const;
export function rollFountainReward(random: (max: number) => number = randomInt): string {
  let roll = random(100);
  for (const pool of FOUNTAIN_POOLS) {
    if (roll < pool.weight) return pool.codes[random(pool.codes.length)];
    roll -= pool.weight;
  }
  throw new Error('Invalid fountain random roll.');
}
export function fountainDay(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const start = new Date(`${day}T00:00:00.000Z`);
  return { day, start, end: new Date(start.getTime() + 86400000) };
}
export function parseFountainOffer(body: unknown): string {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid fountain offer.');
  const data = body as Record<string, unknown>;
  if (Object.keys(data).length !== 1 || typeof data.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)) throw new BadRequestException('Invalid fountain request ID.');
  return data.requestId;
}
