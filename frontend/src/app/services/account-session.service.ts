
import { isPlatformBrowser } from '@angular/common';

import {
  Injectable,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';

export type JourneyStage = 'start' | 'character' | 'productivity' | 'playerinfo' | 'game';

interface SessionInfo {
  accountId: string;
  username: string;
  accessToken?: string;
  journeyStage?: JourneyStage;
}

@Injectable({
  providedIn: 'root'
})
export class AccountSessionService {

  private readonly platformId = inject(PLATFORM_ID);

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
    if (!this.getAccessToken() || this.stage() !== from || next[from] !== to) return false;
    this.setJourneyStage(to);
    return true;
  }

  resetJourney(): void { this.setJourneyStage('start'); }

  private setJourneyStage(value: JourneyStage): void {
    this.stage.set(value);
    const token = this.getAccessToken();
    const accountId = this.accountId();
    if (token && accountId && isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(this.sessionKey, JSON.stringify({
        accountId, username: this.accountName(), accessToken: token, journeyStage: value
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
    return this.validToken(this.token(), this.accountId());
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

    if (!response || typeof response !== 'object') {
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
    const session: SessionInfo = {
      accountId,
      username,
      journeyStage: 'start',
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
    this.accountId.set(null);
    this.accountName.set('');
  }

  // =========================================
  // RESTORE SAVED SESSION
  // =========================================

  private readSession(): SessionInfo | null {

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
      /^(mongo|google)-[a-zA-Z0-9_-]{1,100}$/.test(value)
    );
  }
}
