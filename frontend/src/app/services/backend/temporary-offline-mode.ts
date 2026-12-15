import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, isDevMode, PLATFORM_ID } from '@angular/core';
import { throwError } from 'rxjs';

import {
  TEMPORARY_OFFLINE_ACCESS,
  OFFLINE_TEST_ORIGIN,
  permitsTemporaryOfflineAccess
} from './temporary-offline-policy';

export function isTemporaryOfflineMode(): boolean {
  const browser = isPlatformBrowser(inject(PLATFORM_ID));
  const document = inject(DOCUMENT);

  return permitsTemporaryOfflineAccess(
    TEMPORARY_OFFLINE_ACCESS,
    isDevMode(),
    browser,
    browser ? document.location?.origin ?? '' : ''
  );
}

// Block backend HTTP requests, not local assets.
// Authenticated fetches also require a real JWT,
// which AccountSessionService never returns in offline mode.

export const blockOfflineBackend: HttpInterceptorFn = (
  request,
  next
) => {
  if (isTemporaryOfflineMode()) {
    const url = new URL(request.url, OFFLINE_TEST_ORIGIN);

    if (
      url.port === '3000' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    ) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            statusText: 'Offline UI test — backend disabled',
            url: request.url
          })
      );
    }
  }

  return next(request);
};