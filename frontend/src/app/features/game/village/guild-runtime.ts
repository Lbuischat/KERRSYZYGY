import type { Point } from './village-npcs';
import { mountObservatoryPanel } from './observatory-panel';
import type { ObservatoryAccess } from '../../../services/backend/backend-read.service';
import type { InventoryItem } from '../hud/inventory/inventory-item.model';

// O interior usa coordenadas válidas do mundo, mas não compartilha a cena exterior.
export const GUILD_ROOM = { x: 128, y: 128, w: 1024, h: 704 } as const;
export const GUILD_DOOR = { x: 1072, y: 900 } as const;
export const CITY_HALL_DOOR = { x: 1096, y: 318 } as const;
export const SIRIUS_DOOR = { x: 364, y: 260 } as const;
const BOOKS = [
 {title:'Crônicas do Rio Partido',body:'Os primeiros viajantes de Aster encontraram um rio que dividia os campos. Aprenderam a guardar energia para atravessá-lo. Hoje, o dash (Q) permite cruzar a água; cuide da sua stamina antes de saltar.'},
 {title:'Registro dos Ferreiros de Aster',body:'Brann aprendeu com os mestres a unir ferro, madeira e cristais. A primeira forja pede três minérios, duas madeiras dos troncos caídos e um fragmento de Órion. A picareta é entregue após aceitar a missão no mural.'},
 {title:'Bestiário dos Slimes',body:'Os slimes se concentram ao sul, longe das casas. Eles percebem viajantes antes de atacar. Mantenha distância, use o botão direito para disparar e a esquiva (F) para evitar contato.'},
 {title:'Guia de Mineração de Órion',body:'O Guardião protege a entrada. Seu golpe deixa um aviso no chão: afaste-se antes do impacto. Use a picareta e pressione E três vezes junto ao minério. As galerias mais profundas abrem nos níveis 3, 5 e 8.'},
 {title:'Notas sobre Concentração e Ritmo',body:'Uma jornada não se mede só pela distância percorrida. Escolha uma tarefa real, concentre-se nela e descanse entre sessões. Na guilda, suas tarefas pessoais e as missões do mundo caminham lado a lado.'}
] as const;
interface PersonalQuest {name:string;details:string;mode:string;dueDate?:string;}

const local = (x: number, y: number): Point => ({ x: GUILD_ROOM.x + x * 2, y: GUILD_ROOM.y + y * 2 });
const bounds = { left: 24, right: 488, top: 94, bottom: 330 };
const furniture = [
  [35,94,57,35], [104,94,57,35], [181,96,150,43], [382,94,90,40],
  [51,179,96,46], [365,179,96,46], [51,261,96,46], [365,261,96,46]
].map(([x,y,w,h]) => ({ ...local(x,y), w:w*2, h:h*2 }));

interface Station { at: Point; name: string; lines: readonly string[]; }
const stations: readonly Station[] = [
  {at: local(256,155), name: 'Lyra · Líder da guilda', lines: [
    'Bem-vindo ao salão de Aster! Aqui, até as menores conquistas têm lugar entre as estrelas.',
    'O quadro reúne desafios. Uma missão bem feita vale mais que dez abandonadas.',
    'Sente-se, recupere o fôlego. O universo pode esperar alguns minutos.' ]},
  {at: local(427,150), name: 'Quadro de missões', lines: [
    'Recado de Lyra: uma tarefa por vez. Consulte o painel de missões do HUD para acompanhar seus objetivos.',
    'Aviso de Orion: cuidado com os slimes ao sul. Os viajantes devem retornar antes de escurecer.',
    'Recado de Brann: quem pegou meu martelo, por favor devolva. Não é uma missão opcional.' ]},
  {at: local(99,145), name: 'Arquivo de Aster', lines: [
    'Registro 01: Aster nasceu quando viajantes guiados pelas mesmas estrelas decidiram ficar.',
    'Registro 02: um fragmento luminoso foi encontrado na região. Hoje ele adorna a fonte da vila.' ]}
];
// Coordenadas na arte de 512 × 352 (a escala no mundo é 2).
const cityFurniture = [
  [[183,111,146,36],[38,92,111,38],[364,92,106,38],[24,164,145,8],[343,164,145,8],
   [39,200,113,30],[360,200,110,30],[45,242,98,14],[368,242,45,14],[29,290,22,22],[424,271,53,48],[164,300,5,30],[343,300,5,30]],
  [[187,113,138,40],[37,90,120,55],[359,90,114,55],[24,172,145,8],[343,172,145,8],
   [39,213,112,33],[360,211,110,34],[50,255,91,12],[369,255,88,12],[32,285,22,22],[424,271,53,48],[164,300,5,30],[343,300,5,30],[173,86,5,91],[334,86,5,91]]
].map(floor=>floor.map(([x,y,w,h])=>({...local(x,y),w:w*2,h:h*2})));
// Mesmas coordenadas e escala dos interiores existentes.
const siriusFurniture = [[38,94,110,47],[364,94,110,47],[195,98,122,53],[50,205,100,37],[370,205,90,54]]
  .map(([x,y,w,h])=>({...local(x,y),w:w*2,h:h*2}));
const SIRIUS_STATION:Station={at:local(145,174),name:'Sirius · Astrônomo',lines:[
  'Bem-vindo ao meu observatório. As estrelas têm histórias que nenhum viajante poderia inventar.',
  'O telescópio revelará descobertas reais do universo. Uma nova observação a cada hora, por 50 créditos.',
  'Enquanto preparo as lentes, fique à vontade para explorar a casa.'
]};
const TELESCOPE:Station={at:local(256,174),name:'Telescópio astral',lines:[]};
const SKY_ARCHIVE:Station={at:local(410,164),name:'Mapas celestes',lines:[
  'Mapas, desenhos e anotações de Sirius. Cada observação começa com uma pergunta.',
  'O observatório será conectado ao acervo astronômico da NASA.'
]};
const siriusStations:readonly Station[]=[SIRIUS_STATION,TELESCOPE,SKY_ARCHIVE];
const cityStations:readonly (readonly Station[])[]=[
 [
  {at:local(256,166),name:'Íris · Atendimento',lines:['Bem-vindo à Prefeitura de Aster! Posso orientar você sobre a vila.','Os registros ficam na sala da esquerda e os avisos na sala da direita. O prefeito atende no andar superior.','Use a escada no canto direito para subir. Não precisa marcar horário.']},
  {at:local(95,279),name:'Registros municipais',lines:['Registro de Aster: a vila abriga a guilda, o ferreiro, a praça e a Fazenda Astral.','Cada viajante tem uma história. Seu progresso é a sua própria constelação.']},
  {at:local(415,190),name:'Sala de atendimento',lines:['Aviso municipal: o caminho ao sul leva à Fazenda Astral.','O Guardião protege a entrada de Órion. Não atravesse o rio sem stamina.']}
 ],[
  {at:local(256,169),name:'Orion · Prefeito',lines:['Ah, um visitante! Sente-se. Aster cresce a cada pequena conquista dos viajantes.','A guilda organiza os desafios; a fazenda nos alimenta. Meu trabalho é fazer tudo isso coexistir.','Alguns viajantes falam de um portal antigo chamado Kerr. Por enquanto, é só uma lenda.']},
  {at:local(95,193),name:'Sala de reuniões',lines:['A próxima reunião tratará das estradas e dos jardins.','Aster não precisa crescer depressa. Precisa crescer bem.']},
  {at:local(415,193),name:'Arquivo do prefeito',lines:['Projeto municipal: proteger o rio e registrar as descobertas nas ruínas.','Os registros antigos citam um portal de Kerr, mas ninguém sabe onde ele leva.']}
 ]
];
const STAIRS=local(406,295);
const BAR:Station={at:local(99,316),name:'Balcão de lanches',lines:[
  'Missão longa? Leve uma sopa de slime. Funciona melhor do que parece!',
  'Bolo astral feito com ovos de Sirius, leite e Crimson Jewel. Fresquinho!',
  'Aventureiro com fome luta mal. Escolha algo antes de sair.'
]};
const foodArt=(art:string):string=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">${art}</svg>`);
const cake=(frost:string,berry:string)=>foodArt(`<path d="M4 12H28V27H4Z" fill="#b98353" stroke="#523c42" stroke-width="2"/><path d="M4 12H28V17H4ZM4 22H28V25H4Z" fill="${frost}"/><path d="M5 9H27V13H5Z" fill="#f4dec2"/><path d="M12 5H20V10H12Z" fill="${berry}"/><path d="M15 3H18V6H15Z" fill="#75985c"/>`);
const bowl=(fill:string,topping:string)=>foodArt(`<path d="M2 15H30L26 25L21 29H11L6 25Z" fill="#78628e" stroke="#30293f" stroke-width="2"/><path d="M4 13H28V18H4Z" fill="${fill}"/><path d="M9 12H14V15H9ZM20 13H25V16H20Z" fill="${topping}"/><path d="M11 4V9M21 2V8" stroke="#dec9d8" stroke-width="2"/>`);
const cup=(fill:string,top:string)=>foodArt(`<path d="M7 8H24V26L21 29H10L7 26Z" fill="#b6a7c4" stroke="#3e3049" stroke-width="2"/><path d="M9 11H22V23H9Z" fill="${fill}"/><path d="M24 12H29V21H24" fill="none" stroke="#b6a7c4" stroke-width="3"/><path d="M9 8H22V11H9Z" fill="${top}"/><path d="M16 2L13 8" stroke="#eed5a4" stroke-width="2"/>`);
const cookie=foodArt('<path d="M7 5H24L29 11V23L23 29H9L3 23V11Z" fill="#bf8a53" stroke="#63464a" stroke-width="2"/><path d="M15 8H18V14H24V17H18V24H15V17H9V14H15Z" fill="#f6df98"/><path d="M7 9H10V12H7ZM22 22H25V25H22Z" fill="#744b48"/>');
const chocolate=foodArt('<path d="M7 3H25V29H7Z" fill="#795043" stroke="#342a38" stroke-width="2"/><path d="M9 5H23V18H9Z" fill="#533638"/><path d="M16 5V18M9 11H23" stroke="#9c6c55" stroke-width="2"/><path d="M7 19H25V29H7Z" fill="#8662a3"/><path d="M16 20L20 24L16 28L12 24Z" fill="#f1d58a"/>');
type FoodPower=Pick<InventoryItem,'buff'|'effect'>;
const dish=(id:string,name:string,description:string,price:number,icon:string,power:FoodPower,rarity:InventoryItem['rarity']='common')=>({
  price,item:{id:`guild-${id}`,name,description,category:'items' as const,quantity:0,usable:true,maxStack:99,rarity,icon,...power}
});
const BAR_WALLET_ITEMS:readonly {item:InventoryItem;price:number}[]=[
  dish('astral-cake','Bolo Astral','Ovos, leite e Crimson Jewel. Recupera 25 HP.',120,cake('#e7c4ee','#c95565'),{buff:{type:'health',value:25}},'uncommon'),
  dish('berry-tart','Torta de Crimson Jewel','Recupera 15 HP e regenera 2 HP/s por 8s.',135,cake('#c15a75','#f28a94'),{effect:{type:'dualRestore',health:15,stamina:0},buff:{type:'health',value:2,duration:8}},'uncommon'),
  dish('adventurer-omelette','Omelete do Aventureiro','Ovos de Sirius e ervas. Recupera 18 stamina.',85,bowl('#e8bd62','#7ca15c'),{buff:{type:'stamina',value:18}}),
  dish('rustic-toast','Torrada da Nebulosa','Pão da Aurora com mel. Recupera 15 HP e 8 stamina.',80,cake('#daa75a','#eec16d'),{effect:{type:'dualRestore',health:15,stamina:8}}),
  dish('slime-soup','Sopa de Slime','Gel de slime preparado com ervas. +20 stamina e +4 defesa por 12s.',140,bowl('#6cbf80','#d9efa1'),{effect:{type:'dualRestore',health:0,stamina:20},buff:{type:'defense',value:4,duration:12}},'uncommon'),
  dish('orion-stew','Ensopado de Órion','Vegetais, ervas e caldo astral. +30 HP e +5 defesa por 15s.',180,bowl('#ab684d','#f2b965'),{effect:{type:'dualRestore',health:30,stamina:0},buff:{type:'defense',value:5,duration:15}},'rare'),
  dish('crimson-nectar','Néctar de Crimson Jewel','Suco natural sem álcool. Recupera 18 HP e 8 stamina.',95,cup('#b64b71','#f19da4'),{effect:{type:'dualRestore',health:18,stamina:8}}),
  dish('nebula-coffee','Café Nebuloso','Café sem álcool. +10% velocidade por 10s.',110,cup('#674137','#d6b48a'),{buff:{type:'speed',value:.10,duration:10}}),
  dish('comet-chocolate','Chocolate de Cometa','Chocolate com mel estelar. +20% dano por 12s.',150,chocolate,{buff:{type:'damage',value:.20,duration:12}},'rare'),
  dish('quasar-cookie','Biscoito de Quasar','Trigo estelar e mel. Reduz gasto de stamina em 15% por 14s.',135,cookie,{buff:{type:'staminaEfficiency',value:.15,duration:14}},'uncommon')
];
interface BarWallet {pending:(id:string)=>boolean;key:()=>string;buy:(item:InventoryItem,price:number)=>Promise<void>;balance:()=>number;spend:(n:number)=>boolean;refund:(n:number)=>void;grant:(item:InventoryItem)=>void;pickup:()=>void;}
interface VisitStop extends Point {scene:'inside'|'outside';wait:number;}
const inside=(x:number,y:number,wait=0):VisitStop=>({...local(x,y),scene:'inside',wait});
const outside=(x:number,y:number,wait=0):VisitStop=>({x,y,scene:'outside',wait});
const VISITORS=[
 {name:'Vesper',role:'Cartógrafa',sprite:'nova',filter:'hue-rotate(48deg)',lines:['O mapa é pequeno até você começar a prestar atenção nos detalhes.','Eu faço uma pausa no salão antes de explorar a praça.','Se descobrir uma passagem secreta, me conte!'],route:[inside(256,315),inside(256,239),inside(185,239,8),inside(256,239),inside(256,315),outside(1072,920),outside(865,925),outside(865,575,7),outside(865,925),outside(1072,920)]},
 {name:'Caelum',role:'Aventureiro',sprite:'dorian',filter:'hue-rotate(140deg)',lines:['Uma sopa de slime e um pouco de descanso. Eis meu plano perfeito.','Hoje fui à praça. Amanhã talvez atravesse o rio.','Eu vim pela aventura, mas fiquei pelo pão.'],route:[outside(1072,920),outside(865,925),outside(865,610,6),outside(865,925),outside(1072,920),inside(256,315),inside(256,239),inside(338,239,10),inside(256,239),inside(256,315)]}
] as const;
interface Visitor {index:number;x:number;y:number;scene:'inside'|'outside';wait:number;phase:number;direction:number;line:number;talk:number;node:HTMLDivElement|null;hint:HTMLDivElement|null;}
const EXIT = local(256,315);
const SPAWN = local(256,286);
const ASSETS = '/assets/village/';
// Evita mutações repetidas no DOM mantendo o estado visual atual como referência.
const paintText=(el:HTMLElement,value:string):void=>{if(el.textContent!==value)el.textContent=value;};
const paintStyle=(el:HTMLElement,key:'display'|'left'|'top'|'transform'|'backgroundPosition',value:string):void=>{if(el.style[key]!==value)el.style[key]=value;};

export class GuildRuntime {
  constructor(private readonly tr: (text: string) => string = text => text) {}

  private layer: HTMLDivElement | null = null;
  private camera: HTMLElement | null = null;
  private world: HTMLElement | null = null;
  private originalBackground = '';
  private hint: HTMLDivElement | null = null;
  private message: HTMLDivElement | null = null;
  private name: HTMLDivElement | null = null;
  private text: HTMLDivElement | null = null;
  private activeStation: Station | null = null;
  private lineIndexes = new Map<string, number>();
  private messageTime = 0;
  private lastValid: Point | null = null;
  private outside: Point | null = null;
  questBoard?: () => string;
  questStage?: () => number;
  acceptQuest?: () => void | Promise<void>;
  personalQuests?: () => PersonalQuest[];
  personalMilestones?: () => {label:string;value:number;target:number}[];
  private mode:'guild'|'city'|'sirius'='guild';
  private floor=0;
  private roomArt:HTMLDivElement|null=null;
  private furnishings:HTMLDivElement|null=null;
  barWallet?:BarWallet;
  observatoryAccess?: ObservatoryAccess;
  private observatoryCleanup?: () => void;
  private visitors:Visitor[]=VISITORS.map(v=>({index:0,x:v.route[0].x,y:v.route[0].y,scene:v.route[0].scene,wait:3,phase:0,direction:0,line:0,talk:0,node:null,hint:null}));
  private visitElapsed=0;
  private barMenu(body:HTMLElement,button:(label:string,fn:()=>void)=>HTMLButtonElement):void {
    const doc=body.ownerDocument;const balance=doc.createElement('p');const status=doc.createElement('p');status.setAttribute('role','status');status.style.color='#e8c78f';
    const intro=doc.createElement('p');intro.textContent=this.tr(BAR.lines[Math.floor(Math.random()*BAR.lines.length)]);intro.style.color='#c4afd9';
    const list=doc.createElement('div');body.append(intro,balance,status,list);
    let busy=false;
    const render=()=>{balance.textContent=`Saldo: ${this.barWallet?.balance()??0} créditos · Receitas de aventureiro · Sem álcool`;list.replaceChildren();
      for(const p of BAR_WALLET_ITEMS){const row=doc.createElement('article');Object.assign(row.style,{display:'flex',alignItems:'center',gap:'12px',padding:'8px 0',borderBottom:'1px solid #514764'});
        const img=doc.createElement('img');img.src=p.item.icon??'/assets/berry.png';img.alt='';Object.assign(img.style,{width:'32px',height:'32px',objectFit:'contain',imageRendering:'pixelated'});
        const info=doc.createElement('div');info.style.flex='1';const name=doc.createElement('strong');name.textContent=this.tr(p.item.name);const desc=doc.createElement('div');desc.textContent=this.tr(p.item.description);desc.style.fontSize='12px';info.append(name,desc);
        const buy=button(`${p.price} créditos`,async()=>{const wallet=this.barWallet;if(busy||!wallet)return;const key=wallet.key();busy=true;render();try{await wallet.buy(p.item,p.price);if(wallet.key()===key&&status.isConnected){status.textContent=`+1 ${p.item.name} · Adicionado ao inventário`;wallet.pickup();}}catch(error){if(wallet.key()===key&&status.isConnected)status.textContent=error instanceof Error?this.tr(error.message):this.tr('Compra não concluída.');}finally{busy=false;if(status.isConnected)render();}});buy.disabled=busy||!this.barWallet||(this.barWallet.balance()<p.price&&!this.barWallet.pending(p.item.id));buy.style.opacity=buy.disabled?'.5':'1';row.append(img,info,buy);list.append(row);
      }};render();
  }
  private visitorNode(i:number,parent:HTMLElement):void {
    const a=this.visitors[i];if(a.node?.parentElement===parent)return;a.node?.remove();const doc=parent.ownerDocument;const node=doc.createElement('div');Object.assign(node.style,{position:'absolute',left:'0',top:'0',width:'40px',height:'48px',zIndex:'5',pointerEvents:'none'});const sprite=doc.createElement('div');Object.assign(sprite.style,{width:'40px',height:'48px',backgroundImage:`url(${ASSETS}${VISITORS[i].sprite}.png)`,backgroundSize:'120px 192px',imageRendering:'pixelated',filter:VISITORS[i].filter});const hint=doc.createElement('div');Object.assign(hint.style,{position:'absolute',left:'50%',bottom:'49px',transform:'translateX(-50%)',background:'#242036',border:'1px solid #a99bd7',borderRadius:'5px',color:'#f5eaff',font:'12px system-ui',padding:'5px 8px',width:'max-content',maxWidth:'210px',display:'none'});node.append(sprite,hint);parent.append(node);a.node=node;a.hint=hint;
  }
  updateVisitors(dt:number,px:number,py:number,exterior:HTMLElement):void {
    this.visitElapsed+=dt;const paint=this.visitElapsed>=.05;if(paint)this.visitElapsed=0;
    const current=this.active?(this.mode==='guild'?'inside':'city'):'outside';
    this.visitors.forEach((a,i)=>{const route=VISITORS[i].route;const dist=current===a.scene?Math.hypot(px-a.x,py-a.y):Infinity;let moving=false;
      a.talk=Math.max(0,a.talk-dt);if(dist>100)a.talk=0;
      if(dist<=80||a.talk>0){if(dist<=80){const dx=px-a.x,dy=py-a.y;a.direction=Math.abs(dx)>Math.abs(dy)?(dx>0?2:3):(dy>0?0:1);}}
      else if(a.wait>0)a.wait=Math.max(0,a.wait-dt);
      else {const next=route[(a.index+1)%route.length];if(next.scene!==a.scene){a.scene=next.scene;a.x=next.x;a.y=next.y;a.index=(a.index+1)%route.length;a.wait=next.wait;}
        else {const dx=next.x-a.x,dy=next.y-a.y,len=Math.hypot(dx,dy);if(len<=Math.max(.5,52*dt)){a.x=next.x;a.y=next.y;a.index=(a.index+1)%route.length;a.wait=next.wait;}else{a.x+=dx/len*52*dt;a.y+=dy/len*52*dt;a.direction=Math.abs(dx)>Math.abs(dy)?(dx>0?2:3):(dy>0?0:1);a.phase+=dt*7;moving=true;}}}
      if(!paint)return;const parent=a.scene==='inside'?this.layer:exterior;const visible=current===a.scene&&!!parent&&Math.hypot(px-a.x,py-a.y)<1000;if(!visible||!parent){if(a.node)paintStyle(a.node,'display','none');return;}this.visitorNode(i,parent);const node=a.node!;paintStyle(node,'display','block');paintStyle(node,'transform',`translate(${Math.round(a.x-20)}px,${Math.round(a.y-24)}px)`);const sprite=node.firstElementChild as HTMLElement;paintStyle(sprite,'backgroundPosition',`${-(moving?1+Math.floor(a.phase)%2:0)*40}px ${-a.direction*48}px`);
      if(a.hint){paintText(a.hint,a.talk>0?`${VISITORS[i].name}: ${this.tr(VISITORS[i].lines[(a.line+VISITORS[i].lines.length-1)%VISITORS[i].lines.length])}`:`E · ${VISITORS[i].name}`);if(a.hint.classList.contains('ks-context-hint')!==(a.talk<=0))a.hint.classList.toggle('ks-context-hint',a.talk<=0);paintStyle(a.hint,'display',a.talk>0||dist<=64?'block':'none');}
    });
  }
  visitorDistance(px:number,py:number):number {const scene=this.active?(this.mode==='guild'?'inside':'city'):'outside';return Math.min(Infinity,...this.visitors.filter(a=>a.scene===scene).map(a=>{const d=Math.hypot(px-a.x,py-a.y);return d<=64?d:Infinity;}));}
  interactVisitor(px:number,py:number):boolean {const scene=this.active?(this.mode==='guild'?'inside':'city'):'outside';let best=-1,dist=64;this.visitors.forEach((a,i)=>{const d=Math.hypot(px-a.x,py-a.y);if(a.scene===scene&&d<=dist){best=i;dist=d;}});if(best<0)return false;const a=this.visitors[best];a.line=(a.line+1)%VISITORS[best].lines.length;a.talk=7;return true;}
  destroyVisitors():void {for(const a of this.visitors){a.node?.remove();a.node=null;a.hint=null;a.talk=0;}}

  private panel:HTMLDivElement|null=null;
  private panelReturnFocus:HTMLElement|null=null;
  get modalOpen():boolean{return this.panel!==null;}
  private closePanel():void {this.observatoryCleanup?.();this.observatoryCleanup=undefined;this.panel?.remove();this.panel=null;this.panelReturnFocus?.focus();this.panelReturnFocus=null;}
  private openPanel(title:string,kind:'board'|'books'|'bar'|'observatory'):void {
    if(!this.world)return;this.closeDialogue();this.closePanel();const doc=this.world.ownerDocument;
    this.panelReturnFocus=doc.activeElement instanceof HTMLElement?doc.activeElement:null;
    const overlay=doc.createElement('div');overlay.className='aster-fountain-overlay ks-guild-panel';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',title);
    Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'99999',display:'grid',placeItems:'center',padding:'18px',background:'rgba(9,8,22,.8)',pointerEvents:'auto'});
    for(const event of ['mousedown','mouseup','click'])overlay.addEventListener(event,e=>e.stopPropagation());
    overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();this.closePanel();}});
    const card=doc.createElement('section');Object.assign(card.style,{boxSizing:'border-box',width:'min(620px,100%)',maxHeight:'88vh',overflow:'auto',padding:'22px',background:'#201b32',border:'1px solid #a897c9',borderRadius:'14px',color:'#eee6fa',font:'14px/1.55 system-ui,sans-serif'});
    const heading=doc.createElement('h2');heading.textContent='✦ '+title;Object.assign(heading.style,{font:'bold 23px Georgia,serif',color:'#dac5ff',margin:'0 0 12px'});card.append(heading);
    const button=(label:string,fn:()=>void)=>{const b=doc.createElement('button');b.type='button';b.textContent=label;Object.assign(b.style,{background:'#51416f',border:'1px solid #a897c9',borderRadius:'7px',padding:'9px 13px',margin:'4px',color:'#fff',cursor:'pointer',font:'bold 12px system-ui'});b.addEventListener('click',fn);return b;};
    const close=button('Fechar · Esc',()=>this.closePanel());card.append(close);
    const body=doc.createElement('div');
    const add=(title:string,description:string)=>{const section=doc.createElement('article');Object.assign(section.style,{border:'1px solid #514764',background:'#191629',padding:'12px',borderRadius:'9px',margin:'10px 0'});const h=doc.createElement('strong');h.textContent=title;h.style.color='#e4d2ff';const text=doc.createElement('p');text.textContent=description;Object.assign(text.style,{whiteSpace:'pre-wrap',margin:'8px 0',color:'#cdc2df'});section.append(h,text);body.append(section);return section;};
    if(kind==='board'){
      const nav=doc.createElement('div');card.append(nav);
      const render=(personal:boolean)=>{body.replaceChildren();if(personal){const quests=this.personalQuests?.()??[];if(!quests.length)add('Sem missões pendentes','Crie suas missões pessoais pelo painel de missões do HUD.');for(const q of quests)add(q.name,`${q.mode==='focus'?'FOCUS':'NORMAL'}${q.dueDate?' · Prazo: '+q.dueDate:''}\n${q.details||'Sem descrição.'}`);return;}
        const stage=this.questStage?.()??0;const box=add('O Despertar da Forja · '+(['Disponível','Aceita','Em andamento','Concluída'][stage]??'Disponível'),(this.questBoard?.()??'')+'\nRecompensa: Espada de Aster, Catalisador, 50 XP, 100 créditos e 25 Shop XP.');if(stage===0)box.append(button('Aceitar missão',async()=>{await this.acceptQuest?.();render(false);}));};
      const milestones=()=>{body.replaceChildren();for(const item of this.personalMilestones?.()??[]) add(this.tr(item.label),`${item.value} / ${item.target} · ${item.value>=item.target?this.tr('Conquista registrada'):this.tr('Em progresso')}`);};
      nav.append(button('Missões do jogo',()=>render(false)),button('Minhas missões pendentes',()=>render(true)),button(this.tr('Conquistas pessoais'),milestones));render(false);
    }else if(kind==='bar'){this.barMenu(body,button);}
    else if(kind==='observatory'){
      this.observatoryCleanup=mountObservatoryPanel(body,this.observatoryAccess,()=>this.barWallet?.balance()??0);
    }
    else{const list=doc.createElement('div');const read=doc.createElement('div');body.append(list,read);for(const book of BOOKS){list.append(button(this.tr(book.title),()=>{read.replaceChildren();const h=doc.createElement('h3');h.textContent=this.tr(book.title);h.style.color='#e3cfff';const p=doc.createElement('p');p.textContent=this.tr(book.body);read.append(h,p);read.scrollIntoView({block:'nearest'});}));}const note=doc.createElement('p');note.textContent='Selecione um livro para abrir suas páginas.';read.append(note);}
    card.append(body);overlay.append(card);this.world.append(overlay);this.panel=overlay;close.focus();
  }
  get active(): boolean { return this.layer !== null; }
  get returnPosition(): Point | null { return this.outside; }

  enter(camera: HTMLElement, previous: Point, size: number, mode:'guild'|'city'|'sirius'='guild'): Point {
    this.leave();this.mode=mode;
    const doc = camera.ownerDocument;
    this.camera = camera; this.world = camera.parentElement;
    this.outside = { ...previous };
    if (this.world) { this.originalBackground = this.world.style.background; this.world.style.background = '#171525'; }
    const layer = doc.createElement('div'); layer.id = 'guild-interior-layer';
    Object.assign(layer.style, { position:'absolute', inset:'0', background:'#171525', zIndex:'4', pointerEvents:'none' });
    this.floor=0;
    const room=doc.createElement('div');room.setAttribute('role','img');room.setAttribute('aria-label',this.mode==='sirius'?'Observatório de Sirius':this.mode==='city'?'Prefeitura de Aster':'Salão da Guilda de Aster');
    Object.assign(room.style,{position:'absolute',left:`${GUILD_ROOM.x}px`,top:`${GUILD_ROOM.y}px`,width:`${GUILD_ROOM.w}px`,height:`${GUILD_ROOM.h}px`,backgroundRepeat:'no-repeat',imageRendering:'pixelated'});
    layer.append(room);this.roomArt=room;
    const fixtures=doc.createElement('div');layer.append(fixtures);this.furnishings=fixtures;this.renderFloor();
    const hint = doc.createElement('div'); hint.classList.add('ks-context-hint'); Object.assign(hint.style,{position:'absolute',transform:'translate(-50%,-100%)',padding:'5px 9px',font:'bold 12px sans-serif',background:'#242036',color:'#f5eaff',border:'1px solid #a99bd7',borderRadius:'5px',display:'none',zIndex:'2'}); layer.appendChild(hint);
    const message = doc.createElement('div'); message.setAttribute('role','status'); message.setAttribute('aria-live','polite');
    Object.assign(message.style,{position:'absolute',zIndex:'3',width:'260px',maxWidth:'72vw',boxSizing:'border-box',transform:'translate(-50%,-100%)',padding:'12px',border:'1px solid #aa9bd6',borderRadius:'8px',background:'#201c32',color:'#f0ecfa',font:'13px/1.4 sans-serif',display:'none'});
    const name = doc.createElement('div'); Object.assign(name.style,{color:'#d0b9ff',fontWeight:'bold',marginBottom:'5px'}); const text = doc.createElement('div'); const next = doc.createElement('div'); next.textContent=this.tr('E · Interagir novamente'); Object.assign(next.style,{fontSize:'10px',color:'#ac9dc6',marginTop:'6px'}); message.append(name,text,next); layer.appendChild(message);
    camera.appendChild(layer); camera.classList.add('guild-interior');
    this.layer=layer; this.hint=hint; this.message=message; this.name=name; this.text=text;
    this.lastValid = { x: SPAWN.x-size/2, y: SPAWN.y-size/2 };
    return this.lastValid;
  }
  private renderFloor():void {
    if(!this.roomArt||!this.furnishings)return;const city=this.mode==='city',doc=this.furnishings.ownerDocument;
    this.roomArt.style.backgroundImage=`url(${ASSETS}${this.mode==='sirius'?'sirius-interior':city?'prefeitura-interior':'guilda-interior'}.png)`;
    this.roomArt.style.backgroundSize=city?'1024px 1408px':'1024px 704px';this.roomArt.style.backgroundPosition=`0 ${city?-704*this.floor:0}px`;
    this.furnishings.replaceChildren();
    const sprite=(id:string,x:number,y:number,filter='')=>{const node=doc.createElement('div'),p=local(x,y);Object.assign(node.style,{position:'absolute',left:`${p.x-20}px`,top:`${p.y-24}px`,width:'40px',height:'48px',backgroundImage:`url(${ASSETS}${id}.png)`,backgroundSize:'120px 192px',imageRendering:'pixelated',filter});this.furnishings!.append(node);};
    const label=(text:string,x:number,y:number)=>{const node=doc.createElement('div'),p=local(x,y);node.textContent=text;Object.assign(node.style,{position:'absolute',left:`${p.x}px`,top:`${p.y}px`,transform:'translate(-50%,-50%)',font:'bold 12px monospace',padding:'4px 8px',color:'#f0dfbc',background:'#342b42',border:'1px solid #9a85ac',whiteSpace:'nowrap'});this.furnishings!.append(node);};
    if(this.mode==='sirius'){sprite('sirius',145,174);label('OBSERVATÓRIO DE SIRIUS',256,18);label('TELESCÓPIO',256,91);label('MAPAS CELESTES',420,83);label('SAÍDA · E',256,345);}
    else if(!city){sprite('lyra',256,87);sprite('elara',99,247,'hue-rotate(85deg)');label('GUILDA DE ASTER',256,18);label('ARQUIVO',98,66);label('MISSÕES',427,72);label('CANTINA · E',99,256);label('SAÍDA · E',256,345);}
    else if(this.floor===0){sprite('mira',256,100,'hue-rotate(30deg)');label('PREFEITURA · TÉRREO',256,18);label('RECEPÇÃO',256,94);label('REGISTROS',96,156);label('ATENDIMENTO',414,156);label('ESCADA ↑',450,265);label('SAÍDA · E',256,345);}
    else{sprite('orion',256,100);label('PREFEITURA · 2º ANDAR',256,18);label('GABINETE DE ORION',256,94);label('REUNIÕES',96,164);label('ARQUIVO',414,164);label('ESCADA ↓',450,265);}
  }
  nearStairs(px:number,py:number):boolean {return this.mode==='city'&&Math.hypot(px-STAIRS.x,py-STAIRS.y)<=62;}
  changeFloor(px:number,py:number,size:number):Point|null {
    if(!this.active||this.modalOpen||!this.nearStairs(px,py))return null;this.closeDialogue();this.floor=this.floor===0?1:0;this.renderFloor();const p=local(362,295);this.lastValid={x:p.x-size/2,y:p.y-size/2};return this.lastValid;
  }
  nearCityDoor(px:number,py:number):boolean{return Math.hypot(px-CITY_HALL_DOOR.x,py-CITY_HALL_DOOR.y)<=62;}
  nearSiriusDoor(px:number,py:number):boolean{return Math.hypot(px-SIRIUS_DOOR.x,py-SIRIUS_DOOR.y)<=58;}
  nearDoor(px: number, py: number): boolean { return this.nearSiriusDoor(px,py)||this.nearCityDoor(px,py)||Math.hypot(px-GUILD_DOOR.x,py-GUILD_DOOR.y) <= 62; }
  nearExit(px: number, py: number): boolean { return !(this.mode==='city'&&this.floor===1)&&Math.hypot(px-EXIT.x,py-EXIT.y) <= 58; }
  resolve(x: number,y: number,size: number): Point {
    const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(max,v));
    const p = {x:clamp(x,GUILD_ROOM.x+bounds.left*2,GUILD_ROOM.x+bounds.right*2-size),y:clamp(y,GUILD_ROOM.y+bounds.top*2,GUILD_ROOM.y+bounds.bottom*2-size)};
    const hits = (a:Point) => (this.mode==='sirius'?siriusFurniture:this.mode==='city'?cityFurniture[this.floor]:furniture).some(b=>a.x < b.x+b.w && a.x+size>b.x && a.y<b.y+b.h && a.y+size>b.y);
    const prev=this.lastValid;
    if (!hits(p)) this.lastValid=p;
    else if (prev && !hits({x:p.x,y:prev.y})) this.lastValid={x:p.x,y:prev.y};
    else if (prev && !hits({x:prev.x,y:p.y})) this.lastValid={x:prev.x,y:p.y};
    else if (!prev) this.lastValid={x:SPAWN.x-size/2,y:SPAWN.y-size/2};
    return this.lastValid!;
  }
  private station(px:number,py:number): Station | null {
    const all=this.mode==='sirius'?siriusStations:this.mode==='city'?cityStations[this.floor]:[...stations,BAR];return [...all].sort((a,b)=>Math.hypot(px-a.at.x,py-a.at.y)-Math.hypot(px-b.at.x,py-b.at.y)).find(s=>Math.hypot(px-s.at.x,py-s.at.y)<=64)??null;
  }
  update(dt:number,px:number,py:number):void {
    if (!this.hint) return;if(this.modalOpen){paintStyle(this.hint,'display','none');return;}
    if (this.activeStation) {
      this.messageTime-=dt;
      if(this.messageTime<=0 || Math.hypot(px-this.activeStation.at.x,py-this.activeStation.at.y)>100) this.closeDialogue();
    }
    const s=this.station(px,py); const exit=this.nearExit(px,py);
    const stairs=this.nearStairs(px,py);const target=exit?EXIT:stairs?STAIRS:s?.at;
    if (!target || this.activeStation) {paintStyle(this.hint,'display','none');return;}
    paintText(this.hint,exit?'E · Sair':stairs?(this.floor===0?'E · Subir':'E · Descer'):`E · ${s!.name.split(' · ')[0]}`);
    paintStyle(this.hint,'left',`${target.x}px`);paintStyle(this.hint,'top',`${target.y-24}px`);paintStyle(this.hint,'display','block');
  }
  interact(px:number,py:number):void {
    const s=this.station(px,py); if(this.modalOpen)return;if(this.visitorDistance(px,py)<(s?Math.hypot(px-s.at.x,py-s.at.y):Infinity)&&this.interactVisitor(px,py))return;if(!s||!this.message||!this.name||!this.text)return;
    if(s===TELESCOPE){this.openPanel('Observatório astral','observatory');return;}
    if(s===BAR){this.openPanel('Cantina da Nebulosa','bar');return;}
    if(s.name==='Quadro de missões'){this.openPanel('Mural de missões','board');return;}
    if(s.name==='Arquivo de Aster'){this.openPanel('Biblioteca de Aster','books');return;}
    const i=this.lineIndexes.get(s.name)??0;this.name.textContent=this.tr(s.name);this.text.textContent=this.tr((s.name==='Quadro de missões'?this.questBoard?.():undefined)??s.lines[i]);this.lineIndexes.set(s.name,(i+1)%s.lines.length);this.activeStation=s;this.messageTime=10;
    this.message.style.left=`${Math.max(GUILD_ROOM.x+145,Math.min(GUILD_ROOM.x+GUILD_ROOM.w-145,s.at.x))}px`;this.message.style.top=`${s.at.y-30}px`;this.message.style.display='block';
  }
  closeDialogue():void { this.closePanel();this.activeStation=null;this.messageTime=0;if(this.message)this.message.style.display='none'; }
  leave():Point|null {
    const previous=this.outside;this.closePanel();this.closeDialogue();this.layer?.remove();this.camera?.classList.remove('guild-interior');if(this.world)this.world.style.background=this.originalBackground;
    this.roomArt=null;this.furnishings=null;this.layer=null;this.camera=null;this.world=null;this.hint=null;this.message=null;this.name=null;this.text=null;this.outside=null;this.lastValid=null;return previous;
  }
}
