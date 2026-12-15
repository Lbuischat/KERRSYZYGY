import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal, untracked } from '@angular/core';
import type { Observable } from 'rxjs';
import { type InventoryItem, type GearSlot, GEAR_SLOTS, gearFor, normalizeGear, canQuickbar } from '../../features/game/hud/inventory/inventory-item.model';
import { GameSettingsService } from '../../features/game/settings/settings.service';
import { refreshKnownItemEffects } from '../../features/game/shop/shop-inventory.adapter';
import { AccountSessionService } from '../backend/account-session.service';
import { PlayerService } from '../game-state/player.service';
import { GameStateService } from '../game-state/game-state.service';
import { BuffService } from './buff.service';
import { UpgradeService } from './upgrade.service';
import { ItemEffectsRuntimeService } from './item-effects-runtime.service';
import { BackendReadService } from '../backend/backend-read.service';
import { GamePersistenceService } from '../backend/game-persistence.service';
import { checkedConsumeReceipt, expectedUse, isProgressItem, sameProgress, withProgress, type LocalProgress } from '../backend/cloud-progression';

const INITIAL: InventoryItem[] = [
  // O desenho original da berry não é substituído.
  { id: 'berry', name: 'Crimson Jewel', category: 'collectables',
    description: 'Fruta coletada no mapa: recupera 10 HP.',
    icon: '/assets/berry.png', quantity: 1, usable: true, maxStack: 99,
    buff: { type: 'health', value: 10 } },
  { id: 'astral-potion', name: 'Astral Potion', category: 'potions',
    description: 'Restaura 25 de stamina.',
    icon: '/assets/items/inventory/astral-potion.svg', quantity: 3,
    usable: true, maxStack: 99, buff: { type: 'stamina', value: 25 } },
  { id: 'star-fragment', name: 'Star Fragment', category: 'collectables',
    description: 'Concede 5 XP.',
    icon: '/assets/items/inventory/star-fragment.svg', quantity: 7,
    usable: true, maxStack: 99, effect: { type: 'xp', value: 5 } }
];

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly account = inject(AccountSessionService);
  private readonly playerService = inject(PlayerService);
  private readonly buffService = inject(BuffService);
  private readonly gameState = inject(GameStateService);
  private readonly upgrades = inject(UpgradeService);
  private readonly runtime = inject(ItemEffectsRuntimeService);

  private readonly settings = inject(GameSettingsService);
  private readonly backend = inject(BackendReadService);
  private readonly persistence = inject(GamePersistenceService);
  readonly cloudUseBusy = signal(false);
  readonly cloudUseMessage = signal('');
  private equipped: Partial<Record<GearSlot,string>> = {};
  private loadedKey = '';
  readonly revision = signal(0);

  equipment(slot:GearSlot): InventoryItem | undefined {
    this.load(); const id=this.equipped[slot]; return id ? this.getItem(id) : undefined;
  }
  snapshotEquipment(): Record<GearSlot,string|null> {
    this.load();
    return {melee:this.equipped.melee??null,ranged:this.equipped.ranged??null,armor:this.equipped.armor??null,accessory:this.equipped.accessory??null};
  }
  restoreCloudEquipment(accountId: string, equipment: Record<GearSlot,string|null>): boolean {
    if (this.account.accountId() !== accountId) return false;
    this.load();
    for (const slot of GEAR_SLOTS) {
      const id = equipment[slot];
      if (id !== null && (gearFor(id)?.slot !== slot || !this.items.some(item=>item.id===id && item.quantity>0))) return false;
    }
    this.equipped = {};
    for (const slot of GEAR_SLOTS) if (equipment[slot] !== null) this.equipped[slot] = equipment[slot]!;
    this.changed();
    return true;
  }
  equipmentBonus(slot:GearSlot):number { const item=this.equipment(slot);return item ? gearFor(item.id)?.bonus ?? 0 : 0; }
  isEquipped(id:string):boolean {const gear=gearFor(id);return !!gear && this.equipment(gear.slot)?.id===id;}
  equipItem(id:string):boolean {
    this.load(); const gear=gearFor(id); if(!gear || !this.items.some(i=>i.id===id&&i.quantity>0))return false;
    if(this.equipped[gear.slot]===id)return true;
    this.equipped[gear.slot]=id;this.changed();return true;
  }
  unequipItem(id:string):boolean {this.load();const gear=gearFor(id);if(!gear||this.equipped[gear.slot]!==id)return false;delete this.equipped[gear.slot];this.changed();return true;}
  private validateEquipment():void {for(const slot of GEAR_SLOTS){const id=this.equipped[slot];if(id && (gearFor(id)?.slot!==slot||!this.items.some(i=>i.id===id&&i.quantity>0)))delete this.equipped[slot];}}
  private get equipmentKey():string{return this.account.storageKey('equipment-slots-v1');}

  private items: InventoryItem[] = [];
  private latestHealth = 100;
  private latestMaxHealth = 100;
  private latestStamina = 100;
  private latestMaxStamina = 100;

  constructor() {
    // Compatível também com a versão antiga do GameStateService.
    const state = this.gameState as unknown as {
      playerVitals$?: Observable<{
        health: number; maxHealth: number; stamina: number; maxStamina: number;
      }>;
    };
    state.playerVitals$?.subscribe(v => {
      this.latestHealth = v.health;
      this.latestMaxHealth = v.maxHealth;
      this.latestStamina = v.stamina;
      this.latestMaxStamina = v.maxStamina;
    });
    this.load();
    effect(() => {
      this.account.accountId();
      untracked(() => {this.load();this.cloudUseMessage.set('');});
    });
  }

  getItems(): InventoryItem[] { this.load(); return this.items.map(item => ({ ...item })); }

  getItem(id: string): InventoryItem | undefined {
    this.load();
    const item = this.items.find(entry => entry.id === id);
    return item ? { ...item } : undefined;
  }

  addItem(item: InventoryItem, amount = 1): void {
    if (!item.id || !Number.isInteger(amount) || amount < 1) return;
    this.load();
    const normalized = normalizeGear(refreshKnownItemEffects({ ...item }));
    const existing = this.items.find(entry => entry.id === normalized.id);
    if (existing) {
      Object.assign(existing, normalized, { quantity: existing.quantity + amount });
    } else {
      this.items.push({ ...normalized, quantity: amount });
    }
    const gear=gearFor(normalized.id);
    if (gear && this.settings.autoEquip) {
      const current=this.equipped[gear.slot];
      if(!current || gear.bonus>(gearFor(current)?.bonus??0)) this.equipped[gear.slot]=normalized.id;
    }
    this.changed();
  }

  removeItem(id: string, amount = 1): boolean {
    if (!Number.isInteger(amount) || amount < 1) return false;
    this.load();
    const entry = this.items.find(item => item.id === id);
    if (!entry || entry.quantity < amount) return false;
    entry.quantity -= amount;
    if (entry.quantity === 0) this.items = this.items.filter(item => item.id !== id);
    this.validateEquipment();
    this.changed();
    return true;
  }

  useItem(id: string): boolean {
    this.load();
    if(gearFor(id))return this.equipItem(id);
    const item = this.items.find(entry => entry.id === id);
    if (!item || !canQuickbar(item)) return false;
    const effect = item.effect;
    const buff = item.buff;
    if (!effect && !buff) return false;
    // Authenticated progression items must use the asynchronous server operation.
    if (this.account.accountId()?.startsWith('mongo-') && isProgressItem(item)) return false;

    const p = this.runtime.playerVitals;
    const missingHp = p ? p.health < p.maxHealth : this.latestHealth < this.latestMaxHealth;
    const missingStamina = p ? p.stamina < p.maxStamina : this.latestStamina < this.latestMaxStamina;

    // Não desperdiçar consumíveis sem necessidade.
    if (buff?.type === 'health' && buff.duration === undefined && !missingHp) return false;
    if (buff?.type === 'stamina' && buff.duration === undefined && !missingStamina) return false;
    if (effect?.type === 'dualRestore' && buff?.duration === undefined &&
        !(effect.health > 0 && missingHp) && !(effect.stamina > 0 && missingStamina)) return false;

    if (effect?.type === 'upgrade') {
      // Só gastar a unidade se a melhoria realmente couber no limite.
      if (!this.upgrades.apply(effect.stats)) return false;
    } else if (effect?.type === 'xp') {
      this.playerService.addXp(effect.value);
    } else if (effect?.type === 'shopXp') {
      this.playerService.addShopXp(effect.value);
    } else if (effect?.type === 'dualRestore') {
      if (missingHp && effect.health > 0) this.buffService.addBuff({ type: 'health', value: effect.health });
      if (missingStamina && effect.stamina > 0) this.buffService.addBuff({ type: 'stamina', value: effect.stamina });
    }

    if (buff) this.buffService.addBuff(buff);
    return this.removeItem(id, 1);
  }

  private progressState(): LocalProgress {
    return {credits:this.playerService.credits(),shopXp:this.playerService.shopXp(),inventory:this.getItems(),
      progression:{xp:this.playerService.xp(),level:this.playerService.level(),upgrades:{...this.upgrades.bonuses()}}};
  }
  async useItemAsync(id: string): Promise<boolean> {
    if(this.cloudUseBusy())return false;
    const item=this.getItem(id);
    if (!this.account.accountId()?.startsWith('mongo-') || !isProgressItem(item)) {this.cloudUseMessage.set('');return this.useItem(id);}
    return this.useCloudProgress(id);
  }
  async recoverCloudProgress(): Promise<boolean> {
    try {
      const intent=this.persistence.getPendingEconomy();
      if(intent?.operation!=='me/use-progression-item')throw new Error('No pending progression item.');
      return await this.useCloudProgress(intent.itemCode);
    }catch(error){this.cloudUseMessage.set(error instanceof Error?error.message:'Recovery unavailable.');return false;}
  }
  private async useCloudProgress(id:string):Promise<boolean> {
    if(this.cloudUseBusy())return false;
    const owner=this.account.accountId(),token=this.account.getAccessToken();
    if(!owner||!token||!navigator.locks){this.cloudUseMessage.set('Sign in to use cloud progression items.');return false;}
    const current=()=>{if(this.account.accountId()!==owner||this.account.getAccessToken()!==token)throw new Error('Session changed.');};
    this.cloudUseBusy.set(true);this.cloudUseMessage.set('Checking cloud progression…');
    try {
      return await navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
        if(!lock)throw new Error('Another economy operation is in progress.');
        current();
        const pending=this.persistence.getPendingEconomy();
        const intent=this.persistence.prepareEconomy('me/use-progression-item',id,1);
        const catalog=await this.backend.getInventoryCatalog();current();
        const definition=catalog.items.find(i=>i.code===id);
        if(!definition)throw new Error('Unknown item.');
        let raw:unknown=null;
        if(pending){const r=await this.persistence.getEconomyReceipt(intent) as {receipt?:unknown};current();raw=r.receipt??null;}
        if(!raw){
          const before=withProgress(await this.backend.getEconomySnapshot());current();
          const local=this.progressState(),item=this.getItem(id);
          if(!item||!sameProgress(before,local))throw new Error('Local progression or inventory differs from Atlas. No item consumed.');
          if(item.effect?.type==='xp'&&this.buffService.getTotalBuffValue('xpGain')>0)throw new Error('Wait until the temporary XP bonus ends.');
          expectedUse(local,item);
          const r=await this.persistence.submitEconomy(intent) as {receipt?:unknown};current();raw=r.receipt;
        }
        const receipt=checkedConsumeReceipt(intent,raw,definition._id);
        const after=withProgress(await this.backend.getEconomySnapshot());current();
        const local=this.progressState();
        if(!sameProgress(after,local)){
          const item=this.getItem(id);
          if(!item||!sameProgress(after,expectedUse(local,item)))throw new Error('Cloud item used, but progress differs. Operation preserved for recovery.');
          if(!this.playerService.applyCloudProgress(owner,{xp:after.progression.xp,level:after.progression.level,shopXp:after.wallet.shopXp})||
            !this.upgrades.restoreCloud(owner,after.progression.upgrades)||!this.removeItem(id,1))throw new Error('Local application incomplete. Operation preserved.');
        }
        // Confirm durable local state before releasing the retry identifier.
        const profile=JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile'))??'null');
        const items=JSON.parse(localStorage.getItem(this.key)??'null');
        const upgrades=JSON.parse(localStorage.getItem(this.account.storageKey('kerr-permanent-upgrades-v1'))??'null');
        if(!profile||!Array.isArray(items)||!upgrades||!sameProgress(after,{credits:profile.credits,shopXp:profile.shopXp,inventory:items,progression:{xp:profile.xp,level:profile.level,upgrades}}))throw new Error('Local storage not confirmed. Operation preserved.');
        this.persistence.acknowledgeEconomy(intent,receipt);
        this.cloudUseMessage.set('Item used. Cloud progression confirmed.');return true;
      });
    } catch(error){if(this.account.accountId()===owner&&this.account.getAccessToken()===token)this.cloudUseMessage.set(error instanceof Error?error.message:'Item use unavailable.');return false;}
    finally {this.cloudUseBusy.set(false);}
  }

  addBerry(amount: number): void {
    if (!Number.isInteger(amount) || amount < 1) return;
    this.addItem(INITIAL[0], amount);
  }

  private changed(): void {
    this.revision.update(n => n + 1);
    this.save();
  }

  private get key(): string {
    // Mantém a chave já usada pela hotbar e inventário existente.
    return this.account.storageKey('inventory-items-v2');
  }

  private load(): void {
    if(this.loadedKey===this.key)return;
    this.loadedKey=this.key;
    this.equipped={};
    let loaded = INITIAL.map(item => refreshKnownItemEffects({ ...item }));
    if (isPlatformBrowser(this.platformId)) {
      try {
        const raw = localStorage.getItem(this.key);
        if (raw) {
          const json: unknown = JSON.parse(raw);
          if (Array.isArray(json)) {
            loaded = json
              .filter((x): x is InventoryItem => !!x && typeof x.id === 'string' &&
                typeof x.quantity === 'number' && Number.isInteger(x.quantity) &&
                x.quantity > 0 && typeof x.name === 'string' &&
                typeof x.description === 'string' && typeof x.category === 'string')
              .map(x => {
                const updated = normalizeGear(refreshKnownItemEffects({ ...x }));
                if (updated.id === 'berry') {
                  return { ...updated, category: 'collectables' as const, icon: '/assets/berry.png' };
                }
                if (updated.id === 'astral-potion') {
                  updated.icon = '/assets/items/inventory/astral-potion.svg';
                }
                if (updated.id === 'star-fragment') {
                  updated.icon = '/assets/items/inventory/star-fragment.svg';
                }
                return updated;
              });
          }
        }
      } catch (e) {
        console.warn('Inventário antigo não pôde ser lido:', e);
      }
    }
    this.items = loaded;
    if(isPlatformBrowser(this.platformId)) {
      try {
        const raw=localStorage.getItem(this.equipmentKey);
        if(raw===null){
          // Preserve bonuses previously granted just by owning the starter weapons.
          for(const id of ['forge-sword','forge-catalyst'])if(this.items.some(i=>i.id===id))this.equipped[gearFor(id)!.slot]=id;
          localStorage.setItem(this.equipmentKey,JSON.stringify(this.equipped));
        }else{
          const saved:unknown=JSON.parse(raw);
          if(saved && typeof saved==='object')for(const slot of GEAR_SLOTS){const id=(saved as Record<string,unknown>)[slot];if(typeof id==='string')this.equipped[slot]=id;}
        }
      }catch { /* Keep a usable in-memory inventory. */ }
    }
    this.validateEquipment();
    this.revision.update(n => n + 1);
  }

  private save(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try { localStorage.setItem(this.key, JSON.stringify(this.items)); localStorage.setItem(this.equipmentKey,JSON.stringify(this.equipped)); }
    catch (e) { console.warn('Falha ao salvar inventário:', e); }
  }
}
