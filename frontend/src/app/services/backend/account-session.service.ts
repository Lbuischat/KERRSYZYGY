
import { isPlatformBrowser } from '@angular/common';
import { backendBaseUrl } from './backend-url';
import { isTemporaryOfflineMode } from './temporary-offline-mode';
import { OFFLINE_TEST_ACCOUNT } from './temporary-offline-policy';

import {
  Injectable,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';

export type JourneyStage = 'start' | 'character' | 'productivity' | 'playerinfo' | 'game';

export type AccountRole = 'user' | 'dev_primary' | 'dev_secondary' | 'guest';

function parseRole(value: unknown): AccountRole {
  return value === 'dev_primary' || value === 'dev_secondary' ? value : 'user';
}

interface SessionInfo {
  accountId: string;
  username: string;
  accessToken?: string;
  journeyStage?: JourneyStage;
  role?: AccountRole;
  normalFlow?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AccountSessionService {

  private readonly platformId = inject(PLATFORM_ID);
  readonly temporaryOffline = isTemporaryOfflineMode();

  private readonly sessionKey =
    'kerrsyzygy-current-account';

  private readonly initialSession =
    this.readSession();

  // =========================================
  // CURRENT ACCOUNT
  // =========================================

  readonly accountId = signal<string | null>(
    this.initialSession?.accountId ?? null
  );

  readonly accountName = signal<string>(
    this.initialSession?.username ?? ''
  );

  private readonly roleState = signal<AccountRole>(this.initialSession?.role ?? 'user');
  readonly role = this.roleState.asReadonly();
  private readonly normalFlowState = signal(this.initialSession?.normalFlow ?? false);
  readonly normalFlow = this.normalFlowState.asReadonly();

  isGuest(): boolean { return this.role() === 'guest' && !!this.accountId()?.startsWith('guest-'); }

  async verifyDeveloperAccess(): Promise<boolean> {
    const token = this.getAccessToken();
    if (!token || this.normalFlow() || !['dev_primary', 'dev_secondary'].includes(this.role())) return false;
    try {
      const response = await fetch(`${backendBaseUrl()}/users/dev/access`, {
        headers: {Authorization: `Bearer ${token}`}, cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      if (!response.ok || token !== this.getAccessToken()) return false;
      const data = await response.json() as Record<string, unknown>;
      return token === this.getAccessToken() && !this.normalFlow() && data['directNavigation'] === true && data['testEnvironment'] === true &&
        (data['role'] === 'dev_primary' || data['role'] === 'dev_secondary');
    } catch { return false; }
  }

  // Only called after the route verifies permissions with the server.
  visitDeveloperPage(path: string): void {
    const target = (['start','character','productivity','playerinfo'] as const).find(stage => path === `/${stage}`);
    this.setJourneyStage(target ?? 'game');
  }

  setNormalFlow(value: boolean): void {
    this.normalFlowState.set(value);
    this.setJourneyStage('start');
  }

  // Local-only UI access. Never assign a developer role or a fake JWT.
  visitOfflinePage(path: string): void {
    if (!this.temporaryOffline) return;
    this.token.set(null);
    this.accountId.set(OFFLINE_TEST_ACCOUNT);
    this.accountName.set('Teste local');
    this.roleState.set('guest');
    this.normalFlowState.set(false);
    const stage = (['start','character','productivity','playerinfo'] as const).find(value => path === `/${value}`);
    this.setJourneyStage(stage ?? 'game');
  }

  activateGuest(): void {
    if (this.temporaryOffline) { this.visitOfflinePage('/start'); return; }
    if (!isPlatformBrowser(this.platformId)) return;
    this.endSession();
    this.accountId.set(`guest-${crypto.randomUUID()}`);
    this.accountName.set('Visitante');
    this.roleState.set('guest');
    this.setJourneyStage('start');
  }

  private readonly token = signal<string | null>(
    this.initialSession?.accessToken ?? null
  );

  // Etapas da jornada nesta sessão. Não altera os dados do save.
  private readonly stage = signal<JourneyStage>(this.initialSession?.journeyStage ?? 'start');
  readonly journeyStage = this.stage.asReadonly();

  advanceJourney(from: JourneyStage, to: JourneyStage): boolean {
    const next: Partial<Record<JourneyStage, JourneyStage>> = {
      start: 'character', character: 'productivity',
      productivity: 'playerinfo', playerinfo: 'game'
    };
    if ((!this.getAccessToken() && !this.isGuest()) || this.stage() !== from || next[from] !== to) return false;
    this.setJourneyStage(to);
    return true;
  }

  resetJourney(): void { this.setJourneyStage('start'); }

  private setJourneyStage(value: JourneyStage): void {
    this.stage.set(value);
    const token = this.getAccessToken();
    const accountId = this.accountId();
    if ((token || this.isGuest()) && accountId && isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(this.sessionKey, JSON.stringify({
        accountId, username: this.accountName(), accessToken: token, journeyStage: value, role: this.role(), normalFlow: this.normalFlow()
      }));
    }
  }

  // Verificação do save vinculada ao token atual, nunca ao localStorage.
  private verifiedStart: { token: string; completed: boolean } | null = null;

  confirmedStartForSession(): boolean | null {
    const token = this.getAccessToken();
    return token && this.verifiedStart?.token === token ? this.verifiedStart.completed : null;
  }

  recordConfirmedStart(token: string, completed: boolean): void {
    if (token === this.getAccessToken()) this.verifiedStart = { token, completed };
  }

  // The backend verifies the JWT signature. This client-side check
  // only prevents sending expired tokens or tokens from another account.
  getAccessToken(): string | null {
    return this.temporaryOffline ? null : this.validToken(this.token(), this.accountId());
  }

  private validToken(value: unknown, accountId: string | null): string | null {
    if (
      !isPlatformBrowser(this.platformId) ||
      !accountId?.startsWith('mongo-') ||
      typeof value !== 'string' ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)
    ) {
      return null;
    }

    try {
      const encoded = value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
      return payload['sub'] === accountId.slice(6) &&
        typeof payload['exp'] === 'number' &&
        Number.isFinite(payload['exp']) &&
        payload['exp'] * 1000 > Date.now()
        ? value
        : null;
    } catch {
      return null;
    }
  }

  // =========================================
  // ACTIVATE AFTER BACKEND LOGIN
  // =========================================

  activateFromBackend(response: unknown): boolean {

    if (this.temporaryOffline || !response || typeof response !== 'object') {
      return false;
    }

    const user =
      response as Record<string, unknown>;

    const mongoId =
      user['id'] ?? user['_id'];

    const googleId =
      user['sub'];

    let accountId: string | null = null;

    // MongoDB user
    if (
      typeof mongoId === 'string' &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(mongoId)
    ) {
      accountId = `mongo-${mongoId}`;
    }

    // Google user
    else if (
      typeof googleId === 'string' &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(googleId)
    ) {
      accountId = `google-${googleId}`;
    }

    if (!accountId) {
      return false;
    }

    const username =
      typeof user['username'] === 'string'
        ? user['username'].trim()
        : typeof user['name'] === 'string'
          ? user['name'].trim()
          : '';

    const accessToken = this.validToken(user['access_token'], accountId);
    // A successful HTTP response without a valid account-bound JWT is not a login.
    if (!accessToken) return false;
    const session: SessionInfo = {
      accountId,
      username,
      journeyStage: 'start',
      role: parseRole(user['role']),
      ...(accessToken ? { accessToken } : {})
    };

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(
        this.sessionKey,
        JSON.stringify(session)
      );
    }

    this.verifiedStart = null;
    this.stage.set('start');
    this.roleState.set(session.role ?? 'user');
    this.normalFlowState.set(false);
    this.token.set(accessToken);
    this.accountId.set(accountId);
    this.accountName.set(username);

    return true;
  }

  // =========================================
  // STORAGE SEPARADO POR CONTA
  // =========================================

  storageKey(baseKey: string): string {
    const id = this.accountId() ?? 'guest';

    return `${baseKey}:${id}`;
  }

  // =========================================
  // VERIFICAR SE FINALIZOU O START
  // =========================================

  hasCompletedStart(): boolean {

    if (
      !isPlatformBrowser(this.platformId) ||
      !this.accountId()
    ) {
      return false;
    }

    const key = this.storageKey(
      'start-completed'
    );

    return localStorage.getItem(key) === 'true';
  }

  // =========================================
  // CONFIRMAR O PERSONAGEM
  // =========================================

  markStartCompleted(): void {

    if (
      !isPlatformBrowser(this.platformId) ||
      !this.accountId()
    ) {
      return;
    }

    const key = this.storageKey(
      'start-completed'
    );

    localStorage.setItem(key, 'true');
  }

  // =========================================
  // END SESSION
  // =========================================

  endSession(): void {

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(
        this.sessionKey
      );
    }

    this.verifiedStart = null;
    this.stage.set('start');
    this.token.set(null);
    this.roleState.set('user');
    this.normalFlowState.set(false);
    this.accountId.set(null);
    this.accountName.set('');
  }

  // =========================================
  // RESTORE SAVED SESSION
  // =========================================

  private readSession(): SessionInfo | null {
    // Ignore real sessions, even if a token was manually copied to this origin.
    if (this.temporaryOffline) return {accountId: OFFLINE_TEST_ACCOUNT, username: 'Teste local', role: 'guest', journeyStage: 'start'};

    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    const saved =
      sessionStorage.getItem(this.sessionKey);

    if (!saved) {
      return null;
    }

    // Compatibilidade com a implementação antiga,
    // que salvava apenas o ID como texto.
    if (this.validAccountId(saved)) {
      return {
        accountId: saved,
        username: ''
      };
    }

    try {
      const data: unknown = JSON.parse(saved);

      if (!data || typeof data !== 'object') {
        return null;
      }

      const session = data as Record<string, unknown>;

      if (!this.validAccountId(session['accountId'])) {
        return null;
      }

      return {
        accountId: session['accountId'],
        role: session['accountId'].startsWith('guest-') ? 'guest' : parseRole(session['role']),
        normalFlow: session['normalFlow'] === true,
        username:
          typeof session['username'] === 'string'
            ? session['username']
            : '',
        accessToken: this.validToken(session['accessToken'], session['accountId']) ?? undefined,
        journeyStage: (['start','character','productivity','playerinfo','game'] as const).find(stage => stage === session['journeyStage']) ?? 'start'
      };
    } catch {
      return null;
    }
  }

  private validAccountId(
    value: unknown
  ): value is string {

    return (
      typeof value === 'string' &&
      value !== OFFLINE_TEST_ACCOUNT &&
      /^(mongo|google|guest)-[a-zA-Z0-9_-]{1,100}$/.test(value)
    );
  }
}
