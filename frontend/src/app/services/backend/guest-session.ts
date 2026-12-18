// A guest is a local profile, not an authenticated or developer account.
// Only the identifier and onboarding stage are stored here; game services
// already namespace their own local saves by the account identifier.
export const GUEST_PROFILE_KEY = 'kerrsyzygy-guest-profile-v1';
export const LEGACY_OFFLINE_ID = 'guest-offline-senai';
export const JOURNEY_STAGES = ['start', 'character', 'productivity', 'playerinfo', 'game'] as const;
export type JourneyStage = typeof JOURNEY_STAGES[number];
export type GuestProfile = { accountId: string; stage: JourneyStage };
type GuestStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function isLocalGuestId(value: unknown): value is string {
  return typeof value === 'string' && value !== LEGACY_OFFLINE_ID && /^guest-[a-zA-Z0-9_-]{1,100}$/.test(value);
}

export function readGuestProfile(storage: GuestStorage): GuestProfile | null {
  try {
    const raw = storage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!isLocalGuestId(value?.accountId)) return null;
    return { accountId: value.accountId, stage: JOURNEY_STAGES.includes(value.stage) ? value.stage : 'start' };
  } catch { return null; }
}

export function saveGuestProfile(storage: GuestStorage, profile: GuestProfile): void {
  if (!isLocalGuestId(profile.accountId)) throw new Error('Invalid guest profile');
  storage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
}

export function getOrCreateGuest(storage: GuestStorage, makeId: () => string, current?: GuestProfile): GuestProfile {
  const profile = current && isLocalGuestId(current.accountId) ? current : readGuestProfile(storage) ?? { accountId: `guest-${makeId()}`, stage: 'start' as const };
  saveGuestProfile(storage, profile);
  return profile;
}
