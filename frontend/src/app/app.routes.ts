
import { CanActivateFn, Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { requireLocalPreview } from './features/game/procedural/local-preview.guard';
import { AccountSessionService } from './services/account-session.service';
import { BackendReadService } from './services/backend-read.service';
import { FocusSessionService } from './services/tasks/focus-session';

import { GameShell } from './features/game/game-shell/game-shell';
import { GameEntry } from './features/entry/game-entry';
import { Start } from './features/start/start';
import { Settings } from './features/game/settings/settings';
import { CreateAccount } from './features/auth/create-account/create-account';
import { Shop } from './features/game/shop/shop';
import { NewQuest } from './features/tasks/new-quest/new-quest';

import {
  focusExitGuard
} from './services/tasks/focus-guard';

// Cada login normal inicia a sequência. Somente desenvolvedores validados pelo servidor têm acesso direto.
const requireJourney: CanActivateFn = async (_route, state) => {
  const account = inject(AccountSessionService);
  if (account.temporaryOffline) { account.visitOfflinePage(state.url.split(/[?#]/)[0]); return true; }
  const router = inject(Router);
  if (!account.getAccessToken() && !account.isGuest()) return router.createUrlTree(['/'], {queryParams: {login: '1'}});
  if (await account.verifyDeveloperAccess()) { account.visitDeveloperPage(state.url.split(/[?#]/)[0]); return true; }
  const stage = account.journeyStage();
  const target = state.url.split(/[?#]/)[0];
  if (stage !== 'game') {
    return target === `/${stage}` ? true : router.createUrlTree([`/${stage}`]);
  }
  return target === '/start' ? router.createUrlTree(['/game']) : true;
};

// O save continua sendo verificado pelo servidor antes de abrir o jogo.
const requireConfirmedCharacter: CanActivateFn = async (_route, state) => {
  const account = inject(AccountSessionService);
  if (account.temporaryOffline) { account.visitOfflinePage(state.url.split(/[?#]/)[0]); return true; }
  const router = inject(Router);
  const backend = inject(BackendReadService);
  const focus = inject(FocusSessionService);
  if (!account.getAccessToken() && !account.isGuest()) return router.createUrlTree(['/'], {queryParams: {login: '1'}});
  if (await account.verifyDeveloperAccess()) { account.visitDeveloperPage(state.url.split(/[?#]/)[0]); return true; }
  if (account.isGuest()) {
    if (!account.hasCompletedStart()) { account.resetJourney(); return router.createUrlTree(['/start']); }
    if (account.journeyStage() === 'game' && focus.active && state.url.split(/[?#]/)[0] !== '/game') return router.createUrlTree(['/game']);
    return true;
  }
  try {
    const completed = account.confirmedStartForSession() ?? await backend.verifyConfirmedStart();
    if (!completed) {
      account.resetJourney();
      return router.createUrlTree(['/start']);
    }
    if (account.journeyStage() === 'game' && focus.active && state.url.split(/[?#]/)[0] !== '/game') return router.createUrlTree(['/game']);
    return true;
  } catch {
    return router.createUrlTree(['/'], {queryParams: {login: '1', saveError: '1'}});
  }
};

const requireDeveloper: CanActivateFn = async () => {
  const account = inject(AccountSessionService);
  // Only the navigation panel, not developer privileges, is available offline.
  if (account.temporaryOffline) { account.visitOfflinePage('/dev/access'); return true; }
  const router = inject(Router);
  return await account.verifyDeveloperAccess() ? true : router.createUrlTree(['/'], {queryParams: {login: '1'}});
};

export const routes: Routes = [
  { path: 'dev/access', canActivate: [requireDeveloper], loadComponent: () => import('./features/game/dev-access/dev-access').then(m => m.DevAccess) },

  // Previa local isolada: nao altera os guards das paginas reais.
  {
    path: 'dev/procedural',
    canActivate: [requireLocalPreview],
    loadComponent: () => import('./features/game/procedural/procedural-dev-page').then(m => m.ProceduralDevPage)
  },

  // ENTRY
  {
    path: '',
    component: GameEntry
  },

  // CREATE ACCOUNT
  {
    path: 'create-account',
    component: CreateAccount
  },

  // START
  {
    path: 'start',
    component: Start,
    canActivate: [requireJourney]
  },

  // GAME
  {
    path: 'game',
    component: GameShell,
    canActivate: [requireJourney, requireConfirmedCharacter],
    canDeactivate: [focusExitGuard]
  },

  // SETTINGS
  {
    path: 'settings',
    component: Settings,
    canActivate: [requireJourney, requireConfirmedCharacter]
  },

  // PLAYER INFO
  {
    path: 'playerinfo',
    loadComponent: () => import('./features/game/player-info/player-info').then(m => m.PlayerInfo),
    data: { screen: 'personal' },
    canActivate: [requireJourney, requireConfirmedCharacter]
  },
  {
    path: 'character',
    loadComponent: () => import('./features/game/player-info/player-info').then(m => m.PlayerInfo),
    data: { screen: 'character' },
    canActivate: [requireJourney]
  },
  {
    path: 'productivity',
    loadComponent: () => import('./features/game/player-info/player-info').then(m => m.PlayerInfo),
    data: { screen: 'productivity' },
    canActivate: [requireJourney, requireConfirmedCharacter]
  },

  // SHOP
  {
    path: 'shop',
    component: Shop,
    canActivate: [requireJourney, requireConfirmedCharacter]
  },

  // NEW QUEST
  {
    path: 'new-quest',
    component: NewQuest,
    canActivate: [requireJourney, requireConfirmedCharacter]
  }

];
