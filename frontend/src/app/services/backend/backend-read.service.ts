import { backendBaseUrl } from './backend-url';
import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { PlayerService } from '../game-state/player.service';
import { GamePersistenceService } from './game-persistence.service';
import { checkedObservatoryStatus, parseObservationPending, observationRecovery } from './observatory-cloud-state';
import { CHARACTERS } from '../../features/game/player-info/character-catalog';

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

// Intent is bound to the account that initiated the purchase. Keep the same
// requestId after an uncertain outcome; never send accountId to the server.
export interface ShopPurchaseIntent {
  readonly accountId: string;
  readonly itemCode: string;
  readonly quantity: number;
  readonly requestId: string;
}

export interface BackendInventoryRow {
  _id: string;
  quantity: number;
  item_id: {
    _id: string;
    code: string;
    name: string;
    description: string;
    inventory_category?: string;
    icon?: string;
    rarity?: string;
    usable?: boolean;
    max_stack?: number;
    buff?: unknown;
    effect?: unknown;
  } | null;
}

export type BackendEquipment = Record<'melee' | 'ranged' | 'armor' | 'accessory', string | null>;

// Staged server snapshot, not an instruction to overwrite local progress.
export interface EconomySnapshot {
  accountId: string;
  saveId: string;
  wallet: { credits: number; shopXp: number };
  inventory: { itemCode: string; quantity: number }[];
  hotbar: (string | null)[];
  equipment: BackendEquipment;
}

export function validateEconomySnapshot(value: unknown, accountId: string): EconomySnapshot {
  const raw = value as Partial<EconomySnapshot> | null;
  const code = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,99}$/.test(v);
  const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
  if (!raw || typeof raw !== 'object' || raw.accountId !== accountId ||
      typeof raw.saveId !== 'string' || !/^[a-fA-F0-9]{24}$/.test(raw.saveId) ||
      !raw.wallet || !count(raw.wallet.credits) || !count(raw.wallet.shopXp) ||
      !Array.isArray(raw.inventory) || !raw.inventory.every(row =>
        row && code(row.itemCode) && count(row.quantity) && row.quantity > 0) ||
      new Set(raw.inventory.map(row => row.itemCode)).size !== raw.inventory.length ||
      !Array.isArray(raw.hotbar) || raw.hotbar.length !== 3 ||
      !raw.hotbar.every(slot => slot === null || code(slot)) ||
      new Set(raw.hotbar.filter(slot => slot !== null)).size !== raw.hotbar.filter(slot => slot !== null).length ||
      !raw.equipment || !(['melee', 'ranged', 'armor', 'accessory'] as const).every(slot => {
        const item = raw.equipment?.[slot];
        return item === null || (code(item) && raw.inventory?.some(row => row.itemCode === item));
      })) {
    throw new Error('Invalid economy snapshot. Local progress was not changed.');
  }
  return raw as EconomySnapshot;
}

// Preview differences only: local progress is neither uploaded nor overwritten.
export interface EconomyComparison {
  wallet: { credits: { local: number; server: number }; shopXp: { local: number; server: number } };
  items: { itemCode: string; local: number; server: number }[];
}
export function compareEconomySnapshot(snapshot: EconomySnapshot, local: {
  credits: number; shopXp: number; inventory: readonly { id: string; quantity: number }[];
}): EconomyComparison {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (!count(local.credits) || !count(local.shopXp)) throw new Error('Invalid local wallet');
  const rows = new Map<string, number>();
  for (const item of local.inventory) {
    if (!item.id || !count(item.quantity) || rows.has(item.id)) throw new Error('Invalid local inventory');
    rows.set(item.id, item.quantity);
  }
  const remote = new Map(snapshot.inventory.map(item => [item.itemCode, item.quantity]));
  const codes = [...new Set([...rows.keys(), ...remote.keys()])].sort();
  return {
    wallet: { credits: { local: local.credits, server: snapshot.wallet.credits },
      shopXp: { local: local.shopXp, server: snapshot.wallet.shopXp } },
    items: codes.map(itemCode => ({ itemCode, local: rows.get(itemCode) ?? 0, server: remote.get(itemCode) ?? 0 }))
      .filter(item => item.local !== item.server),
  };
}

export interface MerchantOfferPreview {
  merchant: 'shop' | 'forge' | 'guild' | 'farm'; itemCode: string; price: number;
  currency: 'credits' | 'xp'; minLevel: number; unique: boolean; requiresForgeUnlock: boolean;
  recipe?: { itemCode: string; quantity: number }[];
}

export class ShopPurchaseError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'ShopPurchaseError';
  }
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
  private readonly persistence = inject(GamePersistenceService);
  private readonly baseUrl = backendBaseUrl();

  getCurrentUser(signal?: AbortSignal): Promise<unknown> {
    return this.get('/users/me', signal);
  }

  getCurrentSave(signal?: AbortSignal): Promise<{ save: unknown }> {
    return this.get('/saves/me', signal);
  }

  // Configured offers only, not live availability or a purchase authorization.
  getMerchantCatalog(signal?: AbortSignal): Promise<{ offers: MerchantOfferPreview[] }> {
    return this.get('/purchases/catalog', signal);
  }

  getPurchaseHistory(signal?: AbortSignal): Promise<{ purchases: PurchaseReceipt[] }> {
    return this.get('/purchases/me', signal);
  }

  // Fetch a consistent server snapshot without changing the local wallet/inventory.
  async getEconomySnapshot(signal?: AbortSignal): Promise<EconomySnapshot> {
    const account = this.session.accountId();
    const token = this.session.getAccessToken();
    if (!account?.startsWith('mongo-') || !token) throw new Error('Authentication required');
    const raw = await this.get<unknown>('/purchases/me/economy', signal);
    if (signal?.aborted || this.session.accountId() !== account || this.session.getAccessToken() !== token) {
      throw new Error('Session changed during economy synchronization');
    }
    return validateEconomySnapshot(raw, account.slice(6));
  }

  getInventoryCatalog(signal?: AbortSignal): Promise<{ items: { _id: string; code: string }[] }> {
    return this.get('/inventory/catalog', signal);
  }

  getCurrentInventory(signal?: AbortSignal): Promise<{ inventory: BackendInventoryRow[] }> {
    return this.get('/inventory/me', signal);
  }

  getCurrentHotbar(signal?: AbortSignal): Promise<{ slots: (string | null)[] }> {
    return this.get('/inventory/me/hotbar', signal);
  }

  getCurrentEquipment(signal?: AbortSignal): Promise<{ equipment: BackendEquipment }> {
    return this.get('/inventory/me/equipment', signal);
  }

  // Preparation does not change credits or inventory. The caller must retain
  // the intent until the server result is reconciled with authoritative reads.
  prepareShopPurchase(itemCode: string, quantity = 1): ShopPurchaseIntent {
    const accountId = this.session.accountId();
    if (!accountId || !this.session.getAccessToken()) {
      throw new ShopPurchaseError('Authentication required');
    }
    if (!/^[a-z0-9-]{1,100}$/.test(itemCode) ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 2147483647) {
      throw new ShopPurchaseError('Invalid shop product or quantity');
    }
    return Object.freeze({ accountId, itemCode, quantity, requestId: crypto.randomUUID() });
  }

  // Transport only: never debit or deliver an item locally. A timeout does
  // not prove that the transaction failed. Retry the SAME intent, if needed.
  async submitShopPurchase(intent: ShopPurchaseIntent, signal?: AbortSignal): Promise<PurchaseReceipt> {
    const token = this.session.getAccessToken();
    if (!token || this.session.accountId() !== intent.accountId) {
      throw new ShopPurchaseError('Purchase belongs to another session or account');
    }
    if (!/^[a-z0-9-]{1,100}$/.test(intent.itemCode) ||
        !Number.isSafeInteger(intent.quantity) || intent.quantity < 1 || intent.quantity > 2147483647 ||
        !/^[a-zA-Z0-9_-]{16,80}$/.test(intent.requestId)) {
      throw new ShopPurchaseError('Invalid purchase intent');
    }
    const body = JSON.stringify({ itemCode: intent.itemCode, quantity: intent.quantity, requestId: intent.requestId });
    const timeout = AbortSignal.timeout(35000);
    if (signal?.aborted) throw new ShopPurchaseError('Purchase cancelled before submission');
    const stillCurrent = () => this.session.getAccessToken() === token &&
      this.session.accountId() === intent.accountId;
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/purchases/shop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body, cache: 'no-store', credentials: 'omit', redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      throw new ShopPurchaseError('Purchase result unknown. Keep the same request ID.');
    }
    if (!stillCurrent()) throw new ShopPurchaseError('Session changed during purchase');
    if (!response.ok) throw new ShopPurchaseError(`Purchase returned HTTP ${response.status}`, response.status);
    let result: { purchase?: PurchaseReceipt } | null;
    try {
      result = await response.json();
    } catch {
      throw new ShopPurchaseError('Purchase receipt unavailable. Keep the same request ID.');
    }
    if (!stillCurrent()) throw new ShopPurchaseError('Session changed during purchase');
    const receipt = result?.purchase;
    if (!receipt || receipt.request_id !== intent.requestId || receipt.merchant !== 'shop' ||
        receipt.quantity !== intent.quantity || !/^[a-fA-F0-9]{24}$/.test(receipt._id) ||
        !/^[a-fA-F0-9]{24}$/.test(receipt.item_id) ||
        (receipt.currency !== 'credits' && receipt.currency !== 'xp') ||
        !Number.isSafeInteger(receipt.unit_price) || receipt.unit_price < 1 ||
        !Number.isSafeInteger(receipt.total_price) || receipt.total_price !== receipt.unit_price * receipt.quantity ||
        typeof receipt.purchased_at !== 'string' || !Number.isFinite(Date.parse(receipt.purchased_at))) {
      throw new ShopPurchaseError('Invalid purchase receipt. Keep the same request ID.');
    }
    return receipt;
  }

  // Consulta o save autenticado; a marca antiga no navegador não autoriza entrar no mapa.
  async verifyConfirmedStart(): Promise<boolean> {
    if (this.session.isGuest()) return this.session.hasCompletedStart();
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
    if (this.session.isGuest()) {
      if (!CHARACTERS.some(character => character.id === characterId)) throw new Error('Invalid character');
      return;
    }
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

  // Consulta a descoberta da hora e verifica no servidor se o jogador já pagou.
  async getObservatoryStatus(signal: AbortSignal): Promise<ObservatoryState> {
    return this.cloudObservation(signal);
  }

  // Só solicita o desconto ao servidor após confirmar a imagem e a sessão.
  async purchaseObservation(observationId: string, signal: AbortSignal): Promise<ObservatoryState> {
    return this.cloudObservation(signal, observationId);
  }

  private async cloudObservation(signal: AbortSignal, purchaseId?: string): Promise<ObservatoryState> {
    const owner=this.session.accountId(),token=this.session.getAccessToken();
    if(!owner||!token||!navigator.locks)throw new Error('Observatório sincronizado indisponível.');
    const check=()=>{if(signal.aborted||this.session.accountId()!==owner||this.session.getAccessToken()!==token)throw new Error('Sessão alterada.');};
    return navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
      if(!lock)throw new Error('Outra operação está em andamento.');
      check();
      const current=await this.current(signal);check();
      const read=async()=>checkedObservatoryStatus(await this.get<unknown>('/nasa/observatory/status',signal),current.id,current.expiresAt,!!current.observation.imageUrl);
      let state=await read();check();
      const key=this.session.storageKey('kerr-observatory-pending-v1');
      let pending=parseObservationPending(localStorage.getItem(key));
      // Recover a debit even after rotation using the last persisted entitlement.
      if(pending){
        const saved=await this.getCurrentSave(signal);check();
        const progress=saved.save as {credits?:unknown;astronomical_observation_id?:unknown}|null;
        const recovery=observationRecovery(pending,progress,this.player.credits(),this.player.profile.astronomicalObservationId);
        if(recovery==='apply'||recovery==='already-applied'){
          if(!this.player.confirmCloudObservation(owner,pending.id,pending.before,pending.before-50))throw new Error('Saldo local divergente. Operação preservada.');
          localStorage.removeItem(key);pending=null;
        }else if(recovery==='conflict'||pending.id!==current.id)throw new Error('Observação anterior não reconciliada. Progresso preservado.');
      }
      if(purchaseId!==undefined){
        if(purchaseId!==current.id)throw new Error('A descoberta mudou. Consulte novamente.');
        if(!state.unlocked){
          if(this.persistence.getPendingEconomy()||['lyra-cloud-pending-v1','kerr-daily-pending-v1','kerr-farm-pending-v1','kerr-forge-pending-v1'].some(k=>localStorage.getItem(this.session.storageKey(k))!==null))throw new Error('Resolva a operação pendente primeiro.');
          if(this.player.credits()!==state.balance||state.balance<50)throw new Error('Saldo insuficiente ou divergente do Atlas.');
          if(!current.observation.imageUrl)throw new Error('Imagem indisponível.');
          await confirmImage(current.observation.imageUrl,signal);check();
          this.checkSession(token,signal,current.expiresAt);
          if(this.player.credits()!==state.balance)throw new Error('Saldo mudou durante a consulta.');
          pending=pending??{id:current.id,before:state.balance};
          if(pending.before!==state.balance)throw new Error('Saldo diverge da operação pendente.');
          localStorage.setItem(key,JSON.stringify(pending));
          const response=await fetch(`${this.baseUrl}/nasa/observatory/unlock`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({observationId:current.id}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(35000)])});
          check();if(!response.ok)throw new Error(`Observação não confirmada (HTTP ${response.status}). Consulte novamente.`);
          state=checkedObservatoryStatus(await response.json(),current.id,current.expiresAt,true);check();
          if(!state.unlocked||state.balance!==pending.before-50||!this.player.confirmCloudObservation(owner,pending.id,pending.before,state.balance))throw new Error('Desconto ainda não reconciliado. Consulte novamente.');
          localStorage.removeItem(key);
        }
      }
      return {balance:state.balance,observationId:current.id,expiresAt:current.expiresAt,freePreview:state.freePreview,...(state.unlocked?{observation:current.observation}:{})};
    });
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
    path: '/users/me' | '/saves/me' | '/nasa/observation' | '/purchases/me' |
      '/inventory/catalog' | '/inventory/me' | '/inventory/me/hotbar' | '/inventory/me/equipment' | '/purchases/me/economy' | '/purchases/catalog' | '/nasa/observatory/status',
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
