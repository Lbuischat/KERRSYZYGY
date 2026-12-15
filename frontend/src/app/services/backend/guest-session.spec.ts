import { getOrCreateGuest, readGuestProfile, saveGuestProfile, GUEST_PROFILE_KEY } from './guest-session';

describe('local guest profile', () => {
  let storage: Pick<Storage, 'getItem' | 'setItem'>;
  beforeEach(() => {
    const data = new Map<string, string>();
    storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } };
  });
  it('reuses the guest identity and completed journey across entries', () => {
    const first = getOrCreateGuest(storage, () => 'first');
    expect(first.stage).toBe('start');
    saveGuestProfile(storage, { ...first, stage: 'game' });
    expect(getOrCreateGuest(storage, () => 'second')).toEqual({ accountId: 'guest-first', stage: 'game' });
  });
  it('does not adopt a registered or legacy test profile', () => {
    for (const id of ['mongo-player', 'guest-offline-senai']) {
      storage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ accountId: id, stage: 'game' }));
      expect(readGuestProfile(storage)).toBeNull();
    }
  });
  it('rejects corrupt guest metadata and recovers safely', () => {
    storage.setItem(GUEST_PROFILE_KEY, '{');
    expect(getOrCreateGuest(storage, () => 'new')).toEqual({ accountId: 'guest-new', stage: 'start' });
  });
});
