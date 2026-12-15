import { BadRequestException } from "@nestjs/common";

// Account settings, not gameplay authority. Coordinates, XP and inventory are forbidden.
// Defaults and ranges mirror Angular's GameSettingsService.
export const DEFAULT_PREFERENCES = {
  showDamageNumbers: true,
  showTutorials: true,
  hints: true,
  enemyHealthBars: true,
  autoEquip: false,
  autoSave: true,
  difficulty: 1,
  masterVolume: 100,
  musicVolume: 100,
  sfxVolume: 100,
  environmentVolume: 100,
  monstersVolume: 100,
  natureVolume: 100,
  subtitles: false,
  muteAll: false,
  reduceFlashes: false,
  screenShake: true,
  motionBlur: false,
  colorBlindMode: false,
  uiScale: 1,
  autoPickup: false,
  reducedKeybinds: false,
  clickToWalk: false,
  graphicsQuality: "medium",
  hudMode: "normal",
  inventoryKey: "i",
  mapKey: "m",
  highContrast: false,
  reducedMotion: false,
  effectIntensity: 1,
};
export type CloudPreferences = typeof DEFAULT_PREFERENCES;
const enums: Record<string, readonly string[]> = {
  graphicsQuality: ["low", "medium", "high"],
  hudMode: ["full", "normal", "minimal"],
  inventoryKey: ["i", "b"],
  mapKey: ["m", "g"],
};
export function parsePreferences(raw: unknown): CloudPreferences {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new BadRequestException("Invalid preferences.");
  const d = raw as Record<string, unknown>;
  const keys = Object.keys(DEFAULT_PREFERENCES) as (keyof CloudPreferences)[];
  if (
    Object.keys(d).length !== keys.length ||
    !keys.every((k) => Object.prototype.hasOwnProperty.call(d, k))
  )
    throw new BadRequestException("Invalid preference fields.");
  for (const k of keys) {
    const v = d[k],
      def = DEFAULT_PREFERENCES[k];
    if (
      typeof def === "boolean"
        ? typeof v !== "boolean"
        : typeof def === "string"
          ? typeof v !== "string" || !enums[k]?.includes(v)
          : typeof v !== "number" ||
            !Number.isSafeInteger(v) ||
            v < (k === "difficulty" ? 1 : 0) ||
            v >
              (k === "difficulty"
                ? 10
                : k === "uiScale" || k === "effectIntensity"
                  ? 2
                  : 100)
    )
      throw new BadRequestException("Invalid preference value.");
  }
  return Object.fromEntries(keys.map((k) => [k, d[k]])) as CloudPreferences;
}
export function parsePreferencesUpdate(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new BadRequestException("Invalid preferences update.");
  const d = raw as Record<string, unknown>;
  if (
    Object.keys(d).length !== 3 ||
    d.syncConsent !== true ||
    typeof d.revision !== "number" ||
    !Number.isSafeInteger(d.revision) ||
    d.revision < 0 ||
    d.revision >= 2147483647
  )
    throw new BadRequestException("Invalid revision or missing sync consent.");
  return {
    revision: d.revision,
    preferences: parsePreferences(d.preferences),
    syncConsent: true as const,
  };
}
