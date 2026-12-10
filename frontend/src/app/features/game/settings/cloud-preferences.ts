// Validate before applying an entire cloud response to the settings service.
export function readCloudPreferences<T extends Record<string, boolean | number | string>>(raw: unknown, defaults: T): {revision: number; preferences: T | null} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid cloud preferences.');
  const value = raw as Record<string, unknown>;
  if (typeof value['revision'] !== 'number' || !Number.isSafeInteger(value['revision']) || value['revision'] < 0) throw new Error('Invalid preferences revision.');
  if (value['preferences'] === null) return {revision:value['revision'], preferences:null};
  const obj = value['preferences'];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Invalid cloud preferences.');
  const data = obj as Record<string, unknown>;
  const enums: Record<string,readonly string[]> = {graphicsQuality:['low','medium','high'],hudMode:['full','normal','minimal'],inventoryKey:['i','b'],mapKey:['m','g']};
  const keys = Object.keys(defaults);
  if (Object.keys(data).length !== keys.length || keys.some(k => !Object.prototype.hasOwnProperty.call(data,k))) throw new Error('Invalid cloud preference fields.');
  for (const k of keys) {
    const v = data[k], d = defaults[k];
    if (typeof d === 'boolean' ? typeof v !== 'boolean' : typeof d === 'string' ? typeof v !== 'string' || !enums[k]?.includes(v) : typeof v !== 'number' || !Number.isSafeInteger(v) || v < (k === 'difficulty' ? 1 : 0) || v > (k === 'difficulty' ? 10 : k === 'uiScale' || k === 'effectIntensity' ? 2 : 100)) throw new Error('Invalid cloud preference value.');
  }
  return {revision:value['revision'],preferences:Object.fromEntries(keys.map(k=>[k,data[k]])) as T};
}
