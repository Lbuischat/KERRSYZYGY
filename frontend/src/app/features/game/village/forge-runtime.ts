import type { ForgeCloudAction, ForgeCloudState } from '../../../services/backend/forge-cloud';
import { type InventoryItem, makeGearItem, gearFor } from '../hud/inventory/inventory-item.model';
import type { Point } from './village-npcs';

export const CAVE_ROOM = { x: 0, y: 0, w: 2560, h: 2560 } as const;
const GATES = [{y:1920,level:3,name:'Veias de Aço Astral'},{y:1280,level:5,name:'Salão das Pedras Antigas'},{y:640,level:8,name:'Profundezas de Órion'}] as const;
const SECTORS = [{y:2240,name:'Entrada de Órion'},{y:1600,name:'Veias de Aço Astral'},{y:960,name:'Salão das Pedras Antigas'},{y:320,name:'Profundezas de Órion'}] as const;
const WOOD = [{id:'wood-a',x:350,y:908},{id:'wood-b',x:407,y:914},{id:'wood-c',x:260,y:1205}] as const;
const DOOR = { x: 2320, y: 212 };
const EXIT = { x: 1280, y: 2440 };
const ASSETS = '/assets/village/';
const item = (id: string, name: string, description: string, icon: string, category: InventoryItem['category'] = 'collectables'): InventoryItem => ({
  id: `forge-${id}`, name, description, icon, category, quantity: 1, usable: false, rarity: 'common'
});
const icon = (name: string) => `/assets/items/shop-icons/${name}.png`;
const pickaxeIcon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><path d="M5 27L22 10L26 14L9 31Z" fill="#a47852" stroke="#382a35"/><path d="M5 4H19L28 13V25L23 16L17 10Z" fill="#a9a5c0" stroke="#40384f"/><path d="M7 4H19L23 8H13Z" fill="#dfd6ec"/></svg>');
const gearIcon = (art:string) => 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">'+art+'</svg>');
export const FORGE_ITEMS = {
  pickaxe: item('pickaxe','Picareta de Brann','Ferramenta para extrair minério na Caverna de Órion.',pickaxeIcon,'items'),
  iron: item('iron','Minério de Órion','Minério bruto para a primeira forja.',icon('iron-shard')),
  wood: item('wood','Madeira de Aster','Madeira recolhida de troncos caídos em Aster.',icon('reinforced-fiber')),
  crystal: item('crystal','Fragmento de Órion','Cristal energético encontrado na caverna.',icon('crystal-dust')),
  sword: makeGearItem('forge-sword'),
  catalyst: makeGearItem('forge-catalyst'),
  armor: makeGearItem('forge-apprentice-armor')
};
const deepIron = {...item('astral-steel','Aço astral bruto','Recurso das veias profundas de Órion.',icon('advanced-material')),rarity:'uncommon' as const};
const ancient = {...item('ancient-crystal','Cristal antigo','Material raro das galerias profundas.',icon('crystal-dust')),rarity:'rare' as const};
const singularity = {...item('singularity','Minério de singularidade','Minério das profundezas de Órion.',icon('singularity-ore')),rarity:'epic' as const};
const NODES = [
  {id:'iron-a',x:235,y:2100,item:FORGE_ITEMS.iron}, {id:'iron-b',x:325,y:2160,item:FORGE_ITEMS.iron},
  {id:'iron-c',x:225,y:2225,item:FORGE_ITEMS.iron}, {id:'crystal',x:2325,y:2255,item:FORGE_ITEMS.crystal},
  {id:'steel-a',x:240,y:1510,item:deepIron}, {id:'steel-b',x:330,y:1580,item:deepIron},
  {id:'ancient-a',x:2300,y:900,item:ancient}, {id:'ancient-b',x:2380,y:980,item:ancient},
  {id:'singularity-a',x:250,y:260,item:singularity}, {id:'singularity-b',x:340,y:330,item:singularity}
] as const;
// Ponto acessível no caminho ao sul da bancada (x:334–458, y:652–860).
const TRADE = {x:396,y:890};
type TradeEntry={item:InventoryItem;price:number;level:number;recipe?:[InventoryItem,number][]};
const TRADE_ITEMS:TradeEntry[]=[
 {item:FORGE_ITEMS.sword,price:120,level:1},
 {item:FORGE_ITEMS.catalyst,price:120,level:1},
 {item:FORGE_ITEMS.armor,price:150,level:1},
 {item:makeGearItem('forge-first-light'),price:180,level:1,recipe:[[FORGE_ITEMS.iron,1],[FORGE_ITEMS.crystal,1]]},
 {item:makeGearItem('forge-comet-blade'),price:260,level:3,recipe:[[FORGE_ITEMS.iron,2],[FORGE_ITEMS.wood,1],[deepIron,1]]},
 {item:makeGearItem('forge-astral-bow'),price:280,level:3,recipe:[[FORGE_ITEMS.wood,2],[deepIron,1]]},
 {item:makeGearItem('forge-orion-blade'),price:460,level:5,recipe:[[deepIron,1],[ancient,1],[FORGE_ITEMS.iron,2]]},
 {item:makeGearItem('forge-quasar-staff'),price:500,level:5,recipe:[[ancient,1],[FORGE_ITEMS.wood,1],[FORGE_ITEMS.crystal,1]]},
 {item:makeGearItem('forge-astral-armor'),price:420,level:5,recipe:[[deepIron,1],[ancient,1]]},
 {item:FORGE_ITEMS.iron,price:30,level:1}, {item:FORGE_ITEMS.wood,price:20,level:1}, {item:FORGE_ITEMS.crystal,price:60,level:1},
 {item:deepIron,price:100,level:3}, {item:ancient,price:150,level:5}
];
interface Wallet {
  isGuest():boolean; cloudStatus():Promise<ForgeCloudState>; cloudCommand(action:ForgeCloudAction):Promise<ForgeCloudState>; cloudPending():boolean;
  pending(id:string,craft:boolean):boolean;
  trade(item:InventoryItem,price:number,craft:boolean,recipe:readonly {itemCode:string;quantity:number}[]):Promise<void>;
  key():string; count(id:string):number; grant(item:InventoryItem, amount:number):void;
  remove(id:string,amount:number):boolean; reward():void; pickup():void; low():boolean; level():number;
  balance():number; spend(amount:number):boolean; refund(amount:number):void;
}
interface QuestState { stage:0|1|2|3; guardian:boolean; mined:string[]; wood:string[]; }
const fresh = ():QuestState => ({stage:0,guardian:false,mined:[],wood:[]});
const style=(el:HTMLElement, values:Partial<CSSStyleDeclaration>)=>Object.assign(el.style,values);
const pos=(el:HTMLElement,x:number,y:number)=>style(el,{left:`${x}px`,top:`${y}px`});
const distance=(x:number,y:number,p:Point)=>Math.hypot(x-p.x,y-p.y);
// Evita mutações repetidas no DOM sem guardar estado visual fora do elemento.
const paintText=(el:HTMLElement,value:string):void=>{if(el.textContent!==value)el.textContent=value;};
const paintStyle=(el:HTMLElement,key:'display'|'left'|'top'|'opacity',value:string):void=>{if(el.style[key]!==value)el.style[key]=value;};
const paintPosition=(el:HTMLElement,x:number,y:number):void=>{paintStyle(el,'left',`${x}px`);paintStyle(el,'top',`${y}px`);};

export class ForgeRuntime {
  private key=''; private state= fresh();
  private cloudBusy=false; private cloudReady=false; private cloudGeneration=0;
  private async refreshCloud(action?:ForgeCloudAction):Promise<void>{
    if(this.cloudBusy||this.wallet.isGuest())return;
    const key=this.wallet.key(),generation=this.cloudGeneration; this.cloudBusy=true;
    try { const state=await (action?this.wallet.cloudCommand(action):this.wallet.cloudStatus()); if(key!==this.wallet.key()||generation!==this.cloudGeneration)return;this.state=state;this.cloudReady=true;if(action)this.flash('Etapa da forja confirmada na nuvem.'); }
    catch(error){if(key===this.wallet.key()&&generation===this.cloudGeneration){this.cloudReady=false;this.flash(error instanceof Error?error.message:'Forja indisponível.');}}
    finally{if(generation===this.cloudGeneration)this.cloudBusy=false;}
  }
  private outsideLayer:HTMLElement|null=null; private exterior:HTMLDivElement|null=null;
  private inside:HTMLDivElement|null=null; private camera:HTMLElement|null=null;
  private outside:Point|null=null; private oldBackground='';
  private doorHint:HTMLDivElement|null=null; private hint:HTMLDivElement|null=null;
  private notice:HTMLDivElement|null=null; private noticeTime=0; private noticeAnimation:Animation|null=null;
  private nodes=new Map<string,HTMLElement>(); private elapsed=0;
  private woodNodes=new Map<string,HTMLElement>(); private woodHint:HTMLDivElement|null=null;
  private gateNodes=new Map<number,HTMLElement>(); private lastValid:Point|null=null;
  private hits=new Map<string,number>(); private lastMine=0;
  private drops=new Set<HTMLElement>();
  private caveLevel=-1;
  private tradeWorld:HTMLElement|null=null;
  private tradePanel:HTMLDivElement|null=null;
  private tradeHint:HTMLDivElement|null=null;
  private tradeKey='';
  get trading():boolean{return this.tradePanel!==null;}
  prefersTrade(x:number,y:number,npcDistance:number):boolean {
    const d=distance(x,y,TRADE);return !this.active && d<=48 && d<npcDistance;
  }
  interactTrade(x:number,y:number,npcDistance:number):boolean {
    if(this.trading)return true;
    if(!this.prefersTrade(x,y,npcDistance)||!this.tradeWorld)return false;
    this.sync();
    if(this.state.stage!==3){this.flash('Conclua O Despertar da Forja para liberar o comércio de Brann.');return true;}
    this.openTrade();return true;
  }
  private async tradeAction(entry:TradeEntry,craft:boolean):Promise<string> {
    this.sync();
    if(this.state.stage!==3||this.tradeKey!==this.key)return 'Comércio indisponível nesta conta.';
    const key=this.tradeKey;
    if(craft&&!entry.recipe)return 'Receita indisponível.';
    await this.wallet.trade(entry.item,entry.price,craft,craft?entry.recipe!.map(([i,n])=>({itemCode:i.id,quantity:n})):[]);
    if(this.tradeKey!==key||this.wallet.key()!==key)return '';
    this.wallet.pickup();return `${craft?'Fabricado':'Comprado'}: ${entry.item.name}.`;
  }
  private openTrade():void {
    if(!this.tradeWorld || this.tradePanel)return;
    const doc=this.tradeWorld.ownerDocument;
    const overlay=doc.createElement('div');overlay.className='aster-fountain-overlay forge-trade-overlay';
    style(overlay,{position:'absolute',inset:'0',zIndex:'99999',display:'grid',placeItems:'center',padding:'16px',background:'rgba(10,8,21,.84)',pointerEvents:'auto'});
    const card=doc.createElement('section');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label','Forja de Brann');
    style(card,{boxSizing:'border-box',width:'min(760px,100%)',maxHeight:'88vh',overflow:'auto',padding:'20px',background:'#211c30',color:'#eee4fa',border:'1px solid #a797c9',borderRadius:'12px',font:'14px system-ui'});
    const header=doc.createElement('div');style(header,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px'});
    const title=doc.createElement('h2');title.textContent='✦ Forja de Brann';style(title,{font:'bold 24px Georgia,serif',color:'#e7cb91',margin:'0'});
    const btn=(text:string,action:()=>void)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;style(b,{padding:'8px 11px',background:'#45365e',color:'#f4e9ff',border:'1px solid #806ba4',borderRadius:'6px',cursor:'pointer'});b.onclick=action;return b;};
    const close=btn('Fechar ×',()=>this.closeTrade());header.append(title,close);card.append(header);
    const intro=doc.createElement('p');intro.textContent='Uma boa lâmina nasce da paciência. Escolha um equipamento ou traga os materiais da caverna.';style(intro,{color:'#bfb0d0',margin:'10px 0'});card.append(intro);
    const balance=doc.createElement('p');style(balance,{color:'#e9ca8e',fontWeight:'bold'});card.append(balance);
    const tabs=doc.createElement('div');style(tabs,{display:'flex',gap:'8px',marginBottom:'12px'});card.append(tabs);
    const status=doc.createElement('p');status.setAttribute('role','status');style(status,{minHeight:'20px',color:'#c9e7ad'});card.append(status);
    const list=doc.createElement('div');style(list,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(235px,1fr))',gap:'9px'});card.append(list);
    let craft=false;let busy=false;
    const render=()=>{
      balance.textContent=`◈ ${this.wallet.balance()} créditos · Nível ${this.wallet.level()}`;list.replaceChildren();
      for(const entry of TRADE_ITEMS){
        if(craft&&!entry.recipe)continue;
        const tile=doc.createElement('article');style(tile,{display:'grid',gap:'6px',padding:'10px',border:'1px solid #564763',borderRadius:'8px',background:'#2b233a'});
        const label=doc.createElement('div');style(label,{display:'flex',gap:'9px',alignItems:'center'});
        const img=doc.createElement('img');img.src=entry.item.icon??'';img.alt='';style(img,{width:'38px',height:'38px',objectFit:'contain',imageRendering:'pixelated'});
        const name=doc.createElement('strong');name.textContent=entry.item.name;label.append(img,name);tile.append(label);
        const details=doc.createElement('small');details.textContent=entry.item.description;style(details,{color:'#cabdd8'});tile.append(details);
        const cost=doc.createElement('small');cost.textContent=craft?entry.recipe!.map(([i,n])=>`${i.name} ${this.count(i)}/${n}`).join(' · '):`${entry.price} créditos`;style(cost,{color:'#e7cb91'});tile.append(cost);
        const owned=!!gearFor(entry.item.id)&&this.count(entry.item)>0;
        const locked=this.wallet.level()<entry.level;
        const b=btn(this.wallet.pending(entry.item.id,craft)?'Conferir operação':owned?'Já possui':locked?`Nível ${entry.level}`:craft?'Fabricar':'Comprar',async()=>{if(busy)return;const making=craft;busy=true;render();try{const message=await this.tradeAction(entry,making);if(status.isConnected)status.textContent=message;}catch(error){if(status.isConnected)status.textContent=error instanceof Error?error.message:'Operação não concluída.';}finally{busy=false;if(status.isConnected)render();}});
        b.disabled=busy||(!this.wallet.pending(entry.item.id,craft)&&(owned||locked||(craft?entry.recipe!.some(([i,n])=>this.count(i)<n):this.wallet.balance()<entry.price)));if(b.disabled)style(b,{opacity:'.5',cursor:'not-allowed'});tile.append(b);list.append(tile);
      }
    };
    tabs.append(btn('Comprar',()=>{craft=false;status.textContent='';render();}),btn('Fabricar',()=>{craft=true;status.textContent='';render();}));
    overlay.append(card);for(const event of ['mousedown','mouseup','click','contextmenu'])overlay.addEventListener(event,e=>e.stopPropagation());overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();this.closeTrade();}});
    this.tradePanel=overlay;this.tradeKey=this.key;this.tradeWorld.append(overlay);render();close.focus();
  }
  closeTrade():void{this.tradePanel?.remove();this.tradePanel=null;this.tradeKey='';}

  constructor(private readonly wallet:Wallet) {}
  get active():boolean{return this.inside!==null;}
  get returnPosition():Point|null{return this.outside;}
  get mineralPositions():Point[] {
    if (!this.active) return [];
    return NODES.filter(n => !this.state.mined.includes(n.id)).map(n => ({x:n.x,y:n.y}));
  }
  private sync():void {
    const key=this.wallet.key(); if(key===this.key)return;
    this.key=key; this.state=fresh();this.hits.clear();this.cloudReady=false;this.cloudBusy=false;this.cloudGeneration++;
    if(!this.wallet.isGuest()){void this.refreshCloud();return;}
    try { const raw=JSON.parse(localStorage.getItem(key)||'null');
      if(raw&&[0,1,2,3].includes(raw.stage)) this.state={stage:raw.stage,guardian:raw.guardian===true,mined:Array.isArray(raw.mined)?raw.mined.filter((id:unknown)=>NODES.some(n=>n.id===id)):[],wood:Array.isArray(raw.wood)?raw.wood.filter((id:unknown)=>WOOD.some(n=>n.id===id)):[]};
    } catch { /* Storage unavailable: session only. */ }
  }
  private save():void {try{localStorage.setItem(this.key,JSON.stringify(this.state));}catch{}}
  get guardianDefeated():boolean {this.sync();return this.state.guardian;}
  defeatGuardian():void {this.sync();if(!this.wallet.isGuest()){this.flash('Combate local: vitória ainda não verificável pela nuvem.');return;}if(this.state.guardian)return;this.state.guardian=true;this.save();this.flash('Guardião de Órion derrotado! A caverna está aberta.');}
  private count(item:InventoryItem):number{return this.wallet.count(item.id);}
  private ensure(item:InventoryItem, amount=1):void {const need=amount-this.count(item);if(need>0)this.wallet.grant(item,need);}
  board():string {
    this.sync();
    if(!this.wallet.isGuest()&&this.cloudBusy)return 'Sincronizando a missão da forja…';
    if(!this.wallet.isGuest()&&!this.cloudReady)return 'Forja: consulte o servidor ou tente aceitar novamente.';
    if(this.state.stage===0)return 'Brann procura um aprendiz. Aceite a missão para receber uma picareta e fabricar seus primeiros equipamentos.';
    if(this.state.stage===1)return 'O Despertar da Forja · Converse com Brann para receber uma picareta.';
    if(this.state.stage===3)return '✓ O Despertar da Forja · Concluída! A primeira luz de sua jornada foi forjada.';
    return `O Despertar da Forja · ${this.state.guardian?'✓ Guardião vencido':'Derrote o Guardião de Órion ao nordeste, além do rio'}. Ferro ${Math.min(3,this.count(FORGE_ITEMS.iron))}/3 · Madeira ${Math.min(2,this.count(FORGE_ITEMS.wood))}/2 · Fragmento ${Math.min(1,this.count(FORGE_ITEMS.crystal))}/1. Volte ao Brann.`;
  }
  get questStage():number {this.sync();return this.state.stage;}
  async acceptQuest():Promise<void> {this.sync();if(!this.wallet.isGuest()){await this.refreshCloud('accept');return;}if(this.state.stage===0){this.state.stage=1;this.save();}}
  resident(id:string):string|undefined {
    this.sync();
    if(id==='dorian'&&this.state.stage===2)return 'Procure os troncos caídos com folhas lilás atrás do ferreiro e perto da casa do Dorian. Aperte E para recolher duas madeiras. Não precisa derrubar as árvores!';
    if(id!=='brann')return undefined;
    if(!this.wallet.isGuest()){
      if(this.cloudBusy)return 'Sincronizando a missão da forja…';
      if(this.wallet.cloudPending()||this.state.stage===1){void this.refreshCloud('receive-pickaxe');return 'Consultando o servidor. Converse novamente após a confirmação.';}
      if(!this.cloudReady){void this.refreshCloud();return 'Consultando o servidor. Converse novamente.';}
      if(this.state.stage===0)return 'Aceite O Despertar da Forja no mural da guilda.';
      if(this.state.stage===3)return undefined;
      return 'Picareta registrada. A conclusão do combate e a mineração na nuvem ainda não estão disponíveis.';
    }
    if(this.state.stage===0)return 'Quer aprender a forjar? Aceite O Despertar da Forja no mural da guilda. Depois volte aqui.';
    if(this.state.stage===1){this.ensure(FORGE_ITEMS.pickaxe);this.state.stage=2;this.save();return 'Pegue esta picareta! Ao nordeste, além do rio, existe a Caverna de Órion. Derrote o guardião, entre com E e extraia 3 minérios e 1 fragmento. Recolha 2 madeiras nos troncos caídos da vila. Dorian pode indicar onde estão.';}
    if(this.state.stage===3)return undefined;
    this.ensure(FORGE_ITEMS.pickaxe);
    const recipe:[[InventoryItem,number],[InventoryItem,number],[InventoryItem,number]]=[[FORGE_ITEMS.iron,3],[FORGE_ITEMS.wood,2],[FORGE_ITEMS.crystal,1]];
    if(!this.state.guardian||recipe.some(([i,n])=>this.count(i)<n))return `Ainda falta material! Ferro ${Math.min(3,this.count(FORGE_ITEMS.iron))}/3 · Madeira ${Math.min(2,this.count(FORGE_ITEMS.wood))}/2 · Fragmento ${Math.min(1,this.count(FORGE_ITEMS.crystal))}/1. Procure os troncos caídos da vila (E).`;
    const spent:[InventoryItem,number][]=[];
    for(const [i,n] of recipe){if(!this.wallet.remove(i.id,n)){for(const [j,m] of spent)this.wallet.grant(j,m);return 'Não encontrei todos os materiais. Confira a mochila.';}spent.push([i,n]);}
    this.ensure(FORGE_ITEMS.sword);this.ensure(FORGE_ITEMS.catalyst);this.ensure(FORGE_ITEMS.armor);this.state.stage=3;this.save();this.wallet.reward();
    return 'Muito bem! Espada, catalisador e traje prontos. Equipe-os pelo inventário ou pelos atalhos 1–3. A banca da forja está aberta para compras e fabricação!';
  }
  mount(layer:HTMLElement,world:HTMLElement):void {
    if(this.outsideLayer===layer)return;this.destroy();this.outsideLayer=layer;this.tradeWorld=world;
    const doc=layer.ownerDocument;const root=doc.createElement('div');style(root,{position:'absolute',inset:'0',pointerEvents:'none'});
    const img=doc.createElement('img');img.src=ASSETS+'orion-cave.png';img.alt='Caverna de Órion';style(img,{position:'absolute',left:'2224px',top:'48px',width:'192px',height:'144px',imageRendering:'pixelated'});root.append(img);
    const label=doc.createElement('div');label.textContent='✦ Caverna de Órion';style(label,{position:'absolute',transform:'translate(-50%,-100%)',font:'bold 12px monospace',color:'#f5dfb6',background:'#30283d',padding:'4px 8px',border:'1px solid #8975a7',whiteSpace:'nowrap'});pos(label,2320,48);root.append(label);
    this.doorHint=this.makeHint(doc);pos(this.doorHint,DOOR.x,DOOR.y-18);root.append(this.doorHint);layer.append(root);this.exterior=root;
    for(const n of WOOD){const el=doc.createElement('img');el.src=gearIcon('<path d="M3 19L24 5L30 12L9 27Z" fill="#77523d" stroke="#362e35" stroke-width="2"/><ellipse cx="25" cy="9" rx="5" ry="6" fill="#d9b17a" stroke="#79553f"/><path d="M5 14L12 13L15 6L21 8L17 15L13 20Z" fill="#9991ca"/>');el.alt='Tronco caído · madeira';style(el,{position:'absolute',transform:'translate(-50%,-50%)',width:'48px',height:'48px',imageRendering:'pixelated'});pos(el,n.x,n.y);root.append(el);this.woodNodes.set(n.id,el);}
    this.woodHint=this.makeHint(doc);root.append(this.woodHint);
    const tradeSign=doc.createElement('div');tradeSign.textContent='⚒ Forja';style(tradeSign,{position:'absolute',transform:'translate(-50%,-50%)',font:'bold 12px monospace',padding:'4px 7px',background:'#34283b',border:'1px solid #aa8d68',color:'#e7cb91',whiteSpace:'nowrap'});pos(tradeSign,TRADE.x,TRADE.y-12);root.append(tradeSign);
    this.tradeHint=this.makeHint(doc);pos(this.tradeHint,TRADE.x,TRADE.y-31);root.append(this.tradeHint);
    this.notice=doc.createElement('div');this.notice.setAttribute('role','status');style(this.notice,{position:'absolute',left:'50%',top:'24%',transform:'translateX(-50%)',maxWidth:'80%',width:'max-content',textAlign:'center',padding:'10px 18px',border:'1px solid #a997cf',borderRadius:'8px',background:'#221c34',color:'#f4e9ff',font:'bold 13px system-ui',pointerEvents:'none',zIndex:'100',display:'none'});world.append(this.notice);
  }
  private makeHint(doc:Document):HTMLDivElement {const h=doc.createElement('div');h.className='ks-context-hint';style(h,{position:'absolute',transform:'translate(-50%,-100%)',padding:'5px 9px',background:'#242036',color:'#f4e6ff',border:'1px solid #aa9bd6',borderRadius:'5px',font:'bold 12px sans-serif',whiteSpace:'nowrap',zIndex:'6',display:'none'});return h;}
  private flash(message:string):void{if(!this.notice)return;this.notice.textContent=message;this.notice.style.display='block';this.noticeTime=3;this.noticeAnimation?.cancel();if(!this.wallet.low()&&typeof this.notice.animate==='function')this.noticeAnimation=this.notice.animate([{opacity:0},{opacity:1}],{duration:180});}
  nearDoor(x:number,y:number):boolean{return distance(x,y,DOOR)<=65;}
  enter(camera:HTMLElement,previous:Point,size:number):Point|null {
    if(!this.guardianDefeated){this.flash('O Guardião de Órion protege a entrada. Derrote-o primeiro!');return null;}
    if(this.active)return null;
    this.camera=camera;this.outside={...previous};const world=camera.parentElement;if(world){this.oldBackground=world.style.background;world.style.background='#171626';}
    const doc=camera.ownerDocument;const room=doc.createElement('div');room.id='orion-cave-interior';style(room,{position:'absolute',inset:'0',background:'#171626',pointerEvents:'none',zIndex:'4'});
    const bg=doc.createElement('img');bg.src=ASSETS+'orion-interior.png';bg.alt='Interior da Caverna de Órion';style(bg,{position:'absolute',left:`${CAVE_ROOM.x}px`,top:`${CAVE_ROOM.y}px`,width:`${CAVE_ROOM.w}px`,height:`${CAVE_ROOM.h}px`,imageRendering:'pixelated'});room.append(bg);
    for(const n of NODES){const el=doc.createElement('div');el.setAttribute('aria-label',n.item.name);style(el,{position:'absolute',transform:'translate(-50%,-50%)',width:'64px',height:'56px',background:'#625967',clipPath:'polygon(8% 80%,0 52%,18% 20%,42% 5%,72% 10%,100% 48%,90% 86%,55% 100%,25% 93%)',boxShadow:'inset 0 -12px #383641',imageRendering:'pixelated'});const ore=doc.createElement('img');ore.src=n.item.icon!;ore.alt=n.item.name;style(ore,{width:'42px',height:'42px',position:'absolute',left:'11px',top:'6px',objectFit:'contain',imageRendering:'pixelated'});const crack=doc.createElement('div');crack.className='ore-crack';style(crack,{position:'absolute',inset:'0',background:'#211e2d',clipPath:'polygon(44% 0,51% 0,47% 31%,68% 48%,43% 70%,51% 100%,44% 100%,36% 69%,58% 48%,39% 32%)',opacity:'0'});el.append(ore,crack);pos(el,n.x,n.y);room.append(el);this.nodes.set(n.id,el);}
    for(const gate of GATES){const el=doc.createElement('div');style(el,{position:'absolute',left:'1152px',top:`${gate.y-32}px`,width:'256px',height:'64px',background:'#484157',border:'4px solid #8d7ca6',boxSizing:'border-box',color:'#f7dfab',font:'bold 15px monospace',textAlign:'center',display:'grid',placeItems:'center'});room.append(el);this.gateNodes.set(gate.y,el);}
    for(const sector of SECTORS){const label=doc.createElement('div');label.textContent='✦ '+sector.name;style(label,{position:'absolute',left:'1280px',top:`${sector.y-205}px`,transform:'translateX(-50%)',font:'bold 18px Georgia,serif',color:'#dbc6ee',textShadow:'0 2px 3px #171421',whiteSpace:'nowrap'});room.append(label);}
    const exit=doc.createElement('div');exit.textContent='SAÍDA · E';style(exit,{position:'absolute',transform:'translate(-50%,-50%)',color:'#eed9b1',background:'#30283d',padding:'4px 8px',font:'bold 12px monospace'});pos(exit,EXIT.x,EXIT.y+35);room.append(exit);
    this.hint=this.makeHint(doc);room.append(this.hint);camera.append(room);camera.classList.add('guild-interior','cave-interior');this.inside=room;
    this.lastValid={x:EXIT.x-size/2,y:EXIT.y-95-size/2};this.caveLevel=-1;this.refreshNodes();this.refreshGates();this.flash('Caverna de Órion · E para minerar (3 golpes). Portões liberados nos níveis 3, 5 e 8.');return this.lastValid;
  }
  resolve(x:number,y:number,size:number):Point {
    if(this.active){
      const p={x:Math.max(72,Math.min(2488-size,x)),y:Math.max(72,Math.min(2488-size,y))};
      const blocked=(q:Point)=>GATES.some(g=>q.y<g.y+32&&q.y+size>g.y-32&&(this.wallet.level()<g.level||q.x<1152||q.x+size>1408));
      const previous=this.lastValid??p;
      // Substeps also prevent dash from tunneling across a closed barrier.
      const steps=Math.max(1,Math.ceil(Math.hypot(p.x-previous.x,p.y-previous.y)/20));
      let current={...previous};
      for(let i=1;i<=steps;i++){const next={x:previous.x+(p.x-previous.x)*i/steps,y:previous.y+(p.y-previous.y)*i/steps};if(blocked(next))break;current=next;}
      if(!blocked(current))this.lastValid=current;
      return this.lastValid??p;
    }
    // Colisão somente no corpo da entrada, sem bloquear a área de interação.
    const b={x:2240,y:66,w:160,h:114};
    if(x>=b.x+b.w||x+size<=b.x||y>=b.y+b.h||y+size<=b.y)return{x,y};
    const options=[{x:b.x-size,y},{x:b.x+b.w,y},{x,y:b.y-size},{x,y:b.y+b.h}];return options.sort((a,c)=>distance(x,y,a)-distance(x,y,c))[0];
  }
  private refreshGates():void {const level=this.wallet.level();if(level===this.caveLevel)return;this.caveLevel=level;for(const gate of GATES){const el=this.gateNodes.get(gate.y);if(!el)continue;el.style.display=level>=gate.level?'none':'grid';el.textContent=`NÍVEL ${gate.level} · ${gate.name}`;}}
  private refreshNodes():void {for(const n of NODES){const el=this.nodes.get(n.id);if(el){paintStyle(el,'display',this.state.mined.includes(n.id)?'none':'block');const crack=el.querySelector<HTMLElement>('.ore-crack');if(crack)paintStyle(crack,'opacity',String((this.hits.get(n.id)??0)/2));}}}
  private nearestWood(x:number,y:number){return WOOD.filter(n=>!this.state.wood.includes(n.id)&&distance(x,y,n)<=60).sort((a,b)=>distance(x,y,a)-distance(x,y,b))[0];}
  collectWood(x:number,y:number):boolean {this.sync();const n=this.nearestWood(x,y);if(!n||!this.exterior||this.active)return false;if(!this.wallet.isGuest())return false;this.wallet.grant(FORGE_ITEMS.wood,1);this.state.wood.push(n.id);this.save();const el=this.woodNodes.get(n.id);if(el)el.style.display='none';this.wallet.pickup();this.drop(this.exterior,x,y,FORGE_ITEMS.wood);return true;}
  private drop(parent:HTMLElement,x:number,y:number,item:InventoryItem):void {const el=parent.ownerDocument.createElement('div');style(el,{position:'absolute',left:`${x}px`,top:`${y-35}px`,transform:'translate(-50%,-100%)',color:'#ddffd2',font:'bold 13px monospace',textShadow:'0 2px #232232',whiteSpace:'nowrap',display:'flex',alignItems:'center',gap:'5px',zIndex:'15'});const img=parent.ownerDocument.createElement('img');img.src=item.icon!;img.alt='';style(img,{width:'22px',height:'22px',objectFit:'contain',imageRendering:'pixelated'});el.append(img,parent.ownerDocument.createTextNode(`+1 ${item.name}`));parent.append(el);this.drops.add(el);const remove=()=>{el.remove();this.drops.delete(el);};if(typeof el.animate==='function'){const a=el.animate([{opacity:0,transform:'translate(-50%,-70%)'},{opacity:1,transform:'translate(-50%,-120%)',offset:.2},{opacity:0,transform:'translate(-50%,-240%)'}],{duration:1100,fill:'forwards'});a.onfinish=remove;a.oncancel=remove;}else setTimeout(remove,1100);}
  private strike(el:HTMLElement,x:number,y:number,broken:boolean):void {if(typeof el.animate==='function'&&!broken)el.animate([{transform:'translate(-50%,-50%)'},{transform:'translate(-55%,-50%)'},{transform:'translate(-45%,-50%)'},{transform:'translate(-50%,-50%)'}],{duration:180});if(!this.inside||this.wallet.low())return;for(let i=0;i<(broken?6:3);i++){const piece=el.ownerDocument.createElement('div');style(piece,{position:'absolute',left:`${x}px`,top:`${y}px`,width:'8px',height:'8px',background:i%2?'#d1b3ec':'#82778a',zIndex:'8'});this.inside.append(piece);this.drops.add(piece);const done=()=>{piece.remove();this.drops.delete(piece);};const angle=i*2.4;const a=piece.animate([{transform:'translate(0,0)',opacity:1},{transform:`translate(${Math.cos(angle)*36}px,${Math.sin(angle)*22-22}px) rotate(90deg)`,opacity:0}],{duration:380,fill:'forwards'});a.onfinish=done;a.oncancel=done;}}
  private nearest(x:number,y:number){return NODES.filter(n=>!this.state.mined.includes(n.id)&&distance(x,y,n)<=60).sort((a,b)=>distance(x,y,a)-distance(x,y,b))[0];}
  update(dt:number,x:number,y:number,enabled=true):void {
    if(this.noticeTime>0){this.noticeTime-=dt;if(this.noticeTime<=0&&this.notice)this.notice.style.display='none';}
    this.elapsed+=dt;if(this.elapsed<0.08)return;this.elapsed=0;this.sync();
    if(this.trading&&(!enabled||this.active||distance(x,y,TRADE)>85||this.tradeKey!==this.key))this.closeTrade();
    if(this.tradeHint){const near=enabled&&!this.active&&!this.trading&&distance(x,y,TRADE)<=48;paintStyle(this.tradeHint,'display',near?'block':'none');paintText(this.tradeHint,this.state.stage===3?'E · Comprar / Fabricar':'E · Forja de Brann');}
    if(this.doorHint){const show=!this.active&&enabled&&this.nearDoor(x,y);paintStyle(this.doorHint,'display',show?'block':'none');paintText(this.doorHint,this.state.guardian?'E · Entrar na caverna':'Entrada protegida');}
    for(const n of WOOD){const el=this.woodNodes.get(n.id);if(el)paintStyle(el,'display',this.state.wood.includes(n.id)?'none':'block');}if(this.woodHint){const n=enabled&&!this.active?this.nearestWood(x,y):undefined;paintStyle(this.woodHint,'display',n?'block':'none');if(n){paintPosition(this.woodHint,n.x,n.y-24);paintText(this.woodHint,'E · Recolher madeira');}}if(!this.active||!this.hint)return;this.refreshGates();this.refreshNodes();const exit=distance(x,y,EXIT)<=65;const n=this.nearest(x,y);paintStyle(this.hint,'display',exit||n?'block':'none');if(exit||n){const p=exit?EXIT:n!;paintPosition(this.hint,p.x,p.y-22);paintText(this.hint,exit?'E · Sair':`E · Minerar ${n!.item.name} (${this.hits.get(n!.id)??0}/3)`);}
  }
  interactInside(x:number,y:number):'exit'|'handled' {
    this.sync();if(!this.active)return 'handled';if(distance(x,y,EXIT)<=65)return 'exit';const n=this.nearest(x,y);if(!n)return 'handled';
    if(!this.wallet.isGuest()){this.flash('Mineração na nuvem ainda indisponível.');return 'handled';}
    if(this.state.stage<2||!this.count(FORGE_ITEMS.pickaxe)){this.flash('Você precisa da picareta de Brann e da missão da guilda.');return 'handled';}
    const now=performance.now();if(now-this.lastMine<240)return 'handled';this.lastMine=now;
    const count=(this.hits.get(n.id)??0)+1;this.hits.set(n.id,count);const el=this.nodes.get(n.id);if(el)this.strike(el,n.x,n.y,count>=3);
    if(count<3){this.refreshNodes();return 'handled';}
    this.wallet.grant(n.item,1);this.state.mined.push(n.id);this.hits.delete(n.id);this.save();this.refreshNodes();this.wallet.pickup();if(this.inside)this.drop(this.inside,x,y,n.item);return 'handled';
  }
  leave():Point|null {const p=this.outside;this.inside?.remove();this.inside=null;this.hint=null;this.nodes.clear();this.gateNodes.clear();this.lastValid=null;this.hits.clear();for(const drop of this.drops)drop.remove();this.drops.clear();this.camera?.classList.remove('guild-interior','cave-interior');if(this.camera?.parentElement)this.camera.parentElement.style.background=this.oldBackground;this.camera=null;this.outside=null;if(this.notice)this.notice.style.display='none';return p;}
  destroy():void {this.cloudGeneration++;this.cloudBusy=false;this.cloudReady=false;this.key='';this.closeTrade();this.tradeWorld=null;this.tradeHint=null;this.leave();this.noticeAnimation?.cancel();this.notice?.remove();this.exterior?.remove();this.notice=null;this.exterior=null;this.doorHint=null;this.woodHint=null;this.woodNodes.clear();this.outsideLayer=null;}
}
