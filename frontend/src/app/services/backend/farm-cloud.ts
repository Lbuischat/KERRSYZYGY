import type { EconomySnapshot } from './backend-read.service';
import { sameEconomy, type LocalEconomy } from './shop-cloud-reconciliation';
export const FARM_CODES:Readonly<Record<string,string>>=Object.freeze({moonflower:'farm-flower',herb:'farm-herb',crystal:'farm-crystal',flower2:'farm-flower',egg1:'farm-egg',egg2:'farm-egg',milk:'farm-milk',apple:'farm-apple',carrot:'farm-carrot',wheat:'farm-wheat',sunflower:'farm-flower'});
export const FARM_PENDING='kerr-farm-pending-v1';
export interface FarmStatus {now:number;cooldowns:Record<string,number>}
export interface FarmPending {node:string;expectedReadyAt:number;quantity:number}
const int=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export function checkedFarmStatus(raw:unknown):FarmStatus {
 const d=raw as FarmStatus;
 if(!d||!int(d.now)||!d.cooldowns||Object.keys(d.cooldowns).length!==Object.keys(FARM_CODES).length||!Object.keys(FARM_CODES).every(k=>int(d.cooldowns[k])))throw new Error('Invalid farm status.');
 return d;
}
export function checkedFarmPending(raw:unknown):FarmPending {
 const d=raw as FarmPending;
 if(!d||!Object.prototype.hasOwnProperty.call(FARM_CODES,d.node)||!int(d.expectedReadyAt)||!int(d.quantity))throw new Error('Invalid pending harvest.');
 return d;
}
export function farmRecovery(p:FarmPending,status:FarmStatus,remote:EconomySnapshot,local:LocalEconomy):'retry'|'apply'|'already-applied'|'conflict' {
 const code=FARM_CODES[p.node], at=status.cooldowns[p.node];
 const quantity=remote.inventory.find(i=>i.itemCode===code)?.quantity??0;
 if(at===p.expectedReadyAt&&quantity===p.quantity&&sameEconomy(remote,local))return 'retry';
 if(at<=p.expectedReadyAt||quantity!==p.quantity+1)return 'conflict';
 if(sameEconomy(remote,local))return 'already-applied';
 const before={...remote,inventory:remote.inventory.map(i=>i.itemCode===code?{...i,quantity:i.quantity-1}:i).filter(i=>i.quantity>0)};
 return sameEconomy(before,local)?'apply':'conflict';
}
