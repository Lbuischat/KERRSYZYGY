// Tipos compatíveis com o inventário do KERRSYZYGY.
export type ItemCategory = 'weapons' | 'armor' | 'potions' | 'items' | 'collectables';
export type BuffType = 'health' | 'maxHealth' | 'stamina' | 'maxStamina' | 'damage' | 'speed' | 'xpGain' | 'defense' | 'staminaEfficiency';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export interface ItemBuff { type: BuffType; value: number; duration?: number; }
export type ItemEffect =
  | { type: 'xp'; value: number }
  | { type: 'shopXp'; value: number }
  | { type: 'dualRestore'; health: number; stamina: number }
  | { type: 'upgrade'; stats: Partial<Record<'maxHealth'|'maxStamina'|'damage'|'speed'|'xpGain', number>> };
export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  icon?: string;
  quantity: number;
  usable: boolean;
  buff?: ItemBuff;
  effect?: ItemEffect;
  rarity?: ItemRarity;
  maxStack?: number;
}

// Equipment uses its own slots; quantity is never consumed by equipping.
export type GearSlot = 'melee' | 'ranged' | 'armor' | 'accessory';
export const GEAR_SLOTS: readonly GearSlot[] = ['melee','ranged','armor','accessory'];
export const GEAR_LABELS: Record<GearSlot,string> = {melee:'Corpo a corpo',ranged:'Disparo',armor:'Armadura',accessory:'Acessório'};
export interface GearDefinition { slot: GearSlot; bonus: number; name: string; rarity: ItemRarity; icon: string; color?: string; speed?: number; lifetime?: number; size?: number; }
const gearArt=(path:string)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">'+path+'</svg>');
const blade=(c:string)=>gearArt(`<path d="M6 22L23 5L29 3L27 10L10 26Z" fill="${c}" stroke="#383043"/><path d="M10 22L26 6" stroke="#eee4ff" stroke-width="2"/><path d="M5 18L15 28" stroke="#bf91dc" stroke-width="4"/><path d="M10 23L3 30" stroke="#997653" stroke-width="4"/>`);
const wand=(c:string)=>gearArt(`<path d="M7 29L21 15" stroke="#584263" stroke-width="6"/><path d="M7 28L21 14" stroke="#c3a177" stroke-width="2"/><path d="M22 2L29 12L22 21L15 12Z" fill="${c}" stroke="#3c2b55"/><path d="M22 2L22 13L15 12Z" fill="#e0cbff"/>`);
const armor=(c:string)=>gearArt(`<path d="M8 3H12L16 7L20 3H24L30 10L26 16L24 14V29H8V14L6 16L2 10Z" fill="${c}" stroke="#3b3044" stroke-width="2"/><path d="M16 9V26M8 20H24" stroke="#d1ac78" stroke-width="2"/>`);
const ring=gearArt('<path d="M9 8H23L29 17L23 28H9L3 17Z M11 13L8 17L12 23H20L24 17L21 13Z" fill="#d2af66" fill-rule="evenodd" stroke="#59415b"/><path d="M16 2L23 9L16 15L9 9Z" fill="#bba0ef" stroke="#65518b"/>');
export const GEAR: Readonly<Record<string,GearDefinition>> = {
 'forge-sword':{slot:'melee',bonus:5,name:'Espada de Aster',rarity:'common',icon:blade('#b8bed1')},
 'forge-catalyst':{slot:'ranged',bonus:5,name:'Catalisador de Centelha',rarity:'common',icon:wand('#9573c9'),color:'#c4a2ff',speed:700,lifetime:.3,size:9},
 'forge-comet-blade':{slot:'melee',bonus:9,name:'Lâmina do Cometa',rarity:'uncommon',icon:blade('#8cc8d5')},
 'forge-orion-blade':{slot:'melee',bonus:14,name:'Espada de Órion',rarity:'rare',icon:blade('#d8acff')},
 'forge-astral-bow':{slot:'ranged',bonus:8,name:'Arco Astral',rarity:'uncommon',icon:gearArt('<path d="M5 3Q35 16 5 29L17 16Z" fill="#a3d4df" stroke="#4a425e" stroke-width="2"/><path d="M2 16H29L24 12M29 16L24 20" fill="none" stroke="#dfbd7f" stroke-width="2"/>'),color:'#91e2dd',speed:900,lifetime:.38,size:7},
 'forge-quasar-staff':{slot:'ranged',bonus:13,name:'Cajado de Quasar',rarity:'rare',icon:wand('#e8ae66'),color:'#ffc36d',speed:520,lifetime:.55,size:14},
 'forge-apprentice-armor':{slot:'armor',bonus:3,name:'Traje do Aprendiz',rarity:'common',icon:armor('#856e93')},
 'forge-astral-armor':{slot:'armor',bonus:7,name:'Armadura Astral',rarity:'rare',icon:armor('#8596bc')},
 'forge-first-light':{slot:'accessory',bonus:2,name:'Anel da Primeira Luz',rarity:'uncommon',icon:ring},
};
export function gearFor(id:string): GearDefinition | undefined {return Object.prototype.hasOwnProperty.call(GEAR,id)?GEAR[id]:undefined;}
export function makeGearItem(id:string): InventoryItem {
 const g=gearFor(id); if(!g)throw new Error('Equipamento desconhecido');
 const description=g.slot==='melee'?`+${g.bonus} de dano corpo a corpo.`:g.slot==='ranged'?`+${g.bonus} de dano nos disparos.`:`Reduz o dano recebido em ${g.bonus}.`;
 return {id,name:g.name,description,category:g.slot==='armor'?'armor':g.slot==='accessory'?'items':'weapons',icon:g.icon,quantity:1,usable:false,rarity:g.rarity,maxStack:1};
}
export function normalizeGear(item:InventoryItem):InventoryItem {return gearFor(item.id)?{...makeGearItem(item.id),quantity:item.quantity}:item;}
export function canQuickbar(item:InventoryItem|undefined):boolean {return !!item && item.quantity>0 && (!!gearFor(item.id) || (item.usable && (!!item.buff || !!item.effect)));}
