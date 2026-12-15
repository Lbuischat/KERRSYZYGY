import { Injectable, inject } from '@angular/core';
import { AccountSessionService } from './account-session.service';
import { BackendReadService, type PurchaseReceipt } from './backend-read.service';
import { hasOtherWorldPending } from './pending-world-operations';
import { GamePersistenceService } from './game-persistence.service';
import { receiptMatches } from './economy-journal';
import { reconcileShopPurchase, sameEconomy } from './shop-cloud-reconciliation';
import { PlayerService } from '../game-state/player.service';
import { InventoryService } from '../inventory/inventory.service';
import { FOUNTAIN_COST, FOUNTAIN_LIMIT, fountainRewardItem, type FountainCloudStatus } from '../../features/game/village/fountain-runtime';

@Injectable({providedIn:'root'})
export class FountainCloudService {
  private readonly account = inject(AccountSessionService);
  private readonly backend = inject(BackendReadService);
  private readonly persistence = inject(GamePersistenceService);
  private readonly player = inject(PlayerService);
  private readonly inventory = inject(InventoryService);
  private local() {return {credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()};}
  pending(): boolean {
    try {return this.persistence.getPendingEconomy()?.operation === 'fountain';} catch {return false;}
  }
  async status(): Promise<FountainCloudStatus> {
    const raw = await this.persistence.getFountainStatus() as FountainCloudStatus;
    if (!raw || typeof raw.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.day) || !Number.isSafeInteger(raw.used) || raw.used < 0 || raw.used > FOUNTAIN_LIMIT || raw.remaining !== FOUNTAIN_LIMIT-raw.used || !Number.isSafeInteger(raw.shopXp) || raw.shopXp < 0) throw new Error('Estado da fonte inválido.');
    return raw;
  }
  async offer(): Promise<string> {
    const owner = this.account.accountId(), token = this.account.getAccessToken();
    const current = () => {if (!owner || !token || this.account.accountId() !== owner || this.account.getAccessToken() !== token) throw new Error('Sessão alterada.');};
    current();
    if (!navigator.locks) throw new Error('Operações sincronizadas indisponíveis neste navegador.');
    return navigator.locks.request(`kerr-economy:${owner}`, {ifAvailable:true}, async lock => {
      if (!lock) throw new Error('Outra operação econômica está em andamento.');
      current();
      if (hasOtherWorldPending(localStorage,key=>this.account.storageKey(key))) throw new Error('Recupere as operações pendentes primeiro.');
      const pending = this.persistence.getPendingEconomy();
      const intent = this.persistence.prepareEconomy('fountain','astral-fountain',1);
      let raw:unknown = null;
      if (pending) {
        const result = await this.persistence.getEconomyReceipt(intent) as {receipt?:unknown};current();raw = result.receipt ?? null;
      }
      if (!raw) {
        const before = await this.backend.getEconomySnapshot();current();
        if (!sameEconomy(before,this.local())) throw new Error('Progresso diverge do Atlas. Compare na aba Conta.');
        // Pending requests use their original ID, even across UTC days.
        if (!pending) {
          const status = await this.status();current();
          if (status.remaining < 1 || status.shopXp < FOUNTAIN_COST) throw new Error('Limite diário ou Shop XP insuficiente.');
        }
        const result = await this.persistence.submitEconomy(intent) as {purchase?:unknown};current();raw = result.purchase;
      }
      const receipt = raw as PurchaseReceipt | null;
      if (!receipt || !receiptMatches(intent,receipt) || receipt.currency !== 'xp' || receipt.unit_price !== FOUNTAIN_COST || receipt.total_price !== FOUNTAIN_COST || typeof receipt.item_id !== 'string' || !/^[a-fA-F0-9]{24}$/.test(receipt.item_id) || !Number.isFinite(Date.parse(receipt.purchased_at))) throw new Error('Comprovante da fonte inválido.');
      const catalog = await this.backend.getInventoryCatalog();current();
      const code = catalog.items.find(i=>i._id===receipt.item_id)?.code;
      const reward = code ? fountainRewardItem(code) : undefined;
      if (!code || !reward) throw new Error('Item da fonte não reconhecido. Operação preservada.');
      const after = await this.backend.getEconomySnapshot();current();
      const reconciliation = reconcileShopPurchase(after,this.local(),{...intent,itemCode:code},receipt);
      if (reconciliation === 'conflict') throw new Error('Oferenda registrada, mas há divergência local. Operação preservada.');
      if (reconciliation === 'apply') {
        this.inventory.addItem(reward.item,1);
        this.player.setShopXp(after.wallet.shopXp);
      }
      if (!sameEconomy(after,this.local())) throw new Error('Não foi possível confirmar a economia.');
      const profile = JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile'))??'null');
      const rows = JSON.parse(localStorage.getItem(this.account.storageKey('inventory-items-v2'))??'null');
      if (!profile || !Array.isArray(rows) || !sameEconomy(after,{credits:profile.credits,shopXp:profile.shopXp,inventory:rows})) throw new Error('Salvamento local não confirmado. Operação preservada.');
      this.persistence.acknowledgeEconomy(intent,receipt);
      return code;
    });
  }
}
