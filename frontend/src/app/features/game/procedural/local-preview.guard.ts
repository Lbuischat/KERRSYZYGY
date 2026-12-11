import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, isDevMode, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

// Only the standalone map preview is available without a session.
// Production builds, SSR and non-loopback hosts fail closed.
export function permitsLocalPreview(dev: boolean, browser: boolean, hostname: string): boolean {
  return dev && browser && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

export const requireLocalPreview: CanActivateFn = () => {
  const browser = isPlatformBrowser(inject(PLATFORM_ID));
  const document = inject(DOCUMENT);
  return permitsLocalPreview(isDevMode(), browser, browser ? document.location?.hostname ?? '' : '')
    ? true
    : inject(Router).createUrlTree(['/']);
};
