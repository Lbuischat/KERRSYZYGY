import { permitsTemporaryOfflineAccess, OFFLINE_TEST_ORIGIN, TEMPORARY_OFFLINE_ACCESS } from './temporary-offline-policy';

describe('temporary offline access', () => {
  it('is disabled in this stable version', () => {
    expect(TEMPORARY_OFFLINE_ACCESS).toBe(false);
  });
  it('requires the exact configured development origin', () => {
    expect(permitsTemporaryOfflineAccess(true, true, true, OFFLINE_TEST_ORIGIN)).toBe(true);
  });
  it('fails closed when disabled, in production or SSR', () => {
    expect(permitsTemporaryOfflineAccess(false, true, true, OFFLINE_TEST_ORIGIN)).toBe(false);
    expect(permitsTemporaryOfflineAccess(true, false, true, OFFLINE_TEST_ORIGIN)).toBe(false);
    expect(permitsTemporaryOfflineAccess(true, true, false, OFFLINE_TEST_ORIGIN)).toBe(false);
  });
  it('does not unlock real player or developer origins', () => {
    for (const origin of ['http://127.0.0.1:4200','http://127.0.0.1:4201','http://localhost:4202','https://127.0.0.1:4202','http://192.168.0.1:4202','']) {
      expect(permitsTemporaryOfflineAccess(true, true, true, origin)).toBe(false);
    }
  });
});
