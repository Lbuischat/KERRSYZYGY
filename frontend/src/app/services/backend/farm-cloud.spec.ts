import { checkedFarmPending,checkedFarmStatus,farmRecovery,FARM_CODES } from './farm-cloud';
import { hasOtherWorldPending } from './pending-world-operations';
import type { EconomySnapshot } from './backend-read.service';
const p={node:'egg1',expectedReadyAt:0,quantity:0};
const status=(at:number)=>checkedFarmStatus({now:100,cooldowns:Object.fromEntries(Object.keys(FARM_CODES).map(k=>[k,k==='egg1'?at:0]))});
const remote=(n:number):EconomySnapshot=>({accountId:'a',saveId:'s',wallet:{credits:0,shopXp:0},inventory:n?[{itemCode:'farm-egg',quantity:n}]:[],hotbar:[null,null,null],equipment:{melee:null,ranged:null,armor:null,accessory:null}});
const local=(n:number)=>({credits:0,shopXp:0,inventory:n?[{id:'farm-egg',quantity:n}]:[]});
describe('Farm cloud recovery',()=>{
 it('retries only an unchanged claim',()=>{expect(farmRecovery(p,status(0),remote(0),local(0))).toBe('retry');});
 it('applies one confirmed item and never applies twice',()=>{expect(farmRecovery(p,status(120100),remote(1),local(0))).toBe('apply');expect(farmRecovery(p,status(120100),remote(1),local(1))).toBe('already-applied');});
 it('rejects unrelated changes',()=>{expect(farmRecovery(p,status(120100),remote(2),local(0))).toBe('conflict');expect(farmRecovery(p,status(120100),remote(1),{...local(0),credits:5})).toBe('conflict');});
 it('rejects forged or malformed node state',()=>{expect(()=>checkedFarmPending({...p,node:'constructor'})).toThrow();expect(()=>checkedFarmStatus({now:1,cooldowns:{}})).toThrow();});
 it('blocks other pending operations but allows recovery of the same kind',()=>{const storage={getItem:(k:string)=>k==='kerr-farm-pending-v1'?'pending':null};expect(hasOtherWorldPending(storage,k=>k)).toBe(true);expect(hasOtherWorldPending(storage,k=>k,'kerr-farm-pending-v1')).toBe(false);});
});
