import { CHUNK_SIZE, CHUNK_TILES, ChunkCache, DEFAULT_SEED, MAX_CHUNK_COORD, generateChunk, isAsterChunk, terrainAt, validSeed, worldToChunk } from './procedural-world';

describe('Procedural world v1', () => {
  it('uses exactly the current 1280-pixel chunk size', () => {
    expect(CHUNK_SIZE).toBe(1280);
    expect(CHUNK_TILES).toBe(10);
  });
  it('generates identical data for the same seed and coordinates', () => {
    expect(generateChunk(DEFAULT_SEED, -4, 3)).toEqual(generateChunk(DEFAULT_SEED, -4, 3));
  });
  it('generates different terrain for different seeds', () => {
    expect(generateChunk(1, 5, 7)).not.toEqual(generateChunk(2, 5, 7));
  });
  it('preserves all four original chunks regardless of seed', () => {
    for (const seed of [0, DEFAULT_SEED, 0xffffffff]) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      expect(isAsterChunk(x, y)).toBe(true);
      expect(generateChunk(seed, x, y)).toEqual({x,y,protected:true,tiles:[]});
      expect(terrainAt(seed, x * 10 + 9, y * 10 + 9)).toBeNull();
    }
  });
  it('uses floor for negative world coordinates', () => {
    expect([-1281,-1280,-1,0,1279,1280].map(worldToChunk)).toEqual([-2,-1,-1,0,0,1]);
    expect(generateChunk(0,-1,-1).tiles[0]).toMatchObject({x:-10,y:-10});
  });
  it('assigns exactly 100 unique global tiles to an exterior chunk', () => {
    const chunk = generateChunk(7,2,-1);
    expect(chunk.tiles.length).toBe(100);
    expect(new Set(chunk.tiles.map(t=>`${t.x}:${t.y}`)).size).toBe(100);
    expect(chunk.tiles.every(t=>t.x>=20&&t.x<30&&t.y>=-10&&t.y<0)).toBe(true);
  });
  it('agrees with global sampling on both sides of a chunk boundary, independent of request order', () => {
    const cache = new ChunkCache();
    const right = cache.get(4,4,3), left = cache.get(4,3,3);
    for(let y=30;y<40;y++) {
      expect(left.tiles.find(t=>t.x===39&&t.y===y)).toEqual(terrainAt(4,39,y));
      expect(right.tiles.find(t=>t.x===40&&t.y===y)).toEqual(terrainAt(4,40,y));
    }
  });
  it('marks water and obstacle tiles as nonwalkable without creating rewards', () => {
    const chunks = new ChunkCache().visible(1,5,5);
    const tiles = chunks.flatMap(c=>c.tiles);
    expect(tiles.length).toBe(900);
    expect(tiles.every(t=>t.walkable===(t.biome!=='water'&&t.feature===null))).toBe(true);
    expect(tiles.every(t=>!('reward' in t))).toBe(true);
  });
  it('returns only nine visible chunks', () => {
    const chunks = new ChunkCache().visible(1,1,1);
    expect(chunks.length).toBe(9);
    expect(chunks.filter(c=>c.protected).length).toBe(4);
  });
  it('bounds the cache and preserves regenerated chunks after eviction', () => {
    const cache = new ChunkCache(9);
    const first = cache.get(1,-2,-2);
    cache.visible(1,10,10);
    expect(cache.size).toBe(9);
    const rebuilt = cache.get(1,-2,-2);
    expect(rebuilt).not.toBe(first);
    expect(rebuilt).toEqual(first);
    expect(cache.size).toBe(9);
    cache.clear();
    expect(cache.size).toBe(0);
  });
  it('does not share cached chunks across seeds', () => {
    const cache = new ChunkCache();
    expect(cache.get(1,3,3)).not.toBe(cache.get(2,3,3));
    expect(cache.get(1,3,3)).toBe(cache.get(1,3,3));
  });
  it('rejects invalid seeds and out-of-bounds preview requests', () => {
    expect(validSeed(0)).toBe(true);
    expect(validSeed(0xffffffff)).toBe(true);
    for(const bad of [-1,1.1,Infinity,NaN,0x100000000]) expect(()=>generateChunk(bad,3,3)).toThrow(RangeError);
    expect(()=>generateChunk(1,MAX_CHUNK_COORD+1,0)).toThrow(RangeError);
    expect(()=>new ChunkCache().visible(1,MAX_CHUNK_COORD,0)).toThrow(RangeError);
  });
});
