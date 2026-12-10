import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';

export type EconomyOperation = 'shop' | 'guild' | 'farm' | 'forge' | 'forge/craft' | 'me/use-progression-item';
export interface EconomyIntent {
  readonly accountId: string;
  readonly operation: EconomyOperation;
  readonly itemCode: string;
  readonly quantity: number;
  readonly requestId: string;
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
  private readonly baseUrl = 'http://localhost:3000';
  prepareEconomy(operation:EconomyOperation,itemCode:string,quantity=1):EconomyIntent {
    const accountId=this.session.accountId();
    if(!accountId?.startsWith('mongo-') || !this.session.getAccessToken()) throw new Error('Authentication required.');
    if(!/^[a-z0-9-]{1,100}$/.test(itemCode) || !Number.isSafeInteger(quantity) || quantity<1 || quantity>2147483647 ||
      (['forge','forge/craft','me/use-progression-item'].includes(operation) && quantity!==1)) throw new Error('Invalid economy intent.');
    return Object.freeze({accountId,operation,itemCode,quantity,requestId:crypto.randomUUID()});
  }
  submitEconomy(intent:EconomyIntent,signal?:AbortSignal):Promise<unknown> {
    if (!['shop','guild','farm','forge','forge/craft','me/use-progression-item'].includes(intent.operation)) throw new Error('Invalid economy operation.');
    const body = intent.operation==='me/use-progression-item' ? {itemCode:intent.itemCode,requestId:intent.requestId} :
      {itemCode:intent.itemCode,quantity:intent.quantity,requestId:intent.requestId};
    return this.request('POST',`/purchases/${intent.operation}`,intent.accountId,body,signal);
  }
  getCharacters(signal?:AbortSignal) {return this.read('/characters/catalog',signal);}
  getDiscoveries(signal?:AbortSignal) {return this.read('/world/me/discoveries',signal);}
  saveDiscoveries(accountId:string,regions:readonly ('village'|'farm')[],signal?:AbortSignal) {
    return this.request('PATCH','/world/me/discoveries',accountId,{regions},signal);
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
    if(!response.ok) throw new Error(`Backend HTTP ${response.status}. Reconcile uncertain writes before retrying.`);
    const data:unknown=await response.json();
    if(signal?.aborted || this.session.accountId()!==accountId || this.session.getAccessToken()!==token) throw new Error('Session changed.');
    return data;
  }
}
