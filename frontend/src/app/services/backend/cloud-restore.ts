import type { EconomySnapshot } from './backend-read.service';
import { withProgress } from './cloud-progression';
import { canQuickbar, gearFor, normalizeGear, type InventoryItem, type ItemCategory, type ItemRarity, type ItemBuff, type ItemEffect } from '../../features/game/hud/inventory/inventory-item.model';
import { refreshKnownItemEffects } from '../../features/game/shop/shop-inventory.adapter';
import type { PlayerProfile } from '../game-state/player.service';

const categories: readonly string[]=['weapons','armor','potions','items','collectables'];
const rarities: readonly string[]=['common','uncommon','rare','epic','legendary'];
const buffTypes: readonly string[]=['health','maxHealth','stamina','maxStamina','damage','speed','xpGain','defense','staminaEfficiency'];
const statLimits: Record<string,number>={maxHealth:250,maxStamina:180,damage:.7,speed:.3,xpGain:.5};
const amount=(v:unknown,max=2147483647):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
const positive=(v:unknown,max=2147483647):v is number=>amount(v,max)&&v>0;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

function buff(raw:unknown):ItemBuff|undefined {
  if(raw===null||raw===undefined)return;
  if(!obj(raw)||typeof raw['type']!=='string'||!buffTypes.includes(raw['type'])||!positive(raw['value'],100000)||
     (raw['duration']!==undefined&&!positive(raw['duration'],86400)))throw new Error('Invalid catalogue buff.');
  return {type:raw['type'] as ItemBuff['type'],value:raw['value'],...(raw['duration']===undefined?{}:{duration:raw['duration'] as number})};
}
function effect(raw:unknown):ItemEffect|undefined {
  if(raw===null||raw===undefined)return;
  if(!obj(raw))throw new Error('Invalid catalogue effect.');
  const t=raw['type'];
  if((t==='xp'||t==='shopXp')&&positive(raw['value'],100000)&&Number.isSafeInteger(raw['value']))return {type:t,value:raw['value']};
  if(t==='dualRestore'&&amount(raw['health'],100000)&&amount(raw['stamina'],100000))return {type:t,health:raw['health'],stamina:raw['stamina']};
  if(t==='upgrade'&&obj(raw['stats'])&&Object.keys(raw['stats']).length>0&&Object.entries(raw['stats']).every(([k,n])=>Object.hasOwn(statLimits,k)&&positive(n,statLimits[k])))return {type:t,stats:{...raw['stats']} as Extract<ItemEffect,{type:'upgrade'}>['stats']};
  throw new Error('Invalid catalogue effect.');
}
function itemFromCatalogue(row:unknown,quantity:number):InventoryItem {
  if(!obj(row)||typeof row['code']!=='string'||!/^[-a-z0-9]{1,100}$/.test(row['code'])||typeof row['name']!=='string'||typeof row['description']!=='string'||
     !categories.includes(String(row['inventory_category']))||typeof row['usable']!=='boolean'||
     (row['rarity']!==undefined&&!rarities.includes(String(row['rarity'])))||
     (row['max_stack']!==undefined&&(!positive(row['max_stack'])||!Number.isSafeInteger(row['max_stack']))))throw new Error('Invalid catalogue item.');
  const icon=typeof row['icon']==='string'&&(/^(\/assets\/[a-zA-Z0-9_./-]+|data:image\/(png;base64,|svg\+xml,).+)$/s.test(row['icon']))?row['icon']:undefined;
  return normalizeGear(refreshKnownItemEffects({id:row['code'],name:row['name'],description:row['description'],category:row['inventory_category'] as ItemCategory,
    usable:row['usable'],quantity,icon,rarity:row['rarity'] as ItemRarity|undefined,maxStack:row['max_stack'] as number|undefined,buff:buff(row['buff']),effect:effect(row['effect'])}));
}

export function buildCloudRestore(snapshot:EconomySnapshot,rawCatalogue:unknown,profile:PlayerProfile) {
  const remote=withProgress(snapshot);
  if(!obj(rawCatalogue)||!Array.isArray(rawCatalogue['items']))throw new Error('Cloud catalogue unavailable.');
  const catalogue=new Map<string,unknown>();
  for(const row of rawCatalogue['items']) {
    if(!obj(row)||typeof row['code']!=='string'||catalogue.has(row['code']))throw new Error('Duplicate or invalid catalogue entry.');
    catalogue.set(row['code'],row);
  }
  const items=remote.inventory.map(r=>{
    if(!Number.isSafeInteger(r.quantity)||!positive(r.quantity))throw new Error('Invalid inventory quantity.');
    return itemFromCatalogue(catalogue.get(r.itemCode),r.quantity);
  });
  for(const [slot,code] of Object.entries(remote.equipment))if(code!==null&&(!items.some(i=>i.id===code)||gearFor(code)?.slot!==slot))throw new Error('Invalid equipment.');
  // A consumed item may leave an old hotbar reference on the server. Remove it locally.
  const hotbar=remote.hotbar.map(code=>code&&canQuickbar(items.find(i=>i.id===code))?code:null);
  if(![remote.wallet.credits,remote.wallet.shopXp].every(n=>amount(n)&&Number.isSafeInteger(n)))throw new Error('Invalid wallet.');
  return {profile:{...profile,...remote.wallet,xp:remote.progression.xp,level:remote.progression.level},items,equipment:remote.equipment,hotbar,upgrades:remote.progression.upgrades};
}

// localStorage has no multi-key transaction. Keep an immutable local backup before
// writing and roll back if any write fails. The server is never modified here.
export function writeCloudRestore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,owner:string,id:string,restore:ReturnType<typeof buildCloudRestore>) {
  if(!/^mongo-[a-fA-F0-9]{24}$/.test(owner)||!/^[a-zA-Z0-9_-]{16,80}$/.test(id))throw new Error('Invalid restore account.');
  const values:Record<string,unknown>={'playerProfile':restore.profile,'inventory-items-v2':restore.items,'equipment-slots-v1':restore.equipment,'quickbar-slots-v1':restore.hotbar,'kerr-permanent-upgrades-v1':restore.upgrades};
  const keys=Object.keys(values).map(k=>`${k}:${owner}`);
  const before=Object.fromEntries(keys.map(key=>[key,storage.getItem(key)]));
  const backup=`kerr-cloud-restore-backup-v1:${owner}:${id}`;
  if(storage.getItem(backup)!==null)throw new Error('Backup already exists.');
  storage.setItem(backup,JSON.stringify({version:1,owner,values:before}));
  try {
    for(const [key,value] of Object.entries(values))storage.setItem(`${key}:${owner}`,JSON.stringify(value));
  }catch(error){
    let rolledBack=true;
    for(const [key,value] of Object.entries(before))try{if(value===null)storage.removeItem(key);else storage.setItem(key,value);}catch{rolledBack=false;}
    throw new Error(rolledBack?'Local restore failed; original data restored.':'Local restore interrupted; original data retained in backup.');
  }
  return backup;
}
