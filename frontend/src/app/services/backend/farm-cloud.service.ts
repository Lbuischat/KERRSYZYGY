import { Injectable,inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { BackendReadService } from './backend-read.service';
import { GamePersistenceService } from './game-persistence.service';
import { PlayerService } from '../game-state/player.service';
import { InventoryService } from '../inventory/inventory.service';
import type { InventoryItem } from '../../features/game/hud/inventory/inventory-item.model';
import { checkedFarmStatus,checkedFarmPending,farmRecovery,FARM_CODES,FARM_PENDING,type FarmPending } from './farm-cloud';
import { hasOtherWorldPending } from './pending-world-operations';
import { sameEconomy } from './shop-cloud-reconciliation';
@Injectable({providedIn:'root'})
export class FarmCloudService {
 private readonly account=inject(AccountSessionService);
 private readonly backend=inject(BackendReadService);
 private readonly persistence=inject(GamePersistenceService);
 private readonly player=inject(PlayerService);
 private readonly inventory=inject(InventoryService);
 private local(){return {credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()};}
 async collect(node:string,item:InventoryItem):Promise<{readyAt:number;granted:boolean}> {
  const owner=this.account.accountId(),token=this.account.getAccessToken();
  const current=()=>{if(!owner||!token||this.account.accountId()!==owner||this.account.getAccessToken()!==token)throw new Error('Sessão alterada.');};
  current();if(!navigator.locks||FARM_CODES[node]!==item.id)throw new Error('Coleta indisponível.');
  return navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
   if(!lock)throw new Error('Outra operação em andamento.');current();
   if(this.persistence.getPendingEconomy()||hasOtherWorldPending(localStorage,k=>this.account.storageKey(k),FARM_PENDING))throw new Error('Recupere operações pendentes primeiro.');
   const key=this.account.storageKey(FARM_PENDING),raw=localStorage.getItem(key);
   let status=checkedFarmStatus(await this.persistence.getFarmStatus());current();
   let remote=await this.backend.getEconomySnapshot();current();
   let pending:FarmPending;
   if(raw){pending=checkedFarmPending(JSON.parse(raw));if(pending.node!==node)throw new Error('Retorne ao recurso anterior para recuperar a coleta.');}
   else {
    if(!sameEconomy(remote,this.local()))throw new Error('Inventário ou carteira diverge do Atlas. Compare na aba Conta.');
    if(status.cooldowns[node]>status.now)return {readyAt:status.cooldowns[node],granted:false};
    pending={node,expectedReadyAt:status.cooldowns[node],quantity:remote.inventory.find(i=>i.itemCode===item.id)?.quantity??0};
    localStorage.setItem(key,JSON.stringify(pending));
   }
   let result=farmRecovery(pending,status,remote,this.local());
   if(result==='retry'){
    await this.persistence.collectFarm(owner!,node,pending.expectedReadyAt);current();
    status=checkedFarmStatus(await this.persistence.getFarmStatus());current();remote=await this.backend.getEconomySnapshot();current();
    result=farmRecovery(pending,status,remote,this.local());
   }
   if(result==='apply')this.inventory.addItem(item,1);
   else if(result!=='already-applied')throw new Error('Coleta não reconciliada. Operação preservada.');
   const profile=JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile'))??'null');
   const rows=JSON.parse(localStorage.getItem(this.account.storageKey('inventory-items-v2'))??'null');
   if(!profile||!Array.isArray(rows)||!sameEconomy(remote,this.local())||!sameEconomy(remote,{credits:profile.credits,shopXp:profile.shopXp,inventory:rows}))throw new Error('Salvamento local não confirmado.');
   localStorage.removeItem(key);return {readyAt:status.cooldowns[node],granted:true};
  });
 }
}
