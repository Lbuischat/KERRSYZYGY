// v1: a fixed Aster and a deterministic, bounded preview of the surrounding world.
// Coordinates are global tile coordinates, including negative coordinates.
export const GENERATOR_VERSION = 1;
export const TILE_SIZE = 128;
export const CHUNK_TILES = 10;
export const CHUNK_SIZE = CHUNK_TILES * TILE_SIZE;
export const PREVIEW_RADIUS = 1;
export const MAX_CHUNK_COORD = 128;
export const DEFAULT_SEED = 26062026;
export type Biome = 'water' | 'shore' | 'grassland' | 'forest' | 'rocky' | 'snow';
export type Feature = 'tree' | 'rock' | null;
export interface TerrainTile { readonly x: number; readonly y: number; readonly biome: Biome; readonly feature: Feature; readonly walkable: boolean; }
export interface WorldChunk { readonly x: number; readonly y: number; readonly protected: boolean; readonly tiles: readonly TerrainTile[]; }

export const BIOME_COLORS: Readonly<Record<Biome, string>> = Object.freeze({
  water: '#356980', shore: '#b3a47d', grassland: '#638b52', forest: '#345d49', rocky: '#777684', snow: '#c0cbd3'
});
export const BIOMES = Object.keys(BIOME_COLORS) as Biome[];

export function validSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}
export function worldToChunk(pixel: number): number { return Math.floor(pixel / CHUNK_SIZE); }
export function isAsterChunk(x: number, y: number): boolean { return x >= 0 && x < 2 && y >= 0 && y < 2; }
function hash(seed: number, x: number, y: number, salt: number): number {
  let h = (seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}
function smooth(t: number): number { return t * t * (3 - 2 * t); }
function mix(a: number, b: number, t: number): number { return a + (b - a) * t; }
function noise(seed: number, x: number, y: number, scale: number, salt: number): number {
  const ix = Math.floor(x / scale), iy = Math.floor(y / scale);
  const tx = smooth(x / scale - ix), ty = smooth(y / scale - iy);
  return mix(mix(hash(seed, ix, iy, salt), hash(seed, ix + 1, iy, salt), tx),
    mix(hash(seed, ix, iy + 1, salt), hash(seed, ix + 1, iy + 1, salt), tx), ty);
}
export function terrainAt(seed: number, x: number, y: number): TerrainTile | null {
  if (!validSeed(seed) || !Number.isInteger(x) || !Number.isInteger(y)) throw new RangeError('Invalid terrain coordinates or seed');
  const cx = Math.floor(x / CHUNK_TILES), cy = Math.floor(y / CHUNK_TILES);
  if (Math.abs(cx) > MAX_CHUNK_COORD || Math.abs(cy) > MAX_CHUNK_COORD) throw new RangeError('Outside preview bounds');
  if (isAsterChunk(cx, cy)) return null; // Never regenerate the handcrafted area.
  const height = noise(seed, x, y, 26, 19) * 0.72 + noise(seed, x, y, 8, 37) * 0.28;
  const moisture = noise(seed, x, y, 20, 71);
  const biome: Biome = height < 0.32 ? 'water' : height < 0.38 ? 'shore' : height > 0.77 ? 'snow' : height > 0.65 ? 'rocky' : moisture > 0.52 ? 'forest' : 'grassland';
  const roll = hash(seed, x, y, 103);
  const feature: Feature = biome === 'forest' && roll < 0.34 ? 'tree' : biome === 'rocky' && roll < 0.25 ? 'rock' : null;
  return Object.freeze({ x, y, biome, feature, walkable: biome !== 'water' && feature === null });
}
export function generateChunk(seed: number, x: number, y: number): WorldChunk {
  if (!validSeed(seed) || !Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) > MAX_CHUNK_COORD || Math.abs(y) > MAX_CHUNK_COORD) throw new RangeError('Invalid chunk or seed');
  const protectedArea = isAsterChunk(x, y);
  const tiles: TerrainTile[] = [];
  if (!protectedArea) for (let ty = 0; ty < CHUNK_TILES; ty++) for (let tx = 0; tx < CHUNK_TILES; tx++) {
    const tile = terrainAt(seed, x * CHUNK_TILES + tx, y * CHUNK_TILES + ty);
    if (tile) tiles.push(tile);
  }
  return Object.freeze({ x, y, protected: protectedArea, tiles: Object.freeze(tiles) });
}

// LRU: the preview does not retain chunks for every region ever visited.
export class ChunkCache {
  private readonly chunks = new Map<string, WorldChunk>();
  constructor(private readonly capacity = 36) {
    if (!Number.isInteger(capacity) || capacity < 9 || capacity > 128) throw new RangeError('Invalid cache capacity');
  }
  get size(): number { return this.chunks.size; }
  clear(): void { this.chunks.clear(); }
  get(seed: number, x: number, y: number): WorldChunk {
    const key = `${GENERATOR_VERSION}:${seed}:${x}:${y}`;
    const old = this.chunks.get(key);
    if (old) { this.chunks.delete(key); this.chunks.set(key, old); return old; }
    const chunk = generateChunk(seed, x, y);
    this.chunks.set(key, chunk);
    if (this.chunks.size > this.capacity) {
      const first = this.chunks.keys().next();
      if (!first.done) this.chunks.delete(first.value);
    }
    return chunk;
  }
  visible(seed: number, cx: number, cy: number): readonly WorldChunk[] {
    if (!validSeed(seed) || !Number.isInteger(cx) || !Number.isInteger(cy) || Math.abs(cx) > MAX_CHUNK_COORD - PREVIEW_RADIUS || Math.abs(cy) > MAX_CHUNK_COORD - PREVIEW_RADIUS) throw new RangeError('Invalid preview center');
    const chunks: WorldChunk[] = [];
    for (let y = cy - PREVIEW_RADIUS; y <= cy + PREVIEW_RADIUS; y++) for (let x = cx - PREVIEW_RADIUS; x <= cx + PREVIEW_RADIUS; x++) chunks.push(this.get(seed, x, y));
    return chunks;
  }
}
