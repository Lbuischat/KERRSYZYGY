import { Injectable,inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { BackendReadService } from './backend-read.service';
import { GamePersistenceService } from './game-persistence.service';
import { PlayerService } from '../game-state/player.service';
import { InventoryService } from '../inventory/inventory.service';
import { FORGE_ITEMS } from '../../features/game/village/forge-runtime';
import { hasOtherWorldPending } from './pending-world-operations';
import { sameEconomy } from './shop-cloud-reconciliation';
import { checkedForgeState,reconcilePickaxe,FORGE_PENDING,type ForgeCloudAction } from './forge-cloud';
@Injectable({providedIn:'root'})
export class ForgeCloudService {
 private readonly account=inject(AccountSessionService);
 private readonly backend=inject(BackendReadService);
 private readonly persistence=inject(GamePersistenceService);
 private readonly player=inject(PlayerService);
 private readonly inventory=inject(InventoryService);
 private local(){return {credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()};}
 async status(){return checkedForgeState(await this.persistence.getForgeQuest());}
 async command(action:ForgeCloudAction){
  const owner=this.account.accountId(),token=this.account.getAccessToken();
  const current=()=>{if(!owner||!token||this.account.accountId()!==owner||this.account.getAccessToken()!==token)throw new Error('Sessão alterada.');};
  current();if(!navigator.locks)throw new Error('Sincronização indisponível.');
  return navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
   if(!lock)throw new Error('Outra operação em andamento.');current();
   if(this.persistence.getPendingEconomy()||hasOtherWorldPending(localStorage,k=>this.account.storageKey(k),FORGE_PENDING))throw new Error('Recupere operações pendentes primeiro.');
   const key=this.account.storageKey(FORGE_PENDING),raw=localStorage.getItem(key);
   let state=await this.status();current();let remote=await this.backend.getEconomySnapshot();current();
   let pending:{action:ForgeCloudAction;quantity:number};
   if(raw){pending=JSON.parse(raw);if(!pending||!['accept','receive-pickaxe'].includes(pending.action)||!Number.isSafeInteger(pending.quantity)||pending.quantity<0)throw new Error('Operação da forja inválida.');}
   else {
    if(!sameEconomy(remote,this.local()))throw new Error('Inventário ou carteira diverge do Atlas. Compare na aba Conta.');
    if(action==='receive-pickaxe'&&state.stage===0)throw new Error('Aceite a missão primeiro.');
    if(action==='accept'&&state.stage>=1||action==='receive-pickaxe'&&state.stage>=2)return state;
    pending={action,quantity:remote.inventory.find(i=>i.itemCode==='forge-pickaxe')?.quantity??0};
    localStorage.setItem(key,JSON.stringify(pending));
   }
   const target=pending.action==='accept'?1:2;
   if(state.stage<target){if(!sameEconomy(remote,this.local()))throw new Error('Economia divergente.');await this.persistence.changeForgeQuest(owner!,pending.action);current();state=await this.status();current();remote=await this.backend.getEconomySnapshot();current();}
   if(state.stage<target)throw new Error('Etapa não confirmada.');
   if(pending.action==='receive-pickaxe'){
    const decision=reconcilePickaxe(remote,this.local(),pending.quantity);
    if(decision==='apply')this.inventory.addItem(FORGE_ITEMS.pickaxe,1);
    else if(decision!=='already-applied')throw new Error('Picareta não reconciliada.');
   }
   const profile=JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile'))??'null');
   const rows=JSON.parse(localStorage.getItem(this.account.storageKey('inventory-items-v2'))??'null');
   if(!profile||!Array.isArray(rows)||!sameEconomy(remote,this.local())||!sameEconomy(remote,{credits:profile.credits,shopXp:profile.shopXp,inventory:rows}))throw new Error('Salvamento local não confirmado.');
   localStorage.removeItem(key);return state;
  });
 }
}
