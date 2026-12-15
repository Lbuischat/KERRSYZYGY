import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { BackendReadService } from './backend-read.service';
import { GamePersistenceService } from './game-persistence.service';
import { PlayerService } from '../game-state/player.service';
import { InventoryService } from '../inventory/inventory.service';
import type { InventoryItem } from '../../features/game/hud/inventory/inventory-item.model';
import { sameEconomy } from './shop-cloud-reconciliation';
import { checkedVillageReceipt, matchVillageOffer, reconcileVillageTrade, type Material, type VillageTrade } from './village-cloud-trade';

@Injectable({providedIn:'root'})
export class VillageCloudTradeService {
  private readonly account = inject(AccountSessionService);
  private readonly backend = inject(BackendReadService);
  private readonly persistence = inject(GamePersistenceService);
  private readonly player = inject(PlayerService);
  private readonly inventory = inject(InventoryService);
  private local() {return {credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()};}

  pending(operation:VillageTrade,itemCode:string):boolean {
    try {const p=this.persistence.getPendingEconomy();return p?.operation===operation&&p.itemCode===itemCode;}catch{return false;}
  }

  // Shared lock and journal with the Shop. Never fall back to a local debit.
  async trade(operation:VillageTrade,item:InventoryItem,price:number,recipe:readonly Material[]=[]):Promise<void> {
    const owner=this.account.accountId(),token=this.account.getAccessToken();
    const current=()=>{if(!owner||!token||this.account.accountId()!==owner||this.account.getAccessToken()!==token) throw new Error('Sessão alterada.');};
    current();
    if(!navigator.locks)throw new Error('Compras sincronizadas indisponíveis neste navegador.');
    await navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
      if(!lock)throw new Error('Outra operação está em andamento.');
      current();
      const pending=this.persistence.getPendingEconomy();
      const intent=this.persistence.prepareEconomy(operation,item.id,1);
      const catalog=await this.backend.getMerchantCatalog();current();
      const offer=catalog.offers.find(o=>o.merchant===(operation==='forge/craft'?'forge':operation)&&o.itemCode===item.id);
      if(!matchVillageOffer(intent,offer,price,recipe))throw new Error('Catálogo divergente. Operação não enviada.');
      let raw:unknown=null;
      if(pending){const result=await this.persistence.getEconomyReceipt(intent) as {receipt?:unknown};current();raw=result.receipt??null;}
      if(!raw){
        const before=await this.backend.getEconomySnapshot();current();
        if(!sameEconomy(before,this.local()))throw new Error('Carteira ou inventário divergem do Atlas. Progresso preservado.');
        if(operation!=='forge/craft'&&before.wallet.credits<price)throw new Error('Créditos insuficientes.');
        if(recipe.some(m=>(before.inventory.find(i=>i.itemCode===m.itemCode)?.quantity??0)<m.quantity))throw new Error('Materiais insuficientes.');
        const result=await this.persistence.submitEconomy(intent) as {purchase?:unknown};current();raw=result.purchase;
      }
      const receipt=checkedVillageReceipt(intent,raw,price);
      const items=await this.backend.getInventoryCatalog();current();
      if(!Array.isArray(items.items)||!items.items.some(i=>i.code===item.id&&i._id===receipt.item_id))throw new Error('Comprovante não corresponde ao item.');
      const after=await this.backend.getEconomySnapshot();current();
      const result=reconcileVillageTrade(after,this.local(),intent,receipt,recipe);
      if(result==='conflict')throw new Error('Operação registrada, mas o progresso diverge. Identificador preservado.');
      if(result==='apply'){
        // No awaits during local application. A partial disk write retains the journal.
        for(const m of recipe)if(!this.inventory.removeItem(m.itemCode,m.quantity))throw new Error('Materiais locais divergentes. Operação preservada.');
        this.inventory.addItem(item,1);
        if(operation!=='forge/craft')this.player.setCredits(after.wallet.credits);
      }
      if(!sameEconomy(after,this.local()))throw new Error('Não foi possível reconciliar a operação.');
      const profile=JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile'))??'null');
      const rows=JSON.parse(localStorage.getItem(this.account.storageKey('inventory-items-v2'))??'null');
      if(!profile||!Array.isArray(rows)||!sameEconomy(after,{credits:profile.credits,shopXp:profile.shopXp,inventory:rows}))throw new Error('Armazenamento local não confirmado. Operação preservada.');
      this.persistence.acknowledgeEconomy(intent,receipt);
    });
  }
}
