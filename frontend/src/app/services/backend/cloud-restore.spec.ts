import { buildCloudRestore,writeCloudRestore } from './cloud-restore';
import type { EconomySnapshot } from './backend-read.service';
import type { PlayerProfile } from '../game-state/player.service';
const owner='mongo-000000000000000000000001';
const snap={accountId:owner.slice(6),saveId:'000000000000000000000002',wallet:{credits:12,shopXp:5},inventory:[{itemCode:'berry',quantity:2}],hotbar:['berry','missing',null],equipment:{melee:null,ranged:null,armor:null,accessory:null},progression:{xp:4,level:2,upgrades:{maxHealth:0,maxStamina:0,damage:0,speed:0,xpGain:0}}} as EconomySnapshot;
const catalogue={items:[{code:'berry',name:'Crimson Jewel',description:'Fruit',inventory_category:'collectables',usable:true,buff:{type:'health',value:10}}]};
const profile={username:'Test',credits:1,shopXp:0,level:0,xp:0,characterName:'atlas'} as PlayerProfile;
function storage(failKey?:string){
 const data=new Map<string,string>([[`playerProfile:${owner}`,JSON.stringify(profile)]]);
 let failed=false;
 return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{if(k===failKey&&!failed){failed=true;throw Error('quota');}data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
}
describe('Cloud restore',()=>{
 it('preserves identity and restores only server-confirmed economy and owned items',()=>{
   const r=buildCloudRestore(snap,catalogue,profile);
   expect(r.profile).toEqual({...profile,credits:12,shopXp:5,level:2,xp:4});
   expect(r.items[0].quantity).toBe(2);expect(r.hotbar).toEqual(['berry',null,null]);
 });
 it('rejects missing catalog entries and invalid item quantities',()=>{
   expect(()=>buildCloudRestore(snap,{items:[]},profile)).toThrow();
   expect(()=>buildCloudRestore({...snap,inventory:[{itemCode:'berry',quantity:-1}]},catalogue,profile)).toThrow();
 });
 it('writes the backup before modifying account storage',()=>{
   const s=storage(),r=buildCloudRestore(snap,catalogue,profile),key=writeCloudRestore(s,owner,'backup-request-1234',r);
   expect(JSON.parse(s.getItem(key)!).values[`playerProfile:${owner}`]).toBe(JSON.stringify(profile));
   expect(JSON.parse(s.getItem(`inventory-items-v2:${owner}`)!)[0].quantity).toBe(2);
   expect(()=>writeCloudRestore(s,owner,'backup-request-1234',r)).toThrow();
 });
 it('restores original values on an interrupted local write',()=>{
   const s=storage(`inventory-items-v2:${owner}`);
   expect(()=>writeCloudRestore(s,owner,'backup-request-1234',buildCloudRestore(snap,catalogue,profile))).toThrow();
   expect(s.getItem(`playerProfile:${owner}`)).toBe(JSON.stringify(profile));
   expect(s.getItem(`inventory-items-v2:${owner}`)).toBe(null);
   expect(s.getItem(`kerr-cloud-restore-backup-v1:${owner}:backup-request-1234`)).not.toBe(null);
 });
});
