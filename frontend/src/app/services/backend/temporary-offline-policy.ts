// Deprecated: no longer wired into the application. Use guest-session.ts.
// Never enables in production.

export const TEMPORARY_OFFLINE_ACCESS = false;

export const OFFLINE_TEST_ORIGIN = 'http://localhost:4200';

export const OFFLINE_TEST_ACCOUNT = 'guest-offline-senai';

export function permitsTemporaryOfflineAccess(
  enabled: boolean,
  dev: boolean,
  browser: boolean,
  origin: string
): boolean {
  return (
    enabled &&
    dev &&
    browser &&
    origin === OFFLINE_TEST_ORIGIN
  );
}