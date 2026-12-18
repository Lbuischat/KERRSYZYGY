import type { InventoryItem } from '../hud/inventory/inventory-item.model';
import { FARM_LAYOUT, farmPoint } from './village-npcs';

const ASSETS = '/assets/village/';
const ATLAS = ASSETS + 'farm-atlas.png';
const ICONS: Record<string,string> = {"egg": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAp0lEQVR42mNgGAWjYKQDRlI1fH205z8+eW45F5LMZBr0IeBq7vWfgYGBYcPqIpIMDgjtY2BgYGDYfXIb49AMAXSfs7CLYlX35+drikJi8IYAemonNwQI5Y4BDwEWXHFPbQAzFz0tDL4QwAWIjWtSwYCHwKgDWAiVYKTWAbjMGbp1AQyQWxvCwKCtC1hI9RGhkCAU50O3RUQuGLotInJDhJCPB10IjAIApGA8PRCvg2wAAAAASUVORK5CYII=", "milk": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAArklEQVR42mNgGAUjHTASq3BO88b/pBicUutPlNlMAx0Cow5gIaTA1dzrPzkGw/TtPrmNcVCHACMhH7SvXsLAwMDAoMv+GKu6yz9l8VpQGRrDgC8kBm8InHn0DiXuyQ0BGDCRE2IcGrmA3FRPbq4Y/OUAqXE9WhQPn7oAVoLBSkJyAcycoVsXwACpIYHu80FbF7CQ6iNCIUEozodOGqBW3TB0W0TkhgghHw+6EBgFAHHqOgAHnFEOAAAAAElFTkSuQmCC", "apple": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAsklEQVR42mNgGOmAkVyNxdNj/mMT781cQpKZTAMdAqMOYCFVw+7yU/8ZGBgYdjBMGiEh4Gru9Z+BgYGhzKGBpBDqOgBRv/vkNsZBHQKMxPrcrogdq7pDfT/xWkAoJAZvGiA2zgkBmDm7T24bIrkAFvfUBjBz0dPC0CkJCaX20cpo+NUFsBKM0vIAZs7QrQvILRnRfT706gJy0wShOB86aYBadcPQbRGRGyKEfDzoQmAUAAAjnUHKmh9KagAAAABJRU5ErkJggg==", "carrot": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAt0lEQVR42mNgGOmAkVyNxdNj/mMT781cQpKZTAMdAqMOYCFVw4vpIf8ZGBgYukdMCLiae/1nYGBgWJzARVIIxS74xsDAwMCw++Q2xkEdAoyEfEJtIJG5hnFo5wJq+XzwhgAs1VMbwMxFzxWjRfGoAwZvOQAry4mtAwiZM/TqAvTygNSQQPc5rlpx6NQFxKYJQnE+dNIAoboBV0gQG/dDJwSIzR3EtgEHXQhQDF5MD/lPSftxwEMAAOI8QO7g8WItAAAAAElFTkSuQmCC", "bread": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAApUlEQVR42mNgGAWjYKQDRlI1bG/w/I9P3rNhO0lmMg36EHA19/rPwMDAUITf4xigDxoQu09uYxyaIYDuc6fMDqzq9k2voCgkBjwEWHBJkBrnhMzZfXKQpgEWXHHPwPCfqhbBzEVPC4M3DZCa2skFAx4Cow5gIVSCUVoe9BGoHAd/XUBuyYju86FXF5CbJvpIaxANoRYRuWDotojIDRFCPh50ITAKADO6OkpGcBWyAAAAAElFTkSuQmCC", "cheese": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAApElEQVR42mNgGAWjYKQDRlI1PDuZ/R+fvJT5VJLMZBr0IeBq7vWfgYGBYeEkRZIMjs+7z8DAwMCw++Q2xqEZAug+F1ZIw6ru7YNZFIXEgIcACy4JUuOckDlS5oM0DbDgintqA5i56Glh8KYBUlM7uWDAQ2DUASyESjBKywOYOUO3LiC3ZET3+dCrC8hNE4TifOi2iMgFQ7dFRG6IEPLxoAuBUQAAHpc4sqkZnIwAAAAASUVORK5CYII=", "honey": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAqklEQVR42mNgGAUjHTASq3BO88b/pBicUutPlNlMAx0Cow5gIaTA1dzrPzkGw/TtPrmNcWiGAMwHLXFsDAwMDAwGIQpY1V1YU49VXBeqj4EBf0gM3hBogfuAMgAzZ/fJoZIGyE315OaKwV8OEErto0Xx8K0Lahb9okp5ADNn0IYAI7G1IKkhge7zoVcXkJsmCMX50EkD1KobBn2LiJFUDYRChJCPB10IjAIABTQ3qTi7M1EAAAAASUVORK5CYII=", "pie": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAApElEQVR42mNgGAWjYKQDRlI1XFxS/h+fvH5MJ0lmMg36EHA19/rPwMDA0JOrS5LBJZMvMzAwMDDsPrmNcWiGALrPNVyjsKq7sXsZRSEx4CHAgkuC1DgnZI7+yW0MQyMEYHFPbQAzFz0tDN40QGpqJxcMeAiMOoCFUAlGaXkAM2fo1gXklozoPh96dQG5aYJQnA/dFhG5YOi2iMgNEUI+HnQhMAoA6tI54en4USwAAAAASUVORK5CYII=", "flower": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAv0lEQVR42mNgGOmAkVyNxdNj/mMT781cQpKZTAMdAqMOINkBFxc+/X9x4dP/wyYEWAgpcDX3+s/AwMDQkzWb6BBiYGBgKJmWysDAwMCw++Q2xkEdAozE+lzD4w1WdTd2iOC1gFBIDN4QQE/p5IYADOjHSzMOjVwAi3tqA5i56Glh8JcDpMb1aGU0fOoCWAlGbB1AyJyhWxfAAKkhge7zQVsXsJDqI0IhQSjOh04aoFbdMHRbROSGCCEfD7oQGAUA4Z1FhjgybCgAAAAASUVORK5CYII=", "herb": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAwElEQVR42mNgGOmAkVyNxdNj/mMT781cQpKZTAMdAqMOYCFVQ9Ou2v8MDAwMH+/eHx4hQDDFupp7/WdgYGCwbTZGEccVAvzKigwMDAwMh2vPMjAwMDDsPrmNcWiGALrPy/VDsKrrvLgGrwWEQmLw5gL0OCcXwMzZ7bZtiJQDsLinNoCZi54Whk5JSCi1j1ZGw682hJVglJYHMHOGbl1AbsmI7vOhVxeQmyYIxfnQbRGRC4Zui4jcECHk40EXAqMAACJDQibbzJE7AAAAAElFTkSuQmCC", "crystal": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAA1klEQVR42mNgGAUUgudP/v9//uT/f3L1Mw20B1jI1bhy24//2PjhXhyMwzsE0H2OS57YkBj8IeBq7vWfgYGBIaV+HUkGw/TtPrmNcWiGALk+hwG4vsYgvCEx4CHASG5qhwE7PXYGBgYGhkOXfuJVhytXDL40AIt7agNc5cPQrQtIBXMagwZnOTDqABZCcUZuSUgo7gd/SYheHuAKCVwlIbrPB21dwEJqXBJKE4TifOiEACzO0NMCqblj0LeIGEnVgB4ii9ZuZWBgYGCIC/YmyseDLgRGAQA1Rlgb1i1cTwAAAABJRU5ErkJggg==", "wheat": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAtklEQVR42mNgGOmAkVyNxdNj/mMT781cQpKZTAMdAqMOYCFVw6NDlf8ZGBgYJl59PEJCwNXc6z8DAwPD3G59kkIoufQiAwMDA8Puk9sYB3UIMBLrc3H1CKzqXt5cgdcCQiExeNMAsXFOCMDMkbPbNkRyASzuqQ1g5qKnhaFTEhJK7aOV0fCrC2AlGKXlAcycoVsXkFsyovt86NUF5KYJQnE+dNIAteqGodsiIjdECPl40IXAKAAAYUFCBGwbNHMAAAAASUVORK5CYII="};
export const FARM_SOLIDS = [
  {x:64,y:1408,w:292,h:188}, // celeiro
  {x:752,y:1400,w:360,h:192}, // mercado
  {x:60,y:1640,w:360,h:240}, // pasto
  {x:60,y:1952,w:360,h:220}, // chiqueiro
  {x:760,y:1728,w:432,h:220}, // galinheiro
  {x:796,y:2056,w:376,h:296}, // lago, margem sólida simplificada
].map(r => ({ ...farmPoint(r.x, r.y), w: r.w * FARM_LAYOUT.scale, h: r.h * FARM_LAYOUT.scale }));
interface Product { key:string; name:string; price:number; hp:number; stamina:number; }
export const FARM_PRODUCTS: readonly Product[] = [
  {key:'egg',name:'Ovo de Sirius',price:25,hp:5,stamina:0},
  {key:'milk',name:'Leite de TON 618',price:40,hp:10,stamina:0},
  {key:'apple',name:'Maçã astral',price:35,hp:0,stamina:10},
  {key:'carrot',name:'Cenoura solar',price:20,hp:0,stamina:5},
  {key:'bread',name:'Pão da Aurora',price:60,hp:20,stamina:0},
  {key:'cheese',name:'Queijo lunar',price:80,hp:0,stamina:25},
  {key:'honey',name:'Mel estelar',price:100,hp:30,stamina:0},
  {key:'pie',name:'Torta da Aurora',price:180,hp:40,stamina:25},
];
export function foodItem(p:Product):InventoryItem {
  return {id:'farm-'+p.key,name:p.name,description:effectText(p),category:'items',quantity:0,usable:true,rarity:'common',icon:ICONS[p.key],
    ...(p.hp&&p.stamina?{effect:{type:'dualRestore' as const,health:p.hp,stamina:p.stamina}}:{buff:{type:p.hp?'health' as const:'stamina' as const,value:p.hp||p.stamina}})};
}
function effectText(p:Product):string {return [p.hp?`+${p.hp} HP`:'',p.stamina?`+${p.stamina} stamina`:''].filter(Boolean).join(' · ');}
function material(key:string,name:string):InventoryItem {return {id:'farm-'+key,name,description:'Recurso coletado em Aster. Material para receitas e fabricação futuras.',category:'collectables',quantity:0,usable:false,rarity:'common',icon:ICONS[key]};}
interface Gather { id:string; x:number; y:number; item:InventoryItem; }
const food=(key:string)=>foodItem(FARM_PRODUCTS.find(p=>p.key===key)!);
const GATHERS:readonly Gather[]=( [
  {id:'moonflower',x:250,y:330,item:material('flower','Flor lunar')},
  {id:'herb',x:730,y:320,item:material('herb','Erva medicinal')},
  {id:'crystal',x:720,y:1040,item:material('crystal','Cristal de Aster')},
  {id:'flower2',x:90,y:1250,item:material('flower','Flor lunar')},
  {id:'egg1',x:728,y:1808,item:food('egg')},
  {id:'egg2',x:1000,y:1976,item:food('egg')},
  {id:'milk',x:452,y:1750,item:food('milk')},
  {id:'apple',x:710,y:2380,item:food('apple')},
  {id:'carrot',x:180,y:2260,item:food('carrot')},
  {id:'wheat',x:340,y:2440,item:material('wheat','Trigo estelar')},
  {id:'sunflower',x:455,y:2320,item:material('flower','Flor lunar')},
] satisfies Gather[]).map(g => g.y >= 1280 ? { ...g, ...farmPoint(g.x, g.y) } : g);
const COOLDOWN=120_000;
const MARKET=farmPoint(932,1628);
const MARKET_RADIUS=48;
const FARM_SIGNS = [
  {label:'Celeiro',x:208,y:1397}, {label:'Mercado da Aurora',x:932,y:1378},
  {label:'Pasto',x:240,y:1624}, {label:'Galinheiro',x:976,y:1712},
  {label:'Lago de Kepler',x:980,y:2040}, {label:'Horta',x:240,y:2235},
] as const;
const ANIMALS=[
 ['TON 618','Vaca · buraco negro',140,1710,270,1810],['Betelgeuse','Vaca · estrela vermelha',210,1668,365,1760],
 ['Quasar','Porco · quasar',120,1990,250,2120],['Kuiper','Porco · cinturão',250,1990,375,2120],
 ['Sirius','Galinha · estrela azul',800,1765,940,1885],['Vega','Galinha · estrela branca',910,1770,1070,1890],['Antares','Galo · estrela vermelha',1030,1810,1150,1900],
 ['Rigel','Ovelha · estrela azul',110,1785,365,1840],['Halley','Cachorro · cometa',700,1550,730,1700],['Andromeda','Gato · galáxia',1140,1510,1220,1670],
 ['Kepler','Pato · planeta',880,2130,1040,2240],['Ceres','Pato · asteroide',960,2160,1090,2290],
] as const;
interface Wallet {isGuest:()=>boolean;collectCloud:(node:string,item:InventoryItem)=>Promise<{readyAt:number;granted:boolean}>;pending:(id:string)=>boolean;buy:(item:InventoryItem,price:number)=>Promise<void>;key:()=>string;balance:()=>number;spend:(n:number)=>boolean;refund:(n:number)=>void;grant:(i:InventoryItem)=>void;pickup:()=>void;low:()=>boolean;}
interface Animal {node:HTMLDivElement;label:HTMLSpanElement; x:number;y:number;tx:number;ty:number;wait:number;index:number;}
interface Resource { data:Gather;node:HTMLImageElement; }
interface PickupFloat { node:HTMLDivElement; age:number; reducedMotion:boolean; }
function style(node:HTMLElement,s:Partial<CSSStyleDeclaration>):void {Object.assign(node.style,s);}
// Evita escrever novamente valores visuais que não mudaram desde a última atualização.
function setStyle(node:HTMLElement,key:'left'|'top'|'display'|'width'|'height'|'backgroundSize'|'backgroundPosition'|'bottom',value:string):void {
  if(node.style[key]!==value)node.style[key]=value;
}
function place(node:HTMLElement,x:number,y:number):void {setStyle(node,'left',`${x}px`);setStyle(node,'top',`${y}px`);}
export class FarmRuntime {
  private layer:HTMLElement|null=null;
  private world:HTMLElement|null=null;
  private root:HTMLDivElement|null=null;
  private panel:HTMLDivElement|null=null;
  private hint:HTMLDivElement|null=null;
  private notice:HTMLDivElement|null=null;
  private noticeTime=0;
  private pickupFloats:PickupFloat[]=[];
  private animals:Animal[]=[];
  private resources:Resource[]=[];
  private ambient:HTMLDivElement[]=[];
  private elapsed=0;
  private phase=0;
  private harvested:Record<string,number>={};
  private collectionBusy=false;
  private nextCloudAttempt=0;
  private key='';
  private openKey='';
  private balanceLabel:HTMLElement|null=null;
  private buttons:HTMLButtonElement[]=[];
  private busy=false;
  private pendingProduct: string | null = null;
  private near=false;
  marketDistance(x:number,y:number):number { return Math.hypot(x-MARKET.x,y-MARKET.y); }
  prefersMarket(x:number,y:number,npcDistance:number):boolean {
    const distance=this.marketDistance(x,y);
    return distance<=MARKET_RADIUS && distance<npcDistance;
  }
  // Mantém os textos do DOM sincronizados com o idioma, sem modificar o inventário.
  private readonly localized = new Map<HTMLElement, () => void>();
  private lastLanguage = '';
  constructor(private readonly wallet:Wallet,
    private readonly tr:(text:string)=>string = text=>text,
    private readonly currentLanguage:()=>string = ()=> 'pt'){}
  private bindText(node:HTMLElement, text:()=>string):void {
    const refresh=()=>{node.textContent=text();};
    this.localized.set(node,refresh);refresh();
  }
  private bindAttribute(node:HTMLElement, attribute:string, text:()=>string):void {
    const previous=this.localized.get(node);
    const refresh=()=>{previous?.();node.setAttribute(attribute,text());};
    this.localized.set(node,refresh);refresh();
  }
  private refreshLanguage():void {
    const language=this.currentLanguage();if(language===this.lastLanguage)return;
    this.lastLanguage=language;
    for(const [node,refresh] of this.localized){
      if(node.isConnected)refresh();else this.localized.delete(node);
    }
  }
  get active():boolean{return this.panel!==null;}
  private syncAccount():void {
    const k=this.wallet.key();if(k===this.key)return;
    this.close();this.clearPickupFloats();this.key=k;this.harvested={};
    try {const value=JSON.parse(localStorage.getItem(k)||'{}');if(value&&typeof value==='object')for(const g of GATHERS){const t=value[g.id];if(typeof t==='number'&&Number.isFinite(t))this.harvested[g.id]=t;}} catch {}
  }
  mount(world:HTMLElement,layer:HTMLElement):void {
    if(this.layer===layer&&this.root?.isConnected)return;
    this.destroy();this.world=world;this.layer=layer;this.syncAccount();
    const doc=world.ownerDocument;const root=doc.createElement('div');this.root=root;style(root,{position:'absolute',inset:'0',pointerEvents:'none'});
    const ground=doc.createElement('img');ground.src=ASSETS+'farm-ground.png';this.bindAttribute(ground,'alt',()=>this.tr('Fazenda Astral'));style(ground,{position:'absolute',left:`${FARM_LAYOUT.x}px`,top:`${FARM_LAYOUT.y}px`,width:`${FARM_LAYOUT.size}px`,height:`${FARM_LAYOUT.size}px`,imageRendering:'pixelated'});root.append(ground);
    for(const {label,x,y} of FARM_SIGNS){const n=doc.createElement('span');this.bindText(n,()=>this.tr(label));style(n,{position:'absolute',transform:'translate(-50%,-50%)',padding:'4px 8px',background:'#393346',border:'1px solid #887796',color:'#f3ddb0',font:'bold 12px monospace',whiteSpace:'nowrap'});const p=farmPoint(x,y);place(n,p.x,p.y);root.append(n);}
    // A placa no chão identifica o ponto de compra, separado da Solara.
    const marketSign=doc.createElement('span');this.bindText(marketSign,()=>`✦ ${this.tr('Comprar')}`);style(marketSign,{position:'absolute',transform:'translate(-50%,-50%)',padding:'3px 6px',border:'1px solid #d3ac67',borderRadius:'4px',background:'#393346',color:'#f3ddb0',font:'bold 10px monospace',whiteSpace:'nowrap',zIndex:'2'});place(marketSign,MARKET.x,MARKET.y-8);root.append(marketSign);
    for(const [index,a] of ANIMALS.entries()){
      const node=doc.createElement('div');style(node,{position:'absolute',width:'32px',height:'32px',backgroundImage:`url(${ATLAS})`,backgroundSize:'256px 320px',imageRendering:'pixelated',zIndex:'3',display:'none'});
      const label=doc.createElement('span');label.textContent=a[0];this.bindAttribute(label,'title',()=>this.tr(a[1]));style(label,{position:'absolute',left:'50%',bottom:'33px',transform:'translateX(-50%)',whiteSpace:'nowrap',font:'bold 10px monospace',color:'#f4e6c9',background:'#2c273b',padding:'2px 4px',border:'1px solid #776589',display:'none'});node.append(label);root.append(node);
      const start=farmPoint(a[2],a[3]),target=farmPoint(a[4],a[5]);
      this.animals.push({node,label,x:start.x,y:start.y,tx:target.x,ty:target.y,wait:index*.23,index});
    }
    for(const data of GATHERS){const node=doc.createElement('img');node.src=data.item.icon!;this.bindAttribute(node,'alt',()=>this.tr(data.item.name));style(node,{position:'absolute',width:'24px',height:'24px',imageRendering:'pixelated',transform:'translate(-50%,-50%)',zIndex:'2'});place(node,data.x,data.y);root.append(node);this.resources.push({data,node});}
    // Dois peixes, duas borboletas. Um único relógio; nada de loops independentes.
    for(let i=0;i<4;i++){const n=doc.createElement('div');style(n,{position:'absolute',width:i<2?'12px':'8px',height:'6px',background:i<2?'#9bc8c4':'#d2a4e8',clipPath:i<2?'polygon(0 50%,30% 0,75% 0,100% 50%,75% 100%,30% 100%)':'polygon(0 0,50% 40%,100% 0,100% 100%,50% 60%,0 100%)',display:'none'});root.append(n);this.ambient.push(n);}
    const hint=doc.createElement('div');hint.className='ks-context-hint';style(hint,{position:'absolute',transform:'translate(-50%,-100%)',padding:'5px 9px',background:'#242036',border:'1px solid #aa9bd6',color:'#f4e6ff',font:'bold 12px sans-serif',whiteSpace:'nowrap',zIndex:'12',display:'none'});root.append(hint);this.hint=hint;
    const notice=doc.createElement('div');notice.setAttribute('role','status');style(notice,{position:'absolute',top:'23%',left:'50%',transform:'translateX(-50%)',background:'#242036',border:'1px solid #aa9bd6',borderRadius:'7px',color:'#f4e6ff',padding:'9px 15px',font:'bold 13px sans-serif',zIndex:'90',pointerEvents:'none',display:'none'});world.append(notice);this.notice=notice;
    layer.append(root);
  }
  private available(g:Gather,now=Date.now()):boolean{return now >= (this.harvested[g.id]||0);}
  private nearest(x:number,y:number):Gather|undefined {let best=70;let result:Gather|undefined;for(const g of GATHERS){const d=Math.hypot(x-g.x,y-g.y);if(d<=best&&this.available(g)){best=d;result=g;}}return result;}
  collect(x:number,y:number):boolean {
    if(!this.root||this.active)return false;this.syncAccount();const g=this.nearest(x,y);if(!g)return false;
    if(!this.wallet.isGuest()){
      if(this.collectionBusy||Date.now()<this.nextCloudAttempt)return true;
      this.collectionBusy=true;const key=this.key;
      void this.wallet.collectCloud(g.id,g.item).then(result=>{
        if(this.wallet.key()!==key||this.key!==key||!this.root)return;
        this.harvested[g.id]=result.readyAt;
        try{localStorage.setItem(key,JSON.stringify(this.harvested));}catch{/* server remains authoritative */}
        if(result.granted){this.wallet.pickup();this.showPickup(g.item,x,y);}
        const resource=this.resources.find(r=>r.data===g);if(resource)resource.node.style.display='none';
      }).catch(e=>{if(this.wallet.key()===key&&this.key===key)this.say(e instanceof Error?e.message:'Coleta indisponível.');this.nextCloudAttempt=Date.now()+5000;}).finally(()=>{this.collectionBusy=false;});
      return true;
    }
    const before=this.harvested[g.id];this.harvested[g.id]=Date.now()+COOLDOWN;
    try {localStorage.setItem(this.key,JSON.stringify(this.harvested));}catch {if(before===undefined)delete this.harvested[g.id];else this.harvested[g.id]=before;this.say('Não foi possível registrar a coleta.');return true;}
    this.wallet.grant(g.item);this.wallet.pickup();this.showPickup(g.item,x,y);this.resources.find(r=>r.data===g)!.node.style.display='none';return true;
  }
  // Feedback visual em coordenadas do mundo, acompanhando o jogador.
  // Reutiliza o loop existente e os ícones do inventário.
  private showPickup(item:InventoryItem,x:number,y:number):void {
    const camera=this.layer?.parentElement;
    if(!camera)return;
    const doc=camera.ownerDocument;
    while(this.pickupFloats.length>=3)this.pickupFloats.shift()?.node.remove();
    const node=doc.createElement('div');
    node.className='aster-pickup-float';
    node.setAttribute('role','status');
    style(node,{position:'absolute',zIndex:'40',pointerEvents:'none',display:'flex',alignItems:'center',gap:'5px',whiteSpace:'nowrap',font:'bold 14px monospace',color:'#e9ffd6',textShadow:'-1px -1px 0 #182519,1px -1px 0 #182519,-1px 1px 0 #182519,1px 1px 0 #182519,0 2px 0 #182519'});
    if(item.icon){
      const icon=doc.createElement('img');icon.src=item.icon;icon.alt='';
      style(icon,{width:'23px',height:'23px',objectFit:'contain',imageRendering:'pixelated',flexShrink:'0'});
      node.append(icon);
    }
    const label=doc.createElement('span');label.textContent=`+1 ${this.tr(item.name)}`;node.append(label);
    const reducedMotion=doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const effect:PickupFloat={node,age:0,reducedMotion};
    this.pickupFloats.push(effect);camera.append(node);
    this.updatePickupFloats(0,x,y,true);
  }
  private updatePickupFloats(dt:number,x:number,y:number,enabled:boolean):void {
    if(!enabled){this.clearPickupFloats();return;}
    if(!this.pickupFloats.length)return;
    const duration=1.65;
    for(const effect of this.pickupFloats)effect.age+=dt;
    this.pickupFloats=this.pickupFloats.filter(effect=>{
      if(effect.age<duration)return true;
      effect.node.remove();return false;
    });
    this.pickupFloats.forEach((effect,index)=>{
      const t=Math.min(1,effect.age/duration);
      const lift=effect.reducedMotion?0:(this.wallet.low()?22:46)*(1-Math.pow(1-t,2));
      const pop=effect.reducedMotion?1:1+0.1*Math.sin(Math.PI*Math.min(1,effect.age/.23));
      const offset=(this.pickupFloats.length-1-index)*25;
      // Alinha para a esquerda quando o jogador está junto da borda direita do mapa.
      const leftSide=x>2300;
      place(effect.node,x+(leftSide?-26:26),y-32-offset-lift);
      effect.node.style.transform=`translate(${leftSide?'-100%':'0'},-50%) scale(${pop})`;
      effect.node.style.transformOrigin=leftSide?'right center':'left center';
      effect.node.style.opacity=String(Math.max(0,Math.min(1,(duration-effect.age)/.42)));
    });
  }
  private clearPickupFloats():void {
    for(const effect of this.pickupFloats)effect.node.remove();
    this.pickupFloats=[];
  }
  private say(text:string):void {if(this.notice){this.notice.textContent=this.tr(text);this.notice.style.display='block';this.noticeTime=2.6;}}
  update(dt:number,x:number,y:number,enabled:boolean,npcDistance=Infinity):void {
    if(!this.root)return;this.refreshLanguage();this.syncAccount();this.near=enabled&&this.marketDistance(x,y)<=MARKET_RADIUS;
    if(this.active&&(!this.near||this.openKey!==this.key))this.close();
    this.updatePickupFloats(dt,x,y,enabled&&!this.active);
    if(this.noticeTime>0){this.noticeTime-=dt;if(this.noticeTime<=0&&this.notice)this.notice.style.display='none';}
    this.elapsed+=dt;if(this.elapsed<.08)return;const step=Math.min(.2,this.elapsed);this.elapsed=0;this.phase+=step;
    if(this.active)this.refresh();
    const g=enabled?this.nearest(x,y):undefined;
    if(this.hint){const market=this.prefersMarket(x,y,npcDistance);const show=enabled&&!this.active&&(market||(npcDistance===Infinity&&!!g));setStyle(this.hint,'display',show?'block':'none');if(show){const p=market?MARKET:g!;place(this.hint,p.x,p.y-24);const text=market?`E · ${this.tr('Comprar alimentos')}`:`E · ${this.tr('Coletar')} · ${this.tr(g!.item.name)}`;if(this.hint.textContent!==text)this.hint.textContent=text;}}
    const now=Date.now();for(const r of this.resources){const visible=enabled&&Math.hypot(x-r.data.x,y-r.data.y)<1100&&this.available(r.data,now);setStyle(r.node,'display',visible?'block':'none');}
    const nearby=enabled&&x<1450&&y>1350;
    for(const a of this.animals){const spec=ANIMALS[a.index];setStyle(a.node,'display',nearby?'block':'none');if(!nearby)continue;
      const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy);const close=Math.hypot(x-a.x,y-a.y)<70;
      if(!close){if(a.wait>0)a.wait-=step;else if(d<1){const target=farmPoint(spec[2]+Math.random()*(spec[4]-spec[2]),spec[3]+Math.random()*(spec[5]-spec[3]));a.tx=target.x;a.ty=target.y;a.wait=1+Math.random()*3;}else{const speed=a.index===8?42:a.index>=10?22:18;const move=Math.min(d,step*speed);a.x+=dx/d*move;a.y+=dy/d*move;}}
      const f=(!close&&a.wait<=0&&!this.wallet.low())?Math.floor(this.phase*5)%2:0;const cell=a.index*2+f;
      const size=a.index<2?44:[2,3,7].includes(a.index)?36:28;const scale=size/32;
      setStyle(a.node,'width',`${size}px`);setStyle(a.node,'height',`${size}px`);setStyle(a.node,'backgroundSize',`${256*scale}px ${320*scale}px`);setStyle(a.node,'backgroundPosition',`${-(cell%8)*32*scale}px ${-(192+Math.floor(cell/8)*32)*scale}px`);place(a.node,Math.round(a.x-size/2),Math.round(a.y-size/2));setStyle(a.label,'bottom',`${size+1}px`);setStyle(a.label,'display',Math.hypot(x-a.x,y-a.y)<180?'block':'none');
    }
    for(const [i,n] of this.ambient.entries()){const visible=nearby&&!this.wallet.low();setStyle(n,'display',visible?'block':'none');if(visible){const t=this.phase*.65+i*2;const p=farmPoint(i<2?982+Math.cos(t)*72:185+Math.cos(t)*44,i<2?2200+Math.sin(t)*40:2255+Math.sin(t*1.3)*28);place(n,p.x,p.y);}}
  }
  interact(x:number,y:number):boolean {
    if(!this.world)return false;
    if(this.marketDistance(x,y)<=MARKET_RADIUS){this.syncAccount();if(!this.active)this.open();return true;}
    return this.collect(x,y);
  }
  private open():void {
    if(!this.world)return;const doc=this.world.ownerDocument;this.openKey=this.key;this.updatePendingProduct();
    const overlay=doc.createElement('div');overlay.className='aster-fountain-overlay farm-market-overlay';style(overlay,{position:'absolute',inset:'0',zIndex:'99999',display:'grid',placeItems:'center',padding:'16px',background:'rgba(12,10,26,.82)',pointerEvents:'auto'});
    const card=doc.createElement('section');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');this.bindAttribute(card,'aria-label',()=>this.tr('Mercado da Aurora'));style(card,{boxSizing:'border-box',width:'min(720px,100%)',maxHeight:'90vh',overflow:'auto',background:'#241d37',border:'1px solid #ab90d1',borderRadius:'14px',color:'#f5e6d6',font:'14px system-ui',padding:'18px'});
    const canopy=doc.createElement('div');style(canopy,{height:'26px',borderRadius:'8px 8px 4px 4px',background:'repeating-linear-gradient(90deg,#74528f 0 48px,#d3ac67 48px 96px)',marginBottom:'12px'});card.append(canopy);
    const header=doc.createElement('div');style(header,{display:'flex',gap:'12px',alignItems:'center',flexWrap:'wrap'});
    const portrait=doc.createElement('div');style(portrait,{width:'60px',height:'72px',backgroundImage:`url(${ATLAS})`,backgroundSize:'384px 480px',imageRendering:'pixelated',flexShrink:'0'});header.append(portrait);
    const title=doc.createElement('div');style(title,{flex:'1'});const h=doc.createElement('h2');this.bindText(h,()=>`✦ ${this.tr('Mercado da Aurora')}`);style(h,{font:'bold 24px Georgia,serif',color:'#efd19a',margin:'0 0 6px'});const line=doc.createElement('div');this.bindText(line,()=>this.tr('Solara: Até viajantes das estrelas precisam comer!'));title.append(h,line);header.append(title);
    const close=doc.createElement('button');close.type='button';close.textContent='×';this.bindAttribute(close,'aria-label',()=>this.tr('Fechar mercado'));this.buttonStyle(close);close.onclick=()=>this.close();header.append(close);card.append(header);
    const balance=doc.createElement('p');style(balance,{color:'#f1ce84',textAlign:'right',fontWeight:'bold'});card.append(balance);this.balanceLabel=balance;
    const grid=doc.createElement('div');style(grid,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(185px,1fr))',gap:'9px'});card.append(grid);
    const status=doc.createElement('p');status.setAttribute('role','status');style(status,{minHeight:'20px',color:'#d4c1ef',margin:'12px 0 0'});
    for(const p of FARM_PRODUCTS){const row=doc.createElement('div');style(row,{background:'#332845',border:'1px solid #605075',borderRadius:'8px',padding:'10px'});const item=doc.createElement('div');style(item,{display:'flex',gap:'8px',alignItems:'center',marginBottom:'8px'});const img=doc.createElement('img');img.src=ICONS[p.key];img.alt='';style(img,{width:'36px',height:'36px',imageRendering:'pixelated'});const text=doc.createElement('div');const name=doc.createElement('strong');this.bindText(name,()=>this.tr(p.name));const desc=doc.createElement('div');this.bindText(desc,()=>this.tr(effectText(p)));style(desc,{fontSize:'12px',color:'#b7dcb0'});text.append(name,desc);item.append(img,text);row.append(item);const b=doc.createElement('button');b.type='button';this.bindText(b,()=>`${this.tr('Comprar')} · ${p.price} ${this.tr('créditos')}`);this.buttonStyle(b);style(b,{width:'100%'});b.onclick=async()=>{if(this.busy||!this.active||this.openKey!==this.wallet.key())return;const key=this.openKey;this.busy=true;this.refresh();try{await this.wallet.buy(foodItem(p),p.price);if(this.openKey!==key||this.wallet.key()!==key||!status.isConnected)return;this.wallet.pickup();this.bindText(status,()=>`${this.tr('Adicionado ao inventário:')} ${this.tr(p.name)}`);}catch(error){if(this.openKey===key&&this.wallet.key()===key&&status.isConnected)this.bindText(status,()=>error instanceof Error?this.tr(error.message):this.tr('Compra não concluída.'));}finally{this.busy=false;this.updatePendingProduct();this.refresh();}};row.append(b);grid.append(row);this.buttons.push(b);}
    card.append(status);overlay.append(card);for(const event of ['mousedown','mouseup','click','contextmenu'])overlay.addEventListener(event,e=>e.stopPropagation());overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();this.close();}});this.world.append(overlay);this.panel=overlay;this.refresh();close.focus();
  }
  private buttonStyle(b:HTMLButtonElement):void{style(b,{background:'#665084',border:'1px solid #a58ac6',color:'#fff2d9',padding:'8px 10px',borderRadius:'6px',fontWeight:'bold',cursor:'pointer'});}
  private updatePendingProduct():void{this.pendingProduct=FARM_PRODUCTS.find(p=>this.wallet.pending('farm-'+p.key))?.key??null;}
  private refresh():void{const b=this.wallet.balance();if(this.balanceLabel)this.balanceLabel.textContent=`${this.tr('Saldo:')} ${b} ${this.tr('créditos')}`;this.buttons.forEach((button,i)=>{button.disabled=this.busy||(b<FARM_PRODUCTS[i].price&&this.pendingProduct!==FARM_PRODUCTS[i].key);button.style.opacity=button.disabled?'.45':'1';});}
  close():void {if(this.panel)for(const node of this.localized.keys())if(this.panel.contains(node))this.localized.delete(node);this.panel?.remove();this.panel=null;this.balanceLabel=null;this.buttons=[];this.openKey='';}
  destroy():void {this.close();this.localized.clear();this.lastLanguage='';this.clearPickupFloats();this.root?.remove();this.notice?.remove();this.root=null;this.notice=null;this.hint=null;this.layer=null;this.world=null;this.animals=[];this.resources=[];this.ambient=[];}
}
