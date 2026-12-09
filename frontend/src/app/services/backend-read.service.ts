import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { PlayerService } from './player.service';
import { CHARACTERS } from '../features/game/player-info/character-catalog';

// Server-side purchase receipt; legacy records may lack merchant/request_id.
export interface PurchaseReceipt {
  _id: string;
  item_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  currency: 'credits' | 'xp';
  purchased_at: string;
  request_id?: string;
  merchant?: string;
}

export interface NasaObservationResponse {
  observation: {
    title: string;
    date: string;
    explanation: string;
    media_type: string;
    hdurl?: string;
    permalink: string;
    credit?: string;
    copyright?: string;
  };
  expiresAt: number;
}

// Interface independente da autenticação e do armazenamento do saldo.
export interface AstronomicalObservation {
  title: string;
  date: string;
  explanation: string;
  credit: string;
  permalink: string;
  // Fornecer apenas imagens cuja exibição foi autorizada.
  imageUrl?: string;
}

export interface ObservatoryState {
  balance: number;
  observationId: string;
  expiresAt: number;
  observation?: AstronomicalObservation;
  freePreview?: boolean;
}

export interface ObservatoryAccess {
  getObservatoryStatus(signal: AbortSignal): Promise<ObservatoryState>;
  purchaseObservation(observationId: string, signal: AbortSignal): Promise<ObservatoryState>;
}


// Remove o HTML externo antes de mostrar os dados como texto no painel.
function plainText(value: string): string {
  const node = document.createElement('textarea');
  node.innerHTML = value.replace(/<[^>]*>/g, ' ').replace(/</g, '&lt;');
  return node.value.replace(/\s+/g, ' ').trim();
}

function nasaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password &&
        (url.hostname === 'nasa.gov' || url.hostname.endsWith('.nasa.gov'))) {
      return url.href;
    }
  } catch { /* invalid URL */ }
  return undefined;
}

// Imagens selecionadas para o protótipo. Para as demais, oferecemos
// o link original gratuitamente, pois os direitos podem ser de terceiros.
function imageFor(data: NasaObservationResponse['observation']): string | undefined {
  const credit = plainText(data.credit || data.copyright || '');
  const rights = plainText(data.copyright || '');
  const url = nasaUrl(data.hdurl);
  if (!url || /copyright/i.test(credit + ' ' + rights)) return undefined;
  const path = new URL(url).pathname;
  if (data.date === '2014-09-26' && data.title === 'MAVEN at Mars' &&
      /NASA/i.test(credit) && /Colorado/i.test(credit) && /iuvsMaven_annotated\.png$/i.test(path)) return url;
  if (data.date === '2014-09-29' && data.title === 'Unusual Rocks near Pahrump Hills on Mars' &&
      /NASA/i.test(credit) && /JPL/i.test(credit) && /MSSS/i.test(credit)) return url;
  return undefined;
}

function confirmImage(url: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error('Consulta cancelada.')); return; }
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const finish = (error?: Error) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      img.onload = null;
      img.onerror = null;
      if (error) { img.removeAttribute('src'); reject(error); }
      else resolve();
    };
    const cancel = () => finish(new Error('Consulta cancelada.'));
    const timer = setTimeout(() => finish(new Error('Imagem indisponível. Nenhum crédito descontado.')), 12000);
    signal.addEventListener('abort', cancel, { once: true });
    img.onload = () => finish();
    img.onerror = () => finish(new Error('Imagem indisponível. Nenhum crédito descontado.'));
    img.src = url;
  });
}

@Injectable({ providedIn: 'root' })
export class BackendReadService implements ObservatoryAccess {
  private readonly session = inject(AccountSessionService);
  private readonly player = inject(PlayerService);
  private readonly baseUrl = 'http://localhost:3000';

  getCurrentUser(signal?: AbortSignal): Promise<unknown> {
    return this.get('/users/me', signal);
  }

  getCurrentSave(signal?: AbortSignal): Promise<{ save: unknown }> {
    return this.get('/saves/me', signal);
  }

  getPurchaseHistory(signal?: AbortSignal): Promise<{ purchases: PurchaseReceipt[] }> {
    return this.get('/purchases/me', signal);
  }

  // Consulta o save autenticado; a marca antiga no navegador não autoriza entrar no mapa.
  async verifyConfirmedStart(): Promise<boolean> {
    const token = this.session.getAccessToken();
    if (!token) throw new Error('Authentication required');
    const result = await this.getCurrentSave();
    if (this.session.getAccessToken() !== token) throw new Error('Session changed');
    const save = result.save as {start_completed?: boolean; profile?: {characterName?: string}} | null;
    const character = CHARACTERS.find(c => c.id === save?.profile?.characterName);
    const completed = save?.start_completed === true && !!character;
    if (completed && character) {
      const profile = this.player.profile;
      if (profile.characterName !== character.nome || !profile.characterCreated) {
        profile.characterName = character.nome;
        profile.characterCreated = true;
        this.player.saveProfile();
      }
      this.session.markStartCompleted();
    }
    this.session.recordConfirmedStart(token, completed);
    return completed;
  }

  // Só confirma a seleção após o servidor aceitar o personagem.
  async selectCharacter(characterId: string): Promise<void> {
    const token = this.session.getAccessToken();
    if (!token) throw new Error('Authentication required');
    const response = await fetch(`${this.baseUrl}/saves/me/character`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ characterId }), cache: 'no-store', credentials: 'omit', redirect: 'error',
      signal: AbortSignal.timeout(35000),
    });
    if (!response.ok || this.session.getAccessToken() !== token) throw new Error('Character confirmation failed');
    this.session.recordConfirmedStart(token, true);
  }

  getNasaObservation(signal?: AbortSignal): Promise<NasaObservationResponse> {
    return this.get('/nasa/observation', signal);
  }

  // Consulta a descoberta da hora e verifica se o jogador já pagou.
  async getObservatoryStatus(signal: AbortSignal): Promise<ObservatoryState> {
    const current = await this.current(signal);
    return this.stateFor(current.id, current.expiresAt, current.observation);
  }

  // Só pede o desconto ao PlayerService após confirmar a imagem e a sessão.
  async purchaseObservation(observationId: string, signal: AbortSignal): Promise<ObservatoryState> {
    const current = await this.current(signal);
    if (current.id !== observationId) throw new Error('A descoberta mudou. Consulte novamente. Nenhum crédito descontado.');
    if (!current.observation.imageUrl || this.player.profile.astronomicalObservationId === current.id) {
      return this.stateFor(current.id, current.expiresAt, current.observation);
    }
    if (this.player.credits() < 50) throw new Error('Créditos insuficientes.');
    await confirmImage(current.observation.imageUrl, signal);
    this.checkSession(current.token, signal, current.expiresAt);
    if (!this.player.unlockAstronomicalObservation(current.id, current.expiresAt)) {
      throw new Error('Créditos insuficientes.');
    }
    return this.stateFor(current.id, current.expiresAt, current.observation);
  }

  private stateFor(id: string, expiresAt: number, observation: AstronomicalObservation): ObservatoryState {
    const freePreview = !observation.imageUrl;
    const unlocked = freePreview || this.player.profile.astronomicalObservationId === id;
    return { balance: this.player.credits(), observationId: id, expiresAt, freePreview,
      ...(unlocked ? { observation } : {}) };
  }

  private checkSession(token: string, signal: AbortSignal, expiresAt: number): void {
    if (signal.aborted || this.session.getAccessToken() !== token) throw new Error('Sessão alterada. Entre novamente.');
    if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt) throw new Error('Observação expirada. Consulte novamente.');
  }

  private async current(signal: AbortSignal) {
    const token = this.session.getAccessToken();
    if (!token) throw new Error('Entre novamente com e-mail e senha para usar o observatório.');
    const data = await this.getNasaObservation(signal);
    this.checkSession(token, signal, data.expiresAt);
    const raw = data.observation;
    const permalink = nasaUrl(raw?.permalink);
    if (!raw || typeof raw.title !== 'string' || typeof raw.explanation !== 'string' ||
        typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date) || !permalink) {
      throw new Error('Resposta astronômica inválida. Nenhum crédito descontado.');
    }
    const observation: AstronomicalObservation = {
      title: plainText(raw.title), date: raw.date, explanation: plainText(raw.explanation),
      credit: plainText(raw.credit || raw.copyright || 'Fonte: NASA APOD'), permalink,
      imageUrl: imageFor(raw)
    };
    return { token, id: `${raw.date}:${data.expiresAt}`, expiresAt: data.expiresAt, observation };
  }

  private async get<T>(
    path: '/users/me' | '/saves/me' | '/nasa/observation' | '/purchases/me',
    signal?: AbortSignal,
  ): Promise<T> {
    const token = this.session.getAccessToken();
    if (!token) {
      throw new Error('Sessao autenticada indisponivel. Entre novamente.');
    }

    const timeout = AbortSignal.timeout(35000);
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });

    if (response.status === 401) {
      throw new Error('Sessao expirada ou invalida. Entre novamente.');
    }
    if (!response.ok) {
      throw new Error(`Backend retornou HTTP ${response.status}.`);
    }

    const result = (await response.json()) as T;
    // Ignore stale responses after logout or an account switch.
    if (this.session.getAccessToken() !== token) {
      throw new Error('A sessao foi alterada durante a consulta.');
    }
    return result;
  }
}
