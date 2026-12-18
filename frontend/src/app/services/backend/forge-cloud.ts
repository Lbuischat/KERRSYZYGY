import type { EconomySnapshot } from './backend-read.service';
import { sameEconomy, type LocalEconomy } from './shop-cloud-reconciliation';
export const FORGE_PENDING='kerr-forge-pending-v1';
export type ForgeCloudAction='accept'|'receive-pickaxe';
export interface ForgeCloudState {stage:0|1|2|3; guardian:boolean; mined:string[]; wood:string[];}
export function checkedForgeState(raw:unknown):ForgeCloudState {
 const r=raw as {stage:number;guardianDefeated:boolean;mined:string[];wood:string[];unlocked:boolean}|null;
 if(!r||![0,1,2,3].includes(r.stage)||typeof r.guardianDefeated!=='boolean'||r.unlocked!==(r.stage===3)||!Array.isArray(r.mined)||!Array.isArray(r.wood)||r.mined.some(n=>typeof n!=='string'||! /^(iron-[abc]|crystal|steel-[ab]|ancient-[ab]|singularity-[ab])$/.test(n))||r.wood.some(n=>typeof n!=='string'||! /^wood-[abc]$/.test(n))||new Set(r.mined).size!==r.mined.length||new Set(r.wood).size!==r.wood.length)throw new Error('Invalid forge state.');
 return {stage:r.stage as ForgeCloudState['stage'],guardian:r.guardianDefeated,mined:[...r.mined],wood:[...r.wood]};
}
export function reconcilePickaxe(remote:EconomySnapshot,local:LocalEconomy,initialQuantity:number):'already-applied'|'apply'|'conflict'{
 const q=remote.inventory.find(i=>i.itemCode==='forge-pickaxe')?.quantity??0;
 if(q!==Math.max(1,initialQuantity))return 'conflict';
 if(sameEconomy(remote,local))return 'already-applied';
 if(initialQuantity!==0||q!==1)return 'conflict';
 return sameEconomy({...remote,inventory:remote.inventory.filter(i=>i.itemCode!=='forge-pickaxe')},local)?'apply':'conflict';
}
