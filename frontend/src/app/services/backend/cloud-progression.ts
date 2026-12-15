import type { EconomySnapshot, PurchaseReceipt } from './backend-read.service';
import type { InventoryItem } from '../../features/game/hud/inventory/inventory-item.model';
import { receiptMatches, type EconomyIntent } from './economy-journal';
import { sameEconomy, type LocalEconomy } from './shop-cloud-reconciliation';

const limits = {maxHealth:250,maxStamina:180,damage:.7,speed:.3,xpGain:.5} as const;
export type ProgressUpgrades = Record<keyof typeof limits,number>;
export interface Progress { xp:number; level:number; upgrades:ProgressUpgrades }
export type ProgressEconomy = EconomySnapshot & {progression:Progress};
export type LocalProgress = LocalEconomy & {progression:Progress};
const integer = (n:unknown):n is number => typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=2147483647;
export function checkedProgress(value:unknown):Progress {
  const p=value as Progress|undefined;
  if(!p || !integer(p.xp)||!integer(p.level)||p.xp>=50+p.level*5||!p.upgrades ||
     !Object.entries(limits).every(([k,max])=>{const n=p.upgrades[k as keyof ProgressUpgrades];return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;}))throw new Error('Invalid cloud progression.');
  return {xp:p.xp,level:p.level,upgrades:{maxHealth:p.upgrades.maxHealth,maxStamina:p.upgrades.maxStamina,damage:p.upgrades.damage,speed:p.upgrades.speed,xpGain:p.upgrades.xpGain}};
}
export function withProgress(snapshot:EconomySnapshot):ProgressEconomy {
  return {...snapshot,progression:checkedProgress((snapshot as Partial<ProgressEconomy>).progression)};
}
export function sameProgress(a:ProgressEconomy,b:LocalProgress):boolean {
  return sameEconomy(a,b)&&a.progression.xp===b.progression.xp&&a.progression.level===b.progression.level&&
    (Object.keys(limits) as (keyof ProgressUpgrades)[]).every(k=>a.progression.upgrades[k]===b.progression.upgrades[k]);
}
export function isProgressItem(item:InventoryItem|undefined):boolean {
  return !!item?.usable&&!item.buff&&['xp','shopXp','upgrade'].includes(item.effect?.type??'');
}
// Predict only to verify the server receipt. This never authorizes a reward.
export function expectedUse(before:LocalProgress,item:InventoryItem):LocalProgress {
  const p=checkedProgress(before.progression),effect=item.effect;
  if(!isProgressItem(item)||!effect||!before.inventory.some(i=>i.id===item.id&&i.quantity>0))throw new Error('Unsupported item.');
  let shopXp=before.shopXp;
  if(effect.type==='xp'||effect.type==='shopXp'){
    if(!integer(effect.value)||effect.value<1||effect.value>100000)throw new Error('Invalid item effect.');
    if(effect.type==='shopXp')shopXp+=effect.value;
    else {p.xp+=Math.ceil(effect.value*(1+p.upgrades.xpGain));while(p.xp>=50+p.level*5){p.xp-=50+p.level*5;p.level++;}}
  }else if(effect.type==='upgrade'){
    let changed=false;
    for(const [key,increase] of Object.entries(effect.stats)){
      const k=key as keyof ProgressUpgrades;
      if(!Object.prototype.hasOwnProperty.call(limits,k)||typeof increase!=='number'||!Number.isFinite(increase)||increase<=0)throw new Error('Invalid upgrade.');
      const next=Math.min(limits[k],Math.round((p.upgrades[k]+increase)*10000)/10000);changed ||= next>p.upgrades[k];p.upgrades[k]=next;
    }
    if(!changed)throw new Error('Upgrade limit reached.');
  }
  if(!integer(shopXp))throw new Error('Invalid Shop XP.');
  return {...before,shopXp,progression:checkedProgress(p),inventory:before.inventory.map(i=>i.id===item.id?{...i,quantity:i.quantity-1}:i).filter(i=>i.quantity>0)};
}
export function checkedConsumeReceipt(intent:EconomyIntent,raw:unknown,itemId:string):PurchaseReceipt {
  const r=raw as PurchaseReceipt|null;
  if(intent.operation!=='me/use-progression-item'||!r||!receiptMatches(intent,raw)||r.item_id!==itemId||r.currency!=='credits'||r.total_price!==0||r.unit_price!==0)throw new Error('Invalid consumption receipt.');
  return r;
}
