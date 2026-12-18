import { backendBaseUrl } from './backend-url';
import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';

import { hasOtherWorldPending } from './pending-world-operations';
import { EconomyJournal, validateIntent } from './economy-journal';
import type { EconomyIntent, EconomyOperation } from './economy-journal';
export type { EconomyIntent, EconomyOperation } from './economy-journal';
class PersistenceHttpError extends Error {
  constructor(readonly status: number, readonly confirmedRejection: boolean) {
    super(`Backend HTTP ${status}. Reconcile uncertain writes before retrying.`);
  }
}
export interface PersonalQuestDraft {
  readonly clientId: string;
  readonly title: string;
  readonly details: string;
  readonly mode: 'normal' | 'focus';
  readonly difficulty: 'easy' | 'medium' | 'hard';
  readonly durationSeconds: number;
  readonly syncConsent: true;
}
// Transport only. Never writes the local wallet or automatically imports tasks.
// UI must reconcile authoritative snapshots and keep the original intent after timeouts.
@Injectable({providedIn:'root'})
export class GamePersistenceService {
  private readonly session = inject(AccountSessionService);
  private readonly baseUrl = backendBaseUrl();
  prepareEconomy(operation:EconomyOperation,itemCode:string,quantity=1):EconomyIntent {
    const accountId=this.session.accountId();
    if(!accountId?.startsWith('mongo-') || !this.session.getAccessToken()) throw new Error('Authentication required.');
    if(hasOtherWorldPending(localStorage,key=>this.session.storageKey(key))) throw new Error('Recupere a operação pendente antes de continuar.');
    if(!/^[a-z0-9-]{1,100}$/.test(itemCode) || !Number.isSafeInteger(quantity) || quantity<1 || quantity>2147483647 ||
      (['forge','forge/craft','me/use-progression-item'].includes(operation) && quantity!==1)) throw new Error('Invalid economy intent.');
    const pending = this.getPendingEconomy();
    if (pending) {
      if (pending.operation === operation && pending.itemCode === itemCode && pending.quantity === quantity) return pending;
      throw new Error('Resolve the previous operation first.');
    }
    return validateIntent({accountId,operation,itemCode,quantity,requestId:crypto.randomUUID()},accountId);
  }
  async submitEconomy(intent:EconomyIntent,signal?:AbortSignal):Promise<unknown> {
    this.requireCurrentAccount(intent.accountId);
    validateIntent(intent, intent.accountId);
    if (signal?.aborted) throw new Error('Request cancelled.');
    // Fail closed if local storage is blocked; never lose the retry identifier.
    const journal = this.journal();
    const firstAttempt = journal.read(intent.accountId) === null;
    const token = this.session.getAccessToken();
    journal.reserve(intent);
    const body = intent.operation==='fountain' ? {requestId:intent.requestId} : intent.operation==='me/use-progression-item' ? {itemCode:intent.itemCode,requestId:intent.requestId} :
      {itemCode:intent.itemCode,quantity:intent.quantity,requestId:intent.requestId};
    try {
      return await this.request('POST',`/purchases/${intent.operation}`,intent.accountId,body,signal);
    } catch (error) {
      if (firstAttempt && error instanceof PersistenceHttpError && error.confirmedRejection &&
          this.session.accountId() === intent.accountId && this.session.getAccessToken() === token) {
        journal.releaseRejectedFirstAttempt(intent);
      }
      throw error;
    }
  }
  private requireCurrentAccount(accountId: string) {
    if (!this.session.getAccessToken() || this.session.accountId() !== accountId) throw new Error('Session unavailable.');
  }
  private journal() { return new EconomyJournal(localStorage); }
  getPendingEconomy(): EconomyIntent | null {
    const accountId=this.session.accountId()??'';
    this.requireCurrentAccount(accountId);
    return this.journal().read(accountId);
  }
  // Call only after the UI reconciles a fresh authoritative economy snapshot.
  acknowledgeEconomy(intent: EconomyIntent, receipt: unknown) {
    this.requireCurrentAccount(intent.accountId);
    this.journal().acknowledge(intent,receipt);
  }
  getEconomyReceipt(intent: EconomyIntent, signal?: AbortSignal) {
    if (!/^[a-zA-Z0-9_-]{16,80}$/.test(intent.requestId)) throw new Error('Invalid receipt ID.');
    return this.request('GET', `/purchases/me/receipt/${encodeURIComponent(intent.requestId)}`, intent.accountId, undefined, signal);
  }
  saveCloudLoadout(accountId: string, slots: (string|null)[], equipment: Record<'melee'|'ranged'|'armor'|'accessory',string|null>, signal?: AbortSignal) {
    return this.request('PATCH','/inventory/me/loadout',accountId,{slots,equipment},signal);
  }
  changeAccountUsername(accountId: string, username: string, signal?: AbortSignal) {
    return this.request('PATCH', '/users/me/username', accountId, { username }, signal);
  }
  changeAccountPassword(accountId: string, currentPassword: string, newPassword: string, signal?: AbortSignal) {
    return this.request('PATCH', '/users/me/password', accountId, { currentPassword, newPassword }, signal);
  }
  getCloudCheckpoint(signal?:AbortSignal) {return this.read('/saves/me/checkpoint',signal);}
  saveCloudCheckpoint(accountId:string,revision:number,position:{x:number;y:number},signal?:AbortSignal) {
    return this.request('PATCH','/saves/me/checkpoint',accountId,{revision,position,syncConsent:true},signal);
  }
  getCloudPreferences(signal?: AbortSignal) { return this.read('/saves/me/preferences', signal); }
  saveCloudPreferences(accountId: string, revision: number, preferences: Record<string, unknown>, syncConsent: true, signal?: AbortSignal) {
    if (syncConsent !== true) throw new Error('Explicit cloud sync consent required.');
    return this.request('PATCH','/saves/me/preferences',accountId,{revision,preferences,syncConsent},signal);
  }
  getFountainStatus(signal?:AbortSignal) {return this.read('/purchases/fountain',signal);}
  getFarmStatus(signal?:AbortSignal){return this.read('/world/me/farm',signal);}
  collectFarm(accountId:string,node:string,expectedReadyAt:number,signal?:AbortSignal){return this.request('POST','/world/me/farm/collect',accountId,{node,expectedReadyAt},signal);}
  getForgeQuest(signal?:AbortSignal) {return this.read('/world/me/forge-quest',signal);}
  changeForgeQuest(accountId:string,action:'accept'|'receive-pickaxe'|'complete',signal?:AbortSignal) {
    return this.request('POST','/world/me/forge-quest/command',accountId,{action},signal);
  }
  getCharacters(signal?:AbortSignal) {return this.read('/characters/catalog',signal);}
  getLyraTreasure(signal?:AbortSignal) {return this.read('/world/me/lyra-treasure',signal);}
  claimLyraTreasure(accountId:string,signal?:AbortSignal) {
    return this.request('POST','/world/me/lyra-treasure',accountId,{},signal);
  }
  getDiscoveries(signal?:AbortSignal) {return this.read('/world/me/discoveries',signal);}
  saveDiscoveries(accountId:string,regions:readonly ('village'|'farm')[],signal?:AbortSignal) {
    return this.request('PATCH','/world/me/discoveries',accountId,{regions},signal);
  }
  getDailyQuests(signal?:AbortSignal){return this.read('/quests/me/daily',signal);}
  changeDailyQuest(owner:string,body:{date:string;revision:number;templateId:number;action:'complete'|'swap'},signal?:AbortSignal){
    return this.request('POST','/quests/me/daily/command',owner,body,signal);
  }
  listPersonalQuests(before?:string,signal?:AbortSignal) {
    return this.read('/quests/me/personal'+(before?'?before='+encodeURIComponent(before):''),signal);
  }
  createPersonalQuest(accountId:string,draft:PersonalQuestDraft,signal?:AbortSignal) {
    if(draft.syncConsent!==true) throw new Error('Explicit cloud sync consent required.');
    // Construct only expected fields. Never send a whole local journal object.
    const {clientId,title,details,mode,difficulty,durationSeconds,syncConsent}=draft;
    return this.request('POST','/quests/me/personal',accountId,{clientId,title,details,mode,difficulty,durationSeconds,syncConsent},signal);
  }
  changePersonalQuest(accountId:string,id:string,revision:number,action:'start'|'complete'|'archive',signal?:AbortSignal) {
    if(!/^[a-fA-F0-9]{24}$/.test(id)) throw new Error('Invalid quest ID.');
    return this.request('PATCH',`/quests/me/personal/${id}`,accountId,{revision,action},signal);
  }
  private read(path:string,signal?:AbortSignal) {return this.request('GET',path,this.session.accountId()??'',undefined,signal);}
  private async request(method:'GET'|'POST'|'PATCH',path:string,accountId:string,body?:unknown,signal?:AbortSignal):Promise<unknown> {
    const token=this.session.getAccessToken();
    if(!token || !accountId.startsWith('mongo-') || this.session.accountId()!==accountId || signal?.aborted) throw new Error('Session unavailable.');
    const timeout=AbortSignal.timeout(35000);
    const response=await fetch(this.baseUrl+path,{method,headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},
      body:body===undefined?undefined:JSON.stringify(body),credentials:'omit',redirect:'error',cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout});
    if (!response.ok) {
      // Only Nest's explicit validation/auth rejection is definitive on a first attempt.
      // A timeout, conflict, rate limit or server error is always ambiguous.
      let confirmed = false;
      if ([400,401,403,404,422].includes(response.status)) {
        try {
          const error: unknown = await response.json();
          confirmed = !!error && typeof error === 'object' && 'statusCode' in error && error.statusCode === response.status;
        } catch { /* An intermediary or broken response is not proof of rejection. */ }
      }
      throw new PersistenceHttpError(response.status,confirmed);
    }
    const data:unknown=await response.json();
    if(signal?.aborted || this.session.accountId()!==accountId || this.session.getAccessToken()!==token) throw new Error('Session changed.');
    return data;
  }
}
