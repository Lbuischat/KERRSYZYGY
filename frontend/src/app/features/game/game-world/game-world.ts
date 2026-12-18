import { PersonalQuestRecord, questStats } from '../../tasks/task-panel/task.model';
import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { LanguageService } from '../../../services/language/language.service';
import { gameplayText } from '../../../services/language/gameplay-text';
import { FocusSessionService } from '../../../services/tasks/focus-session';
import { GameSettingsService } from '../settings/settings.service';
import { ItemEffectsRuntimeService } from '../../../services/inventory/item-effects-runtime.service';
import { inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

import {
  Component,
  EventEmitter,
  Inject,
  OnDestroy,
  Output,
  PLATFORM_ID,
  QueryList,
  ViewChild,
  ViewChildren,
  signal
} from '@angular/core';

import { Bush } from '../bush/bush';
import { VillageRuntime, WORLD_CHUNKS } from '../village/village-runtime';
import { GUILD_ROOM } from '../village/guild-runtime';
import { ForgeCloudService } from '../../../services/backend/forge-cloud.service';
import { FarmCloudService } from '../../../services/backend/farm-cloud.service';
import { hasOtherWorldPending } from '../../../services/backend/pending-world-operations';
import { FarmRuntime } from '../village/farm-runtime';
import { ForgeRuntime, CAVE_ROOM } from '../village/forge-runtime';
import { gearFor } from '../hud/inventory/inventory-item.model';
import { FountainRuntime } from '../village/fountain-runtime';
import { FountainCloudService } from '../../../services/backend/fountain-cloud.service';
import { PlayerService } from '../../../services/game-state/player.service';
import { AccountSessionService } from '../../../services/backend/account-session.service';
import { BackendReadService } from '../../../services/backend/backend-read.service';
import { sameEconomy } from '../../../services/backend/shop-cloud-reconciliation';
import { GamePersistenceService } from '../../../services/backend/game-persistence.service';
import { VillageCloudTradeService } from '../../../services/backend/village-cloud-trade.service';
import { Enemy } from '../enemy/enemy';
import { Player } from '../player/player';
import { combatArt, projectileArt, meleeArt, impactArt, meleeFrames } from '../combat/character-combat-art';

import {
  ProjectileService
} from '../projectile/projectile.service';

import {
  GameStateService
} from '../../../services/game-state/game-state.service';

import {
  InventoryService
} from '../../../services/inventory/inventory.service';

import {
  AudioService
} from '../../../services/audio/audio.service';

// Open-Meteo: clima visual de Aster baseado em coordenadas fixas, sem GPS.
type WorldWeatherKind = 'clear' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
interface WorldWeather {
  time: string;
  temperature: number;
  kind: WorldWeatherKind;
  icon: string;
  tint: string;
  drift: string;
  particleOpacity: number;
}

const WEATHER_INTERVAL = 15 * 60 * 1000;
// Um único snapshot público em memória, reutilizado ao reentrar no mapa.
let weatherCache: { snapshot: WorldWeather; expiresAt: number } | null = null;

function readWorldWeather(payload: unknown): WorldWeather {
  if (!payload || typeof payload !== 'object' || !('current' in payload)) {
    throw new Error('Resposta meteorológica inválida.');
  }
  const current = payload.current;
  if (!current || typeof current !== 'object') throw new Error('Clima inválido.');
  const data = current as Record<string, unknown>;
  const number = (key: string): number => {
    const value = data[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Dado meteorológico inválido: ' + key);
    return value;
  };
  const time = data['time'];
  if (typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(time)) throw new Error('Horário inválido.');
  const code = number('weather_code');
  const day = number('is_day');
  if (day !== 0 && day !== 1) throw new Error('Período inválido.');
  const cloud = Math.max(0, Math.min(100, number('cloud_cover')));
  const wind = Math.max(0, number('wind_speed_10m'));
  const precipitation = Math.max(0, number('precipitation'));
  const temperature = number('temperature_2m');
  const night = day === 0;
  let kind: WorldWeatherKind;
  if ([95, 96, 99].includes(code)) kind = 'storm';
  else if ([71, 73, 75, 77, 85, 86].includes(code)) kind = 'snow';
  else if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) kind = 'rain';
  else if ([51, 53, 55, 56, 57].includes(code)) kind = 'drizzle';
  else if ([45, 48].includes(code)) kind = 'fog';
  else if ([1, 2, 3].includes(code)) kind = 'cloud';
  else if (code === 0) kind = 'clear';
  else throw new Error('Código meteorológico desconhecido.');
  const icons: Record<WorldWeatherKind, string> = {
    clear: night ? '☽' : '☀', cloud: '☁', fog: '≋', drizzle: '☂', rain: '☂', snow: '❄', storm: '☂',
  };
  const opacity = Math.min(0.58, (night ? 0.34 : 0) + cloud / 650 + (kind === 'storm' ? 0.08 : 0));
  return {
    time, temperature, kind, icon: icons[kind],
    tint: `rgba(${night ? '13, 22, 65' : '39, 54, 75'}, ${opacity})`,
    particleOpacity: Math.min(0.58, (kind === 'drizzle' ? 0.21 : 0.32) + precipitation / 8),
    drift: `${Math.min(100, 12 + wind * 1.6)}px`,
  };
}

interface EnemySpawn {
  id: string;
  x: number;
  y: number;
  elite: boolean;
  training: boolean;
  guardian?: boolean;
  caveTier?: number;
}

interface EnemyShot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  damage: number;
  lifetime: number;
  volleyId: number | null;
  element: HTMLElement;
}

@Component({
  selector: 'app-game-world',
  standalone: true,
  imports: [GameplayTextPipe, Player, Enemy, Bush],
  templateUrl: './game-world.html',
  styleUrl: './game-world.css'
})
export class GameWorld implements OnDestroy {
  private readonly focusSession = inject(FocusSessionService);
  private readonly settings = inject(GameSettingsService);
  // Clima independente de colisões, atributos e dados salvos.
  readonly weather = signal<WorldWeather | null>(null);
  readonly weatherStale = signal(false);
  readonly weatherParticles = Array.from({ length: 72 }, (_, i) => ({
    x: `${((i * 61 + 13) % 101) * 1.12 - 12}%`,
    duration: `${0.65 + ((i * 17) % 43) / 100}s`,
    delay: `${-((i * 37) % 101) / 100}s`,
    length: `${12 + (i * 7) % 15}px`,
    opacity: 0.36 + ((i * 11) % 45) / 100,
  }));
  readonly weatherDrizzleParticles = this.weatherParticles.slice(0, 32);
  private weatherTimer: ReturnType<typeof setInterval> | null = null;
  private weatherRequest: AbortController | null = null;
  private nextWeatherAttempt = 0;

  get weatherAnimationsEnabled(): boolean {
    return this.settings.graphicsQuality !== 'low' && !this.settings.reduceFlashes && !this.settings.reducedMotion;
  }

  get weatherPaused(): boolean {
    return this.gameStateService.gameplayPaused || this.focusSession.active || this.gameOver();
  }

  private readonly onWeatherVisibility = (): void => {
    if (!document.hidden) void this.refreshWeather();
    else this.saveBeforeHide();
  };

  private startWeather(): void {
    if (weatherCache) {
      this.weather.set(weatherCache.snapshot);
      this.weatherStale.set(Date.now() >= weatherCache.expiresAt);
    }
    void this.refreshWeather();
    this.weatherTimer = setInterval(() => void this.refreshWeather(), WEATHER_INTERVAL);
    document.addEventListener('visibilitychange', this.onWeatherVisibility);
  }

  private async refreshWeather(): Promise<void> {
    if (this.destroyed || this.weatherRequest || document.hidden) return;
    const now = Date.now();
    if (weatherCache && now < weatherCache.expiresAt) {
      this.weather.set(weatherCache.snapshot);
      this.weatherStale.set(false);
      return;
    }
    if (weatherCache) this.weatherStale.set(true);
    if (now < this.nextWeatherAttempt) return;
    this.nextWeatherAttempt = now + WEATHER_INTERVAL;
    const controller = new AbortController();
    this.weatherRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', '-22.90');
      url.searchParams.set('longitude', '-43.17');
      url.searchParams.set('timezone', 'America/Sao_Paulo');
      url.searchParams.set('current', 'temperature_2m,weather_code,precipitation,cloud_cover,wind_speed_10m,is_day');
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
      const snapshot = readWorldWeather(await response.json());
      if (!this.destroyed && !controller.signal.aborted) {
        // Contar a validade desde o início evita perder o próximo tick do intervalo.
        weatherCache = { snapshot, expiresAt: now + WEATHER_INTERVAL };
        this.weather.set(snapshot);
        this.weatherStale.set(false);
      }
    } catch {
      // Mantém o último clima válido; na primeira falha o mapa permanece normal.
      if (!this.destroyed) this.weatherStale.set(true);
    } finally {
      clearTimeout(timeout);
      if (this.weatherRequest === controller) this.weatherRequest = null;
    }
  }

  private restoredCheckpoint = false;
  private lastCheckpoint = 0;
  private lastPickup = 0;
  private lastRemember = -1000;
  private startMusic = ():void => { this.audioService.playMusic('music.world'); window.removeEventListener('pointerdown',this.startMusic); window.removeEventListener('keydown',this.startMusic); };
  private readonly itemEffectsRuntime = inject(ItemEffectsRuntimeService); // SHOP_WORLD_DAMAGE_V1


  // ========================================
  // EVENTOS DO TUTORIAL
  // ========================================

  @Output()
  tutorialBoundary = new EventEmitter<void>();

  @Output()
  playerAttacked = new EventEmitter<void>();

  @Output()
  enemyDefeated = new EventEmitter<void>();

  @Output()
  berryGathered = new EventEmitter<void>();

  // ========================================
  // JOGADOR E INIMIGOS
  // ========================================

  @ViewChild(Player)
  player!: Player;

  @ViewChildren(Enemy)
  enemyComponents!: QueryList<Enemy>;

  private readonly language = inject(LanguageService);
  private readonly village = new VillageRuntime(
    () => this.fountainAccount.storageKey('aster-discovered-regions-v1'),
    text => gameplayText(text, this.language.language()),
  );
  private readonly fountainPlayer = inject(PlayerService);
  private readonly fountainAccount = inject(AccountSessionService);
  private readonly worldOwner = this.fountainAccount.accountId();
  private readonly saveBeforeHide = (): void => {
    if (!this.destroyed && this.fountainAccount.accountId() === this.worldOwner && this.settings.autoSave) this.settings.saveCheckpoint();
  };
  private readonly backendRead = inject(BackendReadService);
  private readonly persistence = inject(GamePersistenceService);
  private readonly villageTrade = inject(VillageCloudTradeService);
  private syncingDiscoveries = false;
  private discoveriesDirty = false;
  private readonly discoveryAbort = new AbortController();

  private async syncVisualDiscoveries(): Promise<void> {
    this.discoveriesDirty = true;
    if (this.syncingDiscoveries || this.destroyed || !isPlatformBrowser(this.platformId)) return;
    const account = this.fountainAccount.accountId(), token = this.fountainAccount.getAccessToken();
    if (!account || !token) return;
    const signal = this.discoveryAbort.signal;
    const current = () => !signal.aborted && this.fountainAccount.accountId() === account && this.fountainAccount.getAccessToken() === token;
    this.syncingDiscoveries = true;
    try {
      // Bounded by discovery events, never by the animation loop.
      while (this.discoveriesDirty && current()) {
        this.discoveriesDirty = false;
        const key = this.fountainAccount.storageKey('aster-discovered-regions-v1');
        const raw: unknown = JSON.parse(localStorage.getItem(key) || '[]');
        const local = (['village','farm'] as const).filter(id => Array.isArray(raw) && raw.includes(id));
        const result = (local.length ? await this.persistence.saveDiscoveries(account,local,signal) : await this.persistence.getDiscoveries(signal)) as {regions?: unknown};
        if (!current()) return;
        if (!Array.isArray(result.regions) || !result.regions.every(id => id === 'village' || id === 'farm')) throw new Error('Invalid visual discoveries.');
        this.village.mergeCloudDiscoveries(result.regions);
      }
    } catch { /* Offline discoveries remain local and are retried on next entry/discovery. */ }
    finally { this.syncingDiscoveries = false; }
  }
  private readonly fountainCloud = inject(FountainCloudService);
  private readonly fountain = new FountainRuntime({
    isGuest: () => this.fountainAccount.isGuest(),
    cloud: {status:()=>this.fountainCloud.status(),offer:()=>this.fountainCloud.offer(),pending:()=>this.fountainCloud.pending()},
    key: () => this.fountainAccount.storageKey('aster-fountain-daily-v1'),
    balance: () => this.fountainPlayer.shopXp(),
    spend: amount => this.fountainPlayer.spendShopXp(amount),
    refund: amount => this.fountainPlayer.addShopXp(amount),
    grant: item => this.inventoryService.addItem(item, 1)
  });
  private readonly farmCloud=inject(FarmCloudService);
  private readonly farm = new FarmRuntime({
    isGuest:()=>this.fountainAccount.isGuest(),
    collectCloud:(node,item)=>this.farmCloud.collect(node,item),
    key: () => this.fountainAccount.storageKey('aster-farm-harvest-v1'),
    buy: (item, price) => this.villageTrade.trade('farm',item,price),
    pending: id => this.villageTrade.pending('farm',id),
    balance: () => this.fountainPlayer.credits(),
    spend: amount => this.fountainPlayer.spendCredits(amount),
    refund: amount => this.fountainPlayer.addCredits(amount),
    grant: item => this.inventoryService.addItem(item, 1),
    pickup: () => this.audioService.playItemPickup(),
    low: () => this.settings.graphicsQuality === 'low'
  }, text => gameplayText(text, this.language.language()), () => this.language.language());
  private readonly forgeCloud=inject(ForgeCloudService);
  private readonly forge = new ForgeRuntime({
    isGuest:()=>this.fountainAccount.isGuest(),
    cloudStatus:()=>this.forgeCloud.status(),
    cloudCommand:action=>this.forgeCloud.command(action),
    cloudPending:()=>{try{return localStorage.getItem(this.fountainAccount.storageKey('kerr-forge-pending-v1'))!==null;}catch{return true;}},
    key: () => this.fountainAccount.storageKey('aster-forge-quest-v1'),
    trade: (item,price,craft,recipe) => this.villageTrade.trade(craft?'forge/craft':'forge',item,price,recipe),
    pending: (id,craft) => this.villageTrade.pending(craft?'forge/craft':'forge',id),
    count: id => this.inventoryService.getItem(id)?.quantity ?? 0,
    grant: (item, amount) => this.inventoryService.addItem(item, amount),
    remove: (id, amount) => this.inventoryService.removeItem(id, amount),
    reward: () => { this.fountainPlayer.addXp(50); this.fountainPlayer.addCredits(100); this.fountainPlayer.addShopXp(25); },
    pickup: () => this.audioService.playItemPickup(),
    low: () => this.settings.graphicsQuality === 'low' || this.settings.reduceFlashes,
    level: () => this.fountainPlayer.level(),
    balance: () => this.fountainPlayer.credits(),
    spend: amount => this.fountainPlayer.spendCredits(amount),
    refund: amount => this.fountainPlayer.addCredits(amount)
  });
  readonly chunks = WORLD_CHUNKS;

  private readonly MAP_SIZE = 2560;
  private readonly TILE = 128;

  private readonly PLAYER_START_X = 1255;
  private readonly PLAYER_START_Y = 1255;

  // ========================================
  // CINCO SLIMES MAIS DISTANTES
  // ========================================

  readonly enemySpawns: EnemySpawn[] = [
    {
      id: 'tutorial',
      x: 1500,
      y: 1680,
      elite: false,
      training: true
    },
    {
      id: 'slime-2',
      x: 1490,
      y: 2220,
      elite: false,
      training: false
    },
    {
      id: 'slime-3',
      x: 1900,
      y: 1530,
      elite: false,
      training: false
    },
    {
      id: 'slime-4',
      x: 1870,
      y: 2300,
      elite: false,
      training: false
    },
    {
      id: 'elite',
      x: 2240,
      y: 2140,
      elite: true,
      training: false
    },
    { id:'orion-guardian', x:2250, y:355, elite:false, training:false, guardian:true },
    { id:'cave-steel',x:1570,y:1580,elite:false,training:false,caveTier:1 },
    { id:'cave-ancient',x:1550,y:960,elite:false,training:false,caveTier:2 },
    { id:'cave-singularity',x:1530,y:320,elite:false,training:false,caveTier:3 }
  ];

  // ========================================
  // ARBUSTOS
  // ========================================

  readonly bushes = signal([
    {
      id: 1,
      column: 2,
      row: 11,
      harvested: false
    },
    {
      id: 2,
      column: 17,
      row: 5,
      harvested: false
    },
    {
      id: 3,
      column: 14,
      row: 17,
      harvested: false
    }
  ]);

  // ========================================
  // TELA DE MORTE
  // ========================================

  readonly gameOver = signal(false);

  private deathPosition: {
    x: number;
    y: number;
  } | null = null;

  // ========================================
  // CONTROLE DO LOOP
  // ========================================

  private animationFrameId = 0;
  private destroyed = false;

  // Atualização do minimapa a cada 150 ms.
  // Evita forçar o HUD a atualizar 60x por segundo.
  private lastMapSync = 0;
  private guardianStrike: {x:number;y:number;radius:number;remaining:number;node:HTMLElement;enemy:Enemy}|null=null;
  private guardianAlternation=0;
  private guardianRespawnElapsed = 0;
  // Tempo de jogo exterior acumulado após a morte de cada slime.
  private readonly slimeRespawnElapsed = new Map<Enemy, number>();
  private readonly SLIME_RESPAWN_SECONDS = 10;
  private readonly ELITE_RESPAWN_SECONDS = 30;
  private readonly RESPAWN_SAFE_DISTANCE = 120;
  private clearGuardianStrike():void {this.guardianStrike?.node.remove();this.guardianStrike=null;}
  private updateGuardianStrike(dt:number):void {
    const strike=this.guardianStrike;if(!strike||!this.player)return;
    if(strike.enemy.isDead||this.gameOver()||this.village.guild.active||!this.inCombatScene(strike.enemy)){this.clearGuardianStrike();return;}
    strike.remaining-=dt;
    if(strike.remaining>0)return;
    const p=this.player.getPosition(),half=this.player.getSize()/2;
    this.guardianStrike=null;
    if(Math.hypot(p.x+half-strike.x,p.y+half-strike.y)<=strike.radius+half*.6)this.damagePlayer(22+strike.enemy.caveTier*5);
    const node=strike.node;node.style.background='rgba(190,155,118,.32)';node.style.borderColor='#c9ab82';
    if(this.settings.graphicsQuality==='low'||this.settings.reduceFlashes||typeof node.animate!=='function')node.remove();
    else {const a=node.animate([{opacity:.9,transform:'translate(-50%,-50%) scale(.85)'},{opacity:0,transform:'translate(-50%,-50%) scale(1.12)'}],{duration:300,fill:'forwards'});a.onfinish=()=>node.remove();a.oncancel=()=>node.remove();}
  }
  private startGuardianStrike(enemy:Enemy,px:number,py:number):void {
    if(this.guardianStrike)return;const layer=document.getElementById('projectile-layer');if(!layer)return;
    const stomp=this.guardianAlternation++%2===0;
    const radius=stomp?112:70;
    const x=stomp?enemy.x+enemy.size/2:px,y=stomp?enemy.y+enemy.size/2:py;
    const node=layer.ownerDocument.createElement('div');node.className='orion-ground-strike';
    Object.assign(node.style,{position:'absolute',left:`${x}px`,top:`${y}px`,width:`${radius*2}px`,height:`${radius*2}px`,border:'3px dashed #e7b37e',background:'rgba(191,116,76,.18)',borderRadius:'50%',boxSizing:'border-box',transform:'translate(-50%,-50%)',pointerEvents:'none'});
    const crack=layer.ownerDocument.createElement('div');Object.assign(crack.style,{position:'absolute',inset:'14%',background:'#c59e76',opacity:'.75',clipPath:'polygon(45% 0,50% 0,47% 33%,68% 18%,74% 22%,53% 46%,98% 50%,98% 55%,53% 53%,72% 84%,67% 87%,48% 58%,26% 100%,20% 96%,42% 53%,0 47%,0 42%,42% 46%,26% 15%,30% 12%)'});node.append(crack);layer.append(node);
    this.guardianStrike={x,y,radius,remaining:enemy.health<=enemy.maxHealth/2?.65:.95,node,enemy};
    enemy.spitTimer=enemy.health<=enemy.maxHealth/2?1.8:2.65;
    if(!this.settings.reduceFlashes&&this.settings.graphicsQuality!=='low')enemy.enemyRef?.nativeElement.querySelector<HTMLElement>('.enemy-sprite')?.animate([{transform:'translateY(0)'},{transform:'translateY(-7px)'},{transform:'translateY(0)'}],{duration:320});
  }

  // ========================================
  // PROJÉTEIS
  // ========================================

  private projectileElements =
    new Map<number, HTMLElement>();

  private readonly combatVisuals = new Set<HTMLElement>();

  private clearCombatVisuals(): void {
    for (const node of this.combatVisuals) {
      for (const animation of node.getAnimations?.() ?? []) animation.cancel();
      node.remove();
    }
    this.combatVisuals.clear();
  }

  private showCombatVisual(x: number, y: number, background: string, size: number, frames: Keyframe[], duration: number): void {
    if (this.settings.graphicsQuality === 'low' || this.settings.effectIntensity === 0 || this.settings.reduceFlashes) return;
    const layer = document.getElementById('projectile-layer');
    if (!layer) return;
    const reduced = this.settings.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (typeof layer.animate !== 'function') return;
    // Limit temporary DOM nodes even during rapid attacks.
    if (this.combatVisuals.size >= 12) {
      const oldest = this.combatVisuals.values().next().value;
      if (oldest) { for (const animation of oldest.getAnimations?.() ?? []) animation.cancel(); oldest.remove(); this.combatVisuals.delete(oldest); }
    }
    const node = layer.ownerDocument.createElement('div');
    Object.assign(node.style, {position:'absolute', left:`${x}px`, top:`${y}px`, width:`${size}px`, height:`${size}px`, backgroundImage:background, backgroundSize:'contain', backgroundRepeat:'no-repeat', pointerEvents:'none'});
    node.setAttribute('aria-hidden','true');
    layer.appendChild(node);
    this.combatVisuals.add(node);
    const cleanup = () => { node.remove(); this.combatVisuals.delete(node); };
    const effectiveFrames = reduced ? [frames[Math.min(1,frames.length-1)], frames[Math.min(1,frames.length-1)]] : frames;
    // Never animate a movement when reduced motion is requested. The element is removed after a short still pose.
    try {
      const animation = node.animate(reduced ? effectiveFrames.map(({offset,...frame}) => frame) : effectiveFrames, {duration:reduced ? 110 : duration, easing:'ease-out', fill:'forwards'});
      animation.onfinish = cleanup;
      animation.oncancel = cleanup;
    } catch { cleanup(); }
  }

  private enemyShots: EnemyShot[] = [];

  private nextEnemyShotId = 1;
  private nextVolleyId = 1;

  private hitVolleyIds = new Set<number>();

  // ========================================
  // CÂMERA E TUTORIAL
  // ========================================

  private cameraX = 0;
  private cameraY = 0;

  private playerWasAtBoundary = false;
  private tutorialEnemyWasDead = false;

  // Tutorial guide pointing toward the training enemy.
  private tutorialEnemyGuideActive = false;
  private readonly GUIDE_DOT_SPACING = 45;
  private readonly GUIDE_START_OFFSET = 30;
  readonly guideDotSlots = Array.from({ length: 90 });

  constructor(
    @Inject(PLATFORM_ID)
    private readonly platformId: object,

    private readonly projectileService: ProjectileService,

    private readonly gameStateService: GameStateService,

    private readonly inventoryService: InventoryService,

    private readonly audioService: AudioService
  ) {
    this.village.questDialogue = id => this.forge.resident(id);
    this.village.guild.barWallet = {
      buy:(item,price)=>this.villageTrade.trade('guild',item,price),
      pending:id=>this.villageTrade.pending('guild',id),
      key:()=>this.fountainAccount.storageKey('aster-guild-trade'),
      balance:()=>this.fountainPlayer.credits(),
      spend:n=>this.fountainPlayer.spendCredits(n),
      refund:n=>this.fountainPlayer.addCredits(n),
      grant:item=>this.inventoryService.addItem(item,1),
      pickup:()=>this.audioService.playItemPickup()
    };
    this.village.guild.observatoryAccess = this.backendRead;
    this.village.guild.questBoard = () => this.forge.board();
    this.village.guild.questStage = () => this.forge.questStage;
    this.village.guild.acceptQuest = () => this.forge.acceptQuest();
    this.village.guild.personalQuests = () => {
      try {
        const data: unknown = JSON.parse(localStorage.getItem(this.fountainAccount.storageKey('playerQuests')) || '[]');
        if (!Array.isArray(data)) return [];
        return data.filter(q => q && !q.completed && !q.archived && !q.privateQuest).map(q => ({name:String(q.name??q.title??'Missão'),details:String(q.details??''),mode:String(q.mode??'normal'),dueDate:typeof q.dueDate==='string'?q.dueDate:undefined}));
      } catch { return []; }
    };
    this.village.guild.personalMilestones = () => {
      if (!isPlatformBrowser(this.platformId)) return [];
      try {
        const raw:unknown=JSON.parse(localStorage.getItem(this.fountainAccount.storageKey('playerQuests'))||'[]');
        if(!Array.isArray(raw))return [];
        const stats=questStats(raw.filter(q=>q&&typeof q.id==='number') as PersonalQuestRecord[]);
        return [{label:'Missões pessoais concluídas',value:stats.completed,target:10},{label:'Minutos de foco concluídos (previstos)',value:stats.focus,target:300},{label:'Missões lendárias',value:stats.completed,target:100}];
      } catch {return [];}
    };
    if (isPlatformBrowser(this.platformId)) {
      this.village.onDiscovery = () => { void this.syncVisualDiscoveries(); };
      void this.syncVisualDiscoveries();
      this.startGameLoop();
      this.startWeather();
      window.addEventListener('pagehide',this.saveBeforeHide);
      window.addEventListener('pointerdown',this.startMusic);
      window.addEventListener('keydown',this.startMusic);
    }
  }

  private clearSceneCombat():void {
    this.clearCombatVisuals();
    this.clearGuardianStrike();
    document.querySelectorAll('.orion-ground-strike').forEach(el=>el.remove());
    for(const shot of [...this.projectileService.getProjectiles()])this.projectileService.removeProjectile(shot.id);
    for(const el of this.projectileElements.values())el.remove();this.projectileElements.clear();
    for(const shot of this.enemyShots)shot.element.remove();this.enemyShots=[];this.hitVolleyIds.clear();
  }
  private inCombatScene(enemy:Enemy):boolean{
    if(this.forge.active!==(enemy.caveTier>0))return false;
    if(!this.forge.active)return true;
    if(!this.player)return false;
    const sector=Math.floor((this.player.getPosition().y+this.player.getSize()/2)/640);
    return sector===3-enemy.caveTier;
  }
  private get enemies(): Enemy[] {
    return this.enemyComponents?.toArray() ?? [];
  }

  // ========================================
  // LOOP DO JOGO
  // ========================================

  readonly nearbyBerry = signal<string | number | null>(null);

  private updateBerryHint(): void {
    if (!this.player || this.village.guild.active || this.forge.active || this.fountain.active || this.farm.active || this.forge.trading || (!this.settings.hints && !this.settings.showTutorials)) {
      this.nearbyBerry.set(null); return;
    }
    const p = this.player.getPosition();
    const half = this.player.getSize() / 2;
    const bush = this.bushes().find(b => !b.harvested && Math.hypot(p.x + half - (b.column*this.TILE + this.TILE/2), p.y + half - (b.row*this.TILE + this.TILE/2)) <= 85);
    this.nearbyBerry.set(bush?.id ?? null);
  }

  private startGameLoop(): void {
    let lastTime = performance.now();

    const frame = (now: number): void => {
      if (this.destroyed || this.fountainAccount.accountId() !== this.worldOwner) return;

      const dt = Math.min(
        0.05,
        Math.max(0, (now - lastTime) / 1000)
      );

      lastTime = now;

      if (this.gameStateService.gameplayPaused) {
        this.updateMiniMap(now);
        this.updateCamera();
        this.animationFrameId = requestAnimationFrame(frame);
        return;
      }

      // Detecta morte de qualquer origem.
      if (
        this.player &&
        this.player.getHealthPercentage() <= 0
      ) {
        this.triggerGameOver();
      }

      if (!this.gameOver()) {
        if(this.player && !this.restoredCheckpoint) {
          this.restoredCheckpoint=true;
          const saved=this.settings.readCheckpoint();
          if(saved && this.player.canRestorePosition(saved.x,saved.y)) this.player.setPosition(saved.x,saved.y);
        }
        this.updateVillage(dt);
        this.updateBerryHint();
        if(this.player && !this.village.guild.active && !this.forge.active && !this.fountain.active && !this.farm.active && !this.forge.trading) {
          if(now-this.lastRemember>=500){this.lastRemember=now; const pos=this.player.getPosition(); if(this.player.canRestorePosition(pos.x,pos.y)) this.settings.rememberPosition(pos.x,pos.y);}
          if(this.settings.autoSave && now-this.lastCheckpoint>=5000) { this.lastCheckpoint=now; this.settings.saveCheckpoint(); }
          if(this.settings.autoPickup && !this.focusSession.active && now-this.lastPickup>=250) {this.lastPickup=now; const pos=this.player.getPosition(); const half=this.player.getSize()/2; if(!this.farm.collect(pos.x+half,pos.y+half)&&!this.forge.collectWood(pos.x+half,pos.y+half)) this.collectNearbyBerry();}
        }
        // Cena interna independente: não atualiza slimes, tiros ou tutorial de combate.
        if (!this.village.guild.active) {
          this.projectileService.update(dt);
          if(!this.forge.active)this.checkTutorialBoundary();
          this.updateEnemies(dt);
          this.updateGuardianStrike(dt);
          this.checkPlayerProjectileCollisions();
          this.updateEnemyShots(dt);
          if(!this.forge.active)this.checkTutorialEnemyDefeated();
          this.renderPlayerProjectiles();
        }
      } else if (this.player && this.deathPosition) {
        // O Player usa um loop próprio.
        // Mantemos a posição de morte durante o overlay.
        this.player.setPosition(
          this.deathPosition.x,
          this.deathPosition.y
        );
      }

      // Radar continua atualizado.
      this.updateMiniMap(now);

      this.updateCamera();
      if (!this.village.guild.active && !this.forge.active && this.settings.showTutorials) this.updateTutorialEnemyGuide();
      else this.hideTutorialEnemyGuide();

      this.animationFrameId =
        requestAnimationFrame(frame);
    };

    this.animationFrameId =
      requestAnimationFrame(frame);
  }

  // ========================================
  // ATIVAR GAME OVER
  // ========================================

  private triggerGameOver(): void {
    if (this.gameOver()) return;

    if (this.player) {
      this.deathPosition =
        this.player.getPosition();
    }

    this.stopTutorialEnemyGuide();
    this.clearGuardianStrike();
    this.ruinsNoticeTime=0;
    if(this.ruinsNotice)this.ruinsNotice.style.display='none';
    this.fountain.close();
    this.farm.close();
    this.forge.closeTrade();
    this.village.closeDialogue();
    this.village.guild.closeDialogue();
    this.village.hideWelcome();
    this.gameOver.set(true);
    this.settings.rememberPosition(this.PLAYER_START_X,this.PLAYER_START_Y);
    if(this.settings.autoSave)this.settings.saveCheckpoint();
  }

  // ========================================
  // REINICIAR JOGO
  // ========================================

  restartGame(): void {
    if (!this.player || !this.gameOver()) {
      return;
    }

    // Restaurar vida.
    this.player.heal(100);

    // Posição inicial.
    this.player.setPosition(
      this.PLAYER_START_X,
      this.PLAYER_START_Y
    );

    this.deathPosition = null;
    this.clearGuardianStrike();
    this.guardianAlternation=0;
    this.guardianRespawnElapsed=0;
    this.slimeRespawnElapsed.clear();
    this.fountain.close();
    this.farm.close();
    this.forge.closeTrade();
    this.forge.leave();
    this.village.reset();

    const healthBar =
      document.getElementById('player-health-bar');

    if (healthBar) {
      healthBar.style.width = '100%';
    }

    this.clearCombatVisuals();
    // Limpar projéteis do jogador.
    const playerShots = [
      ...this.projectileService.getProjectiles()
    ];

    for (const shot of playerShots) {
      this.projectileService.removeProjectile(
        shot.id
      );
    }

    for (const element of this.projectileElements.values()) {
      element.remove();
    }

    this.projectileElements.clear();

    // Limpar projéteis dos inimigos.
    for (const shot of this.enemyShots) {
      shot.element.remove();
    }

    this.enemyShots = [];
    this.hitVolleyIds.clear();

    // Restaurar todos os cinco slimes.
    this.enemies.forEach((enemy, index) => {
      const spawn = this.enemySpawns[index];

      if (!spawn) return;

      enemy.x = spawn.x;
      enemy.y = spawn.y;

      enemy.maxHealth = enemy.initialHealth;
      enemy.health = enemy.maxHealth;

      enemy.isDead = false;
      enemy.isPlayerInView = false;

      enemy.touchTimer = 0;
      enemy.spitTimer = 1.4;

      enemy.burstTimer = 3.8;
      enemy.burstWindup = 0;
      enemy.burstCharging = false;

      const root = enemy.enemyRef?.nativeElement;

      if (root) {
        for (const animation of root.getAnimations()) {
          animation.cancel();
        }

        root.style.display = '';
        root.style.opacity = '';
        root.style.transform = '';

        const sprite =
          root.querySelector<HTMLElement>(
            '.enemy-sprite'
          );

        if (sprite) {
          for (const animation of sprite.getAnimations()) {
            animation.cancel();
          }
        }

        const bar =
          root.querySelector<HTMLElement>(
            '.health-bar'
          );

        if (bar) {
          bar.style.width = '100%';
        }

        root.querySelector('.enemy-view-range')
          ?.classList.remove('detected');
      }

      enemy.updateVisualPosition();

    });

    this.tutorialEnemyWasDead = false;
    this.playerWasAtBoundary = false;
    this.bushes.update(list =>
      list.map(bush => ({ ...bush, harvested: false }))
    );
    this.tutorialEnemyGuideActive = false;
    this.hideTutorialEnemyGuide();

    this.gameOver.set(false);

    // Mostrar todos os pontos restaurados.
    this.updateMiniMap(performance.now(), true);
    this.updateCamera();
  }

  // ========================================
  // CONTROLES DO MOUSE
  // ========================================

  handleMouseDown(event: MouseEvent): void {
    if (!this.player || this.gameOver() || this.gameStateService.gameplayPaused || this.focusSession.active || this.fountain.active || this.farm.active || this.forge.trading || this.village.guild.modalOpen) return;

    if (event.button === 0 && this.settings.clickToWalk && !event.ctrlKey && !this.fountain.active && !this.farm.active && !this.forge.trading) {
      this.player.walkTo(event.clientX-this.cameraX,event.clientY-this.cameraY); return;
    }
    if (event.button === 0) {
      this.player.stopWalking();
      this.player.handleMouseDown(event);
    }

    if (event.button === 2) {
      event.preventDefault();
      this.player.handleMouseDown(event);
    }
  }

  handleMouseUp(event: MouseEvent): void {
    if (!this.player || this.gameOver()) return;

    if (event.button === 0) {
      this.player.handleMouseUp(event);
    }
  }

  // ========================================
  // DISPARO DO JOGADOR
  // ========================================

  shootProjectile(event: {
    mouseX: number;
    mouseY: number;
  }): void {
    if (!this.player || this.gameOver() || this.gameStateService.gameplayPaused || this.village.guild.active || this.fountain.active || this.farm.active || this.forge.trading) return;

    const p = this.player.getPosition();

    const equipped=this.inventoryService.equipment('ranged');
    const weapon=equipped ? gearFor(equipped.id) : undefined;
    this.player.faceAttack(event.mouseX - this.cameraX - p.x);
    this.projectileService.spawnProjectile(
      'player',
      p.x,
      p.y,
      event.mouseX - this.cameraX,
      event.mouseY - this.cameraY,
      weapon ? {damage:10+weapon.bonus,speed:weapon.speed,color:weapon.color,size:weapon.size,lifetime:weapon.lifetime,artId:this.player.characterId,equippedArt:true} : {artId:this.player.characterId}
    );
  }

  // ========================================
  // ATAQUE CORPO A CORPO
  // ========================================

  playerAttack(): void {
    if (!this.player || this.gameOver() || this.gameStateService.gameplayPaused || this.village.guild.active || this.fountain.active || this.farm.active || this.forge.trading) return;

    this.playerAttacked.emit();

    const p = this.player.getPosition();
    const size = this.player.getSize();

    let nearest: Enemy | null = null;
    let nearestDistance = 70;

    for (const enemy of this.enemies) {
      if (enemy.isDead||!this.inCombatScene(enemy)) continue;

      const distance = Math.hypot(
        p.x + size / 2 -
          (enemy.x + enemy.size / 2),
        p.y + size / 2 -
          (enemy.y + enemy.size / 2)
      );

     if (distance <= nearestDistance) {
        nearestDistance = distance;
        nearest = enemy;
      }
    }

    const cx = p.x + size / 2, cy = p.y + size / 2 - 10;
    const dx = nearest ? nearest.x + nearest.size / 2 - cx : this.player.facingDirection;
    const dy = nearest ? nearest.y + nearest.size / 2 - (p.y + size / 2) : 0;
    this.player.faceAttack(dx);
    const angle = Math.atan2(dy,dx) * 180 / Math.PI;
    const melee = this.inventoryService.equipment('melee');
    const art = combatArt(this.player.characterId, melee && gearFor(melee.id) ? '#dfeaff' : undefined);
    this.showCombatVisual(cx,cy,meleeArt(art),120,meleeFrames(art,angle),260);
    if (nearest) {
      nearest.takeDamage(this.itemEffectsRuntime.damage(10 + this.inventoryService.equipmentBonus('melee')));
      this.showCombatVisual(nearest.x+nearest.size/2,nearest.y+nearest.size/2,impactArt(art),36,[{transform:'translate(-50%,-50%) scale(.65)',opacity:.8},{transform:'translate(-50%,-50%) scale(1)',opacity:.75},{transform:'translate(-50%,-50%) scale(1.25)',opacity:0}],190);
      if (nearest.guardian && nearest.isDead) this.forge.defeatGuardian();
    }
  }

  // ========================================
  // INTERAÇÃO COM ARBUSTOS
  // ========================================

  playerInteract(): void {
    if (!this.player || this.gameOver() || this.gameStateService.gameplayPaused || this.focusSession.active || this.forge.trading) return;

    const p = this.player.getPosition();
    const size = this.player.getSize();

    const px=p.x+size/2, py=p.y+size/2;
    if (this.forge.active) {
      this.player.stopWalking();
      if (this.forge.interactInside(px,py) === 'exit') {
        this.clearSceneCombat();
        const outside=this.forge.leave();
        if(outside)this.player.setPosition(outside.x,outside.y);
        this.updateCamera();
      }
      return;
    }
    if (this.village.guild.active) {
      if(this.village.guild.modalOpen)return;
      this.player.stopWalking();
      if (this.village.guild.nearExit(px,py)) {
        const outside=this.village.leaveGuild();
        if(outside) this.player.setPosition(outside.x,outside.y);
        this.updateCamera();
      } else {
        const floor=this.village.guild.changeFloor(px,py,size);
        if(floor){this.player.setPosition(floor.x,floor.y);this.updateCamera();}
        else this.village.guild.interact(px,py);
      }
      return;
    }
    if (this.forge.nearDoor(px,py)) {
      this.player.stopWalking();
      const camera=document.getElementById('camera');
      if(camera){
        const inside=this.forge.enter(camera,p,size);
        if(inside){this.clearSceneCombat();this.village.closeDialogue();this.village.hideWelcome();this.player.setPosition(inside.x,inside.y);this.updateCamera();}
      }
      return;
    }
    if (this.fountain.interact(px,py)) { this.player.stopWalking(); this.village.closeDialogue(); return; }
    if (this.village.guild.nearDoor(px,py)) {
      const camera=document.getElementById('camera');
      if(camera) {
        this.player.stopWalking();
        this.clearSceneCombat();
        const inside=this.village.enterGuild(camera,p,size);
        this.player.setPosition(inside.x,inside.y);
        this.updateCamera();
        return;
      }
    }
    if (this.farm.prefersMarket(px,py,this.village.interactionDistance(px,py)) && this.farm.interact(px,py)) {
      this.player.stopWalking(); this.village.closeDialogue(); return;
    }
    if (this.forge.interactTrade(px,py,this.village.interactionDistance(px,py))) {this.player.stopWalking();this.village.closeDialogue();return;}
    if (this.village.interact(px,py)) { this.player.stopWalking(); return; }
    if (!this.fountain.active && !this.farm.active && this.interactRuins(px,py)) { this.player.stopWalking(); this.village.closeDialogue(); return; }
    if (this.forge.collectWood(px,py)) { this.player.stopWalking();return; }
    if (this.farm.interact(px,py)) { this.player.stopWalking(); this.village.closeDialogue(); return; }
    this.collectNearbyBerry();
  }

  private collectNearbyBerry(): void {
    if (!this.player || this.gameOver() || this.gameStateService.gameplayPaused || this.village.guild.active || this.forge.active || this.fountain.active || this.farm.active || this.forge.trading) return;
    const p = this.player.getPosition();
    const size = this.player.getSize();
    for (const bush of this.bushes()) {
      if (bush.harvested) continue;

      const dx =
        p.x + size / 2 -
        (bush.column * this.TILE + this.TILE / 2);

      const dy =
        p.y + size / 2 -
        (bush.row * this.TILE + this.TILE / 2);

      if (Math.hypot(dx, dy) > 85) continue;

      this.inventoryService.addBerry(
        Math.floor(Math.random() * 4) + 1
      );

      this.audioService.playSfx('environment.bush');
      this.audioService.playItemPickup();
      this.berryGathered.emit();

      this.bushes.update(list =>
        list.map(item =>
          item.id === bush.id
            ? { ...item, harvested: true }
            : item
        )
      );

      return;
    }
  }

  // ========================================
  // IA DOS CINCO SLIMES
  // ========================================

  // Ruínas de Lyra — decoração estática, sem outro loop de jogo.
  private ruinsRoot: HTMLDivElement | null = null;
  private ruinsHint: HTMLDivElement | null = null;
  private ruinsNotice: HTMLDivElement | null = null;
  private ruinsChest: SVGElement | null = null;
  private ruinsNoticeTime = 0;
  private ruinsAccount = '';
  private ruinsClaimed = false;
  private ruinsBusy = false;
  private readonly ruinsPlaque = { x: 1808, y: 282 };
  private readonly ruinsTreasure = { x: 1936, y: 282 };

  private mountRuins(layer: HTMLElement): void {
    if (this.ruinsRoot?.parentElement === layer) return;
    this.ruinsRoot?.remove();
    const root = layer.ownerDocument.createElement('div');
    Object.assign(root.style, {
      position: 'absolute', left: '1760px', top: '220px',
      width: '224px', height: '120px', pointerEvents: 'none'
    });
    root.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 60" width="224" height="120" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M8 4H104V56H8Z" fill="#393e40"/>
      <path d="M12 8H100V52H12Z" fill="#87838a"/>
      <path d="M12 20H100M12 38H100M34 8V20M78 8V20M56 20V38M34 38V52M78 38V52" stroke="#67636e" stroke-width="2"/>
      <path d="M14 7H30V14H14ZM82 7H98V14H82ZM14 46H24V51H14ZM90 43H98V51H90Z" fill="#b2a7a4"/>
      <path d="M12 7H15V11H19V14H12ZM94 45H100V52H91V49Z" fill="#60834e"/>
      <path d="M56 14L67 30L56 46L45 30Z" fill="#625279" stroke="#b9a5d5" stroke-width="2"/>
      <path d="M56 23V37M49 30H63" stroke="#e6ca8e" stroke-width="2"/>
      <path d="M17 25H31V38H17Z" fill="#49424e" stroke="#c0b5aa" stroke-width="2"/>
      <path d="M20 28H28M20 31H27M20 34H25" stroke="#d5bd89"/>
      <g id="lyra-chest"><path d="M79 27H97V39H79Z" fill="#785638" stroke="#372c32" stroke-width="2"/><path d="M79 27V23H97V27Z" fill="#ab7952"/><path d="M79 30H97M83 24V39M93 24V39" stroke="#dbb577" stroke-width="2"/><path d="M86 29H90V34H86Z" fill="#e8cc8d"/></g>
      </svg>`;
    this.ruinsChest = root.querySelector<SVGElement>('#lyra-chest');
    const hint = layer.ownerDocument.createElement('div');
    hint.className = 'ks-context-hint';
    Object.assign(hint.style, { position:'absolute', top:'0', left:'50%', transform:'translate(-50%,-100%)', whiteSpace:'nowrap', color:'#f5dfb6', background:'#30283d', border:'1px solid #8975a7', padding:'5px 9px', font:'bold 12px monospace', display:'none' });
    root.append(hint);
    layer.append(root);
    this.ruinsRoot = root;
    this.ruinsHint = hint;
    const notice = layer.ownerDocument.createElement('div');
    notice.setAttribute('role','status');
    Object.assign(notice.style, {position:'absolute', transform:'translate(-50%,-100%)', maxWidth:'280px', width:'max-content', textAlign:'center', padding:'7px 10px', background:'#241f35', border:'1px solid #a997cf', color:'#f5e8ff', font:'bold 12px system-ui', display:'none', pointerEvents:'none', zIndex:'18'});
    layer.append(notice);
    this.ruinsNotice?.remove();
    this.ruinsNotice = notice;
    this.ruinsAccount = '';
  }

  private syncRuins(): void {
    const key = this.fountainAccount.storageKey('lyra-ruins-chest-v1');
    if (key !== this.ruinsAccount) {
      this.ruinsAccount = key;
      if (this.fountainAccount.isGuest()) {
        try { this.ruinsClaimed = localStorage.getItem(key) === 'true'; }
        catch { this.ruinsClaimed = true; }
      } else {
        this.ruinsClaimed = false;
        const owner = this.fountainAccount.accountId(), token = this.fountainAccount.getAccessToken();
        if (owner && token) void this.persistence.getLyraTreasure(this.discoveryAbort.signal).then(raw => {
          const state = raw as {claimed?:unknown};
          if (!this.destroyed && this.fountainAccount.accountId() === owner && this.fountainAccount.getAccessToken() === token && !this.ruinsBusy && state?.claimed === true) {
            this.ruinsClaimed = true;
            this.renderRuinsChest();
          }
        }).catch(() => { /* retry on interaction */ });
      }
      this.renderRuinsChest();
    }
  }

  private renderRuinsChest(): void {
    if (this.ruinsChest) this.ruinsChest.style.opacity = this.ruinsClaimed ? '0.45' : '1';
  }

  private ruinsTarget(x: number, y: number): 'plaque' | 'chest' | null {
    const a = Math.hypot(x-this.ruinsPlaque.x,y-this.ruinsPlaque.y);
    const b = Math.hypot(x-this.ruinsTreasure.x,y-this.ruinsTreasure.y);
    if (Math.min(a,b)>54) return null;
    return a<=b?'plaque':'chest';
  }

  private updateRuins(layer: HTMLElement, dt: number, x: number, y: number, enabled: boolean): void {
    this.mountRuins(layer);
    this.syncRuins();
    const target = enabled ? this.ruinsTarget(x,y) : null;
    if (this.ruinsHint) {
      const text = target==='plaque'?'E · Ler inscrição':target==='chest'?'E · Examinar baú':'';
      if (this.ruinsHint.textContent !== text) this.ruinsHint.textContent = text;
      const display = target && this.settings.hints ? 'block':'none';
      if (this.ruinsHint.style.display !== display) this.ruinsHint.style.display = display;
    }
    this.ruinsNoticeTime = enabled ? Math.max(0,this.ruinsNoticeTime-dt) : 0;
    if (this.ruinsNotice) {
      const display = enabled && this.ruinsNoticeTime>0?'block':'none';
      if (this.ruinsNotice.style.display !== display) this.ruinsNotice.style.display = display;
      if (enabled && this.ruinsNoticeTime>0) {
        const left = `${x}px`;
        const top = `${y-38}px`;
        if (this.ruinsNotice.style.left !== left) this.ruinsNotice.style.left = left;
        if (this.ruinsNotice.style.top !== top) this.ruinsNotice.style.top = top;
      }
    }
  }

  private async claimCloudRuins(): Promise<void> {
    if (this.ruinsBusy) return;
    const owner = this.fountainAccount.accountId(), token = this.fountainAccount.getAccessToken();
    const current = () => !this.destroyed && this.fountainAccount.accountId() === owner && this.fountainAccount.getAccessToken() === token;
    const notice = (message:string) => { if (current() && this.ruinsNotice) { this.ruinsNotice.textContent = message; this.ruinsNoticeTime = 4; } };
    if (!owner || !token || !navigator.locks) { notice('Entre na conta e conecte-se à nuvem para resgatar.'); return; }
    this.ruinsBusy = true;
    const signal = this.discoveryAbort.signal;
    try {
      await navigator.locks.request(`kerr-economy:${owner}`, {ifAvailable:true}, async lock => {
        if (!lock || !current()) throw new Error('Outra operação está em andamento.');
        if (this.persistence.getPendingEconomy() || hasOtherWorldPending(localStorage,k=>this.fountainAccount.storageKey(k),'lyra-cloud-pending-v1')) throw new Error('Recupere operações pendentes primeiro.');
        const key = this.fountainAccount.storageKey('lyra-cloud-pending-v1');
        const pending = localStorage.getItem(key);
        const before = await this.backendRead.getEconomySnapshot(signal);
        const status = await this.persistence.getLyraTreasure(signal) as {claimed:unknown;credits:unknown};
        if (!current() || typeof status.claimed !== 'boolean' || status.credits !== before.wallet.credits) throw new Error('Economia alterada. Tente novamente.');
        const local = () => ({credits:this.fountainPlayer.credits(),shopXp:this.fountainPlayer.shopXp(),inventory:this.inventoryService.getItems()});
        // Retry a lost reply only when the saved intent and both snapshots match.
        const canRecover = status.claimed && pending !== null && pending === String(local().credits) &&
          before.wallet.credits === local().credits + 60 && sameEconomy({...before,wallet:{...before.wallet,credits:local().credits}},local());
        if (canRecover) this.fountainPlayer.setCredits(before.wallet.credits);
        if (!sameEconomy(before,local())) throw new Error('Progresso local diverge do Atlas. Compare na aba Conta; nada foi sobrescrito.');
        const confirmLocalCredits = (credits:number) => {
          this.fountainPlayer.setCredits(credits);
          const profile = JSON.parse(localStorage.getItem(this.fountainAccount.storageKey('playerProfile')) ?? 'null');
          if (profile?.credits !== credits) throw new Error('Salvamento local não confirmado. Confira o baú novamente.');
        };
        if (status.claimed) {
          if (pending !== null) confirmLocalCredits(before.wallet.credits);
          this.ruinsClaimed = true; this.renderRuinsChest(); localStorage.removeItem(key);
          notice(canRecover ? 'Recompensa recuperada da nuvem.' : 'O baú já foi resgatado.'); return;
        }
        localStorage.setItem(key,String(before.wallet.credits));
        const result = await this.persistence.claimLyraTreasure(owner,signal) as {claimed:unknown;granted:unknown;credits:unknown};
        const after = await this.backendRead.getEconomySnapshot(signal);
        if (!current() || result.claimed !== true || typeof result.granted !== 'boolean' || result.credits !== after.wallet.credits || after.wallet.credits !== before.wallet.credits + 60 || !sameEconomy({...after,wallet:{...after.wallet,credits:before.wallet.credits}},local())) throw new Error('Confira o baú novamente para recuperar a recompensa da nuvem.');
        confirmLocalCredits(after.wallet.credits);
        this.ruinsClaimed = true; this.renderRuinsChest();
        localStorage.removeItem(key);
        this.audioService.playItemPickup(); notice('+60 créditos · Tesouro de Lyra');
      });
    } catch (error) { notice(error instanceof Error ? error.message : 'Não foi possível conectar à nuvem.'); }
    finally { this.ruinsBusy = false; }
  }

  private interactRuins(x: number, y: number): boolean {
    const target = this.ruinsTarget(x,y);
    if (!target || !this.ruinsRoot || !this.ruinsNotice) return false;
    this.syncRuins();
    let message = '';
    if (target==='plaque') {
      message = 'Ruínas de Lyra — “Quando o rio se partiu, guardamos a luz para os viajantes que viriam.”';
    } else {
      if (!this.fountainAccount.isGuest()) { void this.claimCloudRuins(); return true; }
      try {
        if (localStorage.getItem(this.ruinsAccount)==='true') {
          this.ruinsClaimed=true;
          this.renderRuinsChest();
        }
        if (this.ruinsClaimed) {
          this.ruinsNotice.textContent='O baú já foi resgatado.';
          this.ruinsNoticeTime=3;
          return true;
        }
        localStorage.setItem(this.ruinsAccount,'true');
      } catch {
        this.ruinsNotice.textContent = 'Não foi possível salvar a recompensa.';
        this.ruinsNoticeTime = 3;
        return true;
      }
      this.ruinsClaimed = true;
      this.renderRuinsChest();
      this.fountainPlayer.addCredits(60);
      this.audioService.playItemPickup();
      message = '+60 créditos · Tesouro de Lyra';
      if (this.settings.graphicsQuality!=='low' && !this.settings.reduceFlashes) {
        this.ruinsNotice.animate([{opacity:0,transform:'translate(-50%,-80%)'},{opacity:1,transform:'translate(-50%,-100%)'}],{duration:240});
      }
    }
    this.ruinsNotice.textContent = message;
    this.ruinsNoticeTime = 4;
    return true;
  }

  private updateVillage(dt: number): void {
    if (!this.player) return;
    const layer = document.getElementById('village-layer');
    if (!layer) return;
    this.village.mount(layer);
    const p = this.player.getPosition();
    const size = this.player.getSize();
    if (this.forge.active) {
      if(this.ruinsNotice && this.ruinsNotice.style.display!=='none') this.ruinsNotice.style.display='none';
      this.ruinsNoticeTime=0;
      const corrected=this.forge.resolve(p.x,p.y,size);
      if(corrected.x!==p.x||corrected.y!==p.y)this.player.setPosition(corrected.x,corrected.y);
      this.forge.update(dt,corrected.x+size/2,corrected.y+size/2);
      return;
    }
    const villagePosition = this.village.resolvePlayer(p.x, p.y, size);
    const corrected = this.village.guild.active ? villagePosition : this.forge.resolve(villagePosition.x,villagePosition.y,size);
    if (corrected.x !== p.x || corrected.y !== p.y) {
      this.player.setPosition(corrected.x, corrected.y);
    }
    const px=corrected.x+size/2, py=corrected.y+size/2;
    this.village.update(dt, px, py, this.farm.prefersMarket(px,py,this.village.interactionDistance(px,py)));
    this.updateRuins(layer,dt,px,py,!this.village.guild.active && !this.focusSession.active && !this.farm.active && !this.fountain.active);
    const world = document.getElementById('game-world');
    if (world) {
      this.forge.mount(layer, world);
      this.forge.update(dt,px,py,!this.village.guild.active && !this.focusSession.active && !this.farm.active && !this.fountain.active);
      this.farm.mount(world, layer);
      this.farm.update(dt, corrected.x + size / 2, corrected.y + size / 2, !this.village.guild.active && !this.forge.active && !this.fountain.active && !this.focusSession.active, this.village.interactionDistance(px,py));
      this.fountain.mount(world, layer);
      this.fountain.update(dt, corrected.x + size / 2, corrected.y + size / 2, !this.village.guild.active);
    }
  }

  // Reutiliza Enemy.respawn() sem criar timers ou novos componentes.
  private updateSlimeRespawn(
    enemy: Enemy, spawn: EnemySpawn | undefined,
    dt: number, px: number, py: number, playerSize: number
  ): void {
    if (!spawn || enemy.stone || enemy.training || this.forge.active) return;
    if (!enemy.isDead) {
      this.slimeRespawnElapsed.delete(enemy);
      return;
    }

    const delay = enemy.elite ? this.ELITE_RESPAWN_SECONDS : this.SLIME_RESPAWN_SECONDS;
    const elapsed = Math.min(delay, (this.slimeRespawnElapsed.get(enemy) ?? 0) + dt);
    this.slimeRespawnElapsed.set(enemy, elapsed);
    if (elapsed + 1e-6 < delay) return;

    const distance = Math.hypot(px - (spawn.x + enemy.size / 2), py - (spawn.y + enemy.size / 2));
    const safeDistance = Math.max(this.RESPAWN_SAFE_DISTANCE, (playerSize + enemy.size) / 2 + 16);
    if (distance < safeDistance) return;

    enemy.respawn(spawn.x, spawn.y);
    this.slimeRespawnElapsed.delete(enemy);
  }

  private updateEnemies(dt: number): void {
    if (!this.player || this.gameOver()) return;

    const p = this.player.getPosition();
    const playerSize = this.player.getSize();

    const enemies = this.enemies;
    for (let index = 0; index < enemies.length; index++) {
      const enemy = enemies[index];
      if(!this.inCombatScene(enemy))continue;
      const wasDead = enemy.isDead;
      this.updateSlimeRespawn(enemy, this.enemySpawns[index], dt,
        p.x + playerSize / 2, p.y + playerSize / 2, playerSize);
      // Não atacar no mesmo frame em que reaparece.
      if (wasDead && !enemy.isDead) continue;
      // A vitória salva libera a entrada, mas não controla a vida do guardião.
      if (enemy.guardian && enemy.isDead) {
        this.guardianRespawnElapsed += dt;
        const away = Math.hypot(p.x + playerSize / 2 - 2282, p.y + playerSize / 2 - 387) > 360;
        if (this.guardianRespawnElapsed >= 30 && away) {
          enemy.respawn(2250, 355);
          this.guardianRespawnElapsed = 0;
        }
        continue;
      }
      if (enemy.guardian) this.guardianRespawnElapsed = 0;
      if (enemy.isDead) continue;

      enemy.updateTimers(dt);

      const detected = enemy.checkPlayerInView(
        p.x,
        p.y,
        playerSize
      );

      if (!detected) {
        enemy.burstCharging = false;
        enemy.burstWindup = 0;
        continue;
      }

      const dx =
        p.x + playerSize / 2 -
        (enemy.x + enemy.size / 2);

      const dy =
        p.y + playerSize / 2 -
        (enemy.y + enemy.size / 2);

      const distance = Math.hypot(dx, dy);

      if (distance < 0.001) continue;

      const preferredDistance =
        enemy.stone ? 74 : enemy.elite ? 155 : 47;

      // Perseguir sem aproximar além da
      // distância de combate desejada.
      if (distance > preferredDistance && !(enemy.stone && this.guardianStrike?.enemy===enemy)) {
        const movement = Math.min(
          enemy.movementSpeed * dt,
          distance - preferredDistance
        );

        const nextX =
          enemy.x + (dx / distance) * movement;

        const nextY =
          enemy.y + (dy / distance) * movement;

        // Mantém os slimes no quadrante inferior direito.
        const combat = WORLD_CHUNKS.combat;
        if(enemy.caveTier>0){
          const top=1920-enemy.caveTier*640;
          enemy.x=Math.max(90,Math.min(2470-enemy.size,nextX));
          enemy.y=Math.max(top+80,Math.min(top+560-enemy.size,nextY));
        } else if (enemy.guardian) {
          enemy.x=Math.max(1984,Math.min(2500-enemy.size,nextX));
          enemy.y=Math.max(220,Math.min(630-enemy.size,nextY));
        } else {
          enemy.x = Math.max(enemy.elite ? 1940 : combat.x, Math.min(combat.x + combat.size - enemy.size, nextX));
          enemy.y = Math.max(combat.y, Math.min(combat.y + combat.size - enemy.size, nextY));
        }

        enemy.updateVisualPosition();
      }

      const updatedDistance = Math.hypot(
        p.x + playerSize / 2 -
        (enemy.x + enemy.size / 2),

        p.y + playerSize / 2 -
        (enemy.y + enemy.size / 2)
      );

      const contactDistance =
        playerSize / 2 + enemy.size / 2;

      // Dano ao encostar.
      if (
        updatedDistance <= contactDistance &&
        enemy.touchTimer <= 0
      ) {
        this.damagePlayer(enemy.touchDamage);

        enemy.touchTimer = 1.2;

        if (this.gameOver()) return;
      }

      const canShoot =
        updatedDistance <= enemy.attackRange &&
        updatedDistance > contactDistance + 8;

      if(enemy.stone){
        // Guardião usa esmagamento circular e rachaduras direcionadas, nunca projéteis de slime.
        if(updatedDistance<=enemy.attackRange&&enemy.spitTimer<=0&&!this.guardianStrike)this.startGuardianStrike(enemy,p.x+playerSize/2,p.y+playerSize/2);
        this.resolvePlayerEnemyCollision(enemy);continue;
      }
      // Rajada tripla do mini-chefe.
      if (enemy.elite && enemy.burstCharging) {
        enemy.burstWindup = Math.max(
          0,
          enemy.burstWindup - dt
        );

        if (enemy.burstWindup <= 0) {
          enemy.burstCharging = false;

          if (canShoot) {
            this.fireEliteBurst(enemy);
          }

          enemy.spitTimer = Math.max(
            enemy.spitTimer,
            0.9
          );
        }
      } else if (
        enemy.elite &&
        canShoot &&
        enemy.burstTimer <= 0
      ) {
        enemy.burstCharging = true;
        enemy.burstWindup = 0.65;
        enemy.burstTimer = 5.8;

        enemy.spitTimer = Math.max(
          enemy.spitTimer,
          1.5
        );

        this.showEliteCharge(enemy);
      } else if (
        canShoot &&
        enemy.spitTimer <= 0
      ) {
        // Cuspe direto.
        this.spawnEnemyShot(enemy);
        enemy.spitTimer = enemy.spitCooldown;
      }

      this.resolvePlayerEnemyCollision(enemy);
    }
  }

  // ========================================
  // DANO NO JOGADOR
  // ========================================

  private damagePlayer(amount: number): void {
    if (
      !this.player ||
      this.gameOver() ||
      this.player.getHealthPercentage() <= 0
    ) {
      return;
    }

    const defense=this.inventoryService.equipmentBonus('armor')+this.inventoryService.equipmentBonus('accessory')+this.itemEffectsRuntime.defenseBonus();
    this.player.takeDamage(Math.max(1, Math.round(amount * this.settings.difficultyMultiplier)-defense));

    const health =
      this.player.getHealthPercentage();

    const bar =
      document.getElementById('player-health-bar');

    if (bar) {
      bar.style.width = `${health}%`;
    }

    if (health <= 0) {
      this.triggerGameOver();
    }
  }

  // ========================================
  // COLISÃO COM O INIMIGO
  // ========================================

  private resolvePlayerEnemyCollision(enemy: Enemy): void {
    if (!this.player || enemy.isDead) return;

    const p = this.player.getPosition();
    const size = this.player.getSize();

    const dx =
      p.x + size / 2 -
      (enemy.x + enemy.size / 2);

    const dy =
      p.y + size / 2 -
      (enemy.y + enemy.size / 2);

    const overlapX =
      size / 2 + enemy.size / 2 - Math.abs(dx);

    const overlapY =
      size / 2 + enemy.size / 2 - Math.abs(dy);

    if (overlapX <= 0 || overlapY <= 0) return;

    let newX = p.x;
    let newY = p.y;

    if (overlapX < overlapY) {
      newX += dx >= 0 ? overlapX : -overlapX;
    } else {
      newY += dy >= 0 ? overlapY : -overlapY;
    }

    this.player.setPosition(newX, newY);
  }

  // ========================================
  // AVISO VISUAL DO ATAQUE ESPECIAL
  // ========================================

  private showEliteCharge(enemy: Enemy): void {
    if(this.settings.reduceFlashes || this.settings.graphicsQuality==='low') return;
    const sprite =
      enemy.enemyRef?.nativeElement
        .querySelector<HTMLElement>('.enemy-sprite');

    sprite?.animate(
      [
        {
          filter:
            'drop-shadow(0 0 3px #ffd56f) brightness(1)'
        },
        {
          filter:
            'drop-shadow(0 0 13px #cc8fff) brightness(1.8)'
        },
        {
          filter:
            'drop-shadow(0 0 3px #ffd56f) brightness(1)'
        }
      ],
      {
        duration: 650,
        easing: 'ease-in-out'
      }
    );
  }

  // ========================================
  // RAJADA DE TRÊS BOLHAS
  // ========================================

  private fireEliteBurst(enemy: Enemy): void {
    const volleyId = this.nextVolleyId++;

    for (const angle of [-0.34, 0, 0.34]) {
      this.spawnEnemyShot(
        enemy,
        angle,
        'burst',
        volleyId
      );
    }
  }

  // ========================================
  // CRIAR TIRO DO SLIME
  // ========================================

  private spawnEnemyShot(
    enemy: Enemy,
    angleOffset = 0,
    kind: 'spit' | 'burst' = 'spit',
    volleyId: number | null = null
  ): void {
    if (!this.player || this.gameOver()) return;

    const layer =
      document.getElementById('projectile-layer');

    if (!layer) return;

    const p = this.player.getPosition();
    const playerSize = this.player.getSize();

    const sx =
      enemy.x + enemy.size / 2;

    const sy =
      enemy.y + enemy.size / 2;

    const dx =
      p.x + playerSize / 2 - sx;

    const dy =
      p.y + playerSize / 2 - sy;

    if (Math.hypot(dx, dy) < 1) return;

    const direction =
      Math.atan2(dy, dx) + angleOffset;

    const burst = kind === 'burst';

    const speed = burst
      ? 215
      : enemy.projectileSpeed;

    const damage = burst
      ? 18
      : enemy.projectileDamage;

    const size = burst
      ? 16
      : enemy.elite ? 18 : 12;

    const background = burst
      ? 'radial-gradient(circle at 35% 30%,#fff,#d29aff 40%,#7033a0 90%)'
      : enemy.elite
        ? 'radial-gradient(circle at 35% 30%,#fff7ba,#ffc663 43%,#f667ac 90%)'
        : 'radial-gradient(circle at 35% 30%,#e4ffff,#42deda 45%,#3678ca 90%)';

    const glow = burst
      ? '#c487ff'
      : enemy.elite ? '#ffbf70' : '#5cdbfa';

    const element =
      document.createElement('div');

    Object.assign(element.style, {
      position: 'absolute',
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '50%',
      background,
      boxShadow: `0 0 12px ${glow}`,
      pointerEvents: 'none',
      zIndex: '25'
    });

    layer.appendChild(element);

    this.audioService.playSfx('enemy.attack');
    this.enemyShots.push({
      id: this.nextEnemyShotId++,
      x: sx - size / 2,
      y: sy - size / 2,
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      size,
      damage,
      lifetime: 3.3,
      volleyId,
      element
    });
  }

  // ========================================
  // ATUALIZAR TIROS DOS SLIMES
  // ========================================

  private updateEnemyShots(dt: number): void {
    if (!this.player || this.gameOver()) return;

    const p = this.player.getPosition();
    const playerSize = this.player.getSize();

    const alive: EnemyShot[] = [];

    for (const shot of this.enemyShots) {

      if (
        shot.volleyId !== null &&
        this.hitVolleyIds.has(shot.volleyId)
      ) {
        shot.element.remove();
        continue;
      }

      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.lifetime -= dt;

      const hit =
        shot.x < p.x + playerSize &&
        shot.x + shot.size > p.x &&
        shot.y < p.y + playerSize &&
        shot.y + shot.size > p.y;

      const out =
        shot.lifetime <= 0 ||
        shot.x < 0 ||
        shot.y < 0 ||
        shot.x > this.MAP_SIZE ||
        shot.y > this.MAP_SIZE;

      if (hit) {
        this.damagePlayer(shot.damage);

        if (shot.volleyId !== null) {
          this.hitVolleyIds.add(shot.volleyId);
        }
      }

      if (hit || out) {
        shot.element.remove();
      } else {
        shot.element.style.transform =
          `translate(${shot.x}px,${shot.y}px)`;

        alive.push(shot);
      }
    }

    this.enemyShots = alive;

    // Limpar identificadores de rajadas encerradas.
    const activeVolleys = new Set(
      alive
        .map(shot => shot.volleyId)
        .filter((id): id is number => id !== null)
    );

    for (const id of this.hitVolleyIds) {
      if (!activeVolleys.has(id)) {
        this.hitVolleyIds.delete(id);
      }
    }
  }

  // ========================================
  // TIROS DO JOGADOR ACERTAM SLIMES
  // ========================================

  private checkPlayerProjectileCollisions(): void {
    const projectiles =
      this.projectileService.getProjectiles();

    for (const shot of projectiles) {
      if (shot.ownerId !== 'player') continue;

      for (const enemy of this.enemies) {
        if (enemy.isDead||!this.inCombatScene(enemy)) continue;

        const distance = Math.hypot(
          shot.x + shot.size / 2 -
          (enemy.x + enemy.size / 2),

          shot.y + shot.size / 2 -
          (enemy.y + enemy.size / 2)
        );

        if (
          distance >
          enemy.size / 2 + shot.size / 2
        ) {
          continue;
        }

        enemy.takeDamage(this.itemEffectsRuntime.damage(shot.damage));
        if (shot.artId) {
          const art = combatArt(shot.artId, shot.equippedArt ? shot.color : undefined);
          this.showCombatVisual(enemy.x+enemy.size/2,enemy.y+enemy.size/2,impactArt(art),32,[{transform:'translate(-50%,-50%) scale(.55)',opacity:.8},{transform:'translate(-50%,-50%) scale(1)',opacity:.75},{transform:'translate(-50%,-50%) scale(1.25)',opacity:0}],190);
        }
        if (enemy.guardian && enemy.isDead) this.forge.defeatGuardian();

        this.projectileService.removeProjectile(
          shot.id
        );

        break;
      }
    }
  }

  // ========================================
  // TUTORIAL — INIMIGO DERROTADO
  // ========================================

  private checkTutorialEnemyDefeated(): void {
    const tutorialEnemy = this.enemies.find(
      enemy => enemy.training
    );

    if (
      tutorialEnemy?.isDead &&
      !this.tutorialEnemyWasDead
    ) {
      this.tutorialEnemyWasDead = true;
      this.stopTutorialEnemyGuide();
      this.enemyDefeated.emit();
    }
  }

  // ========================================
  // DESENHAR TIROS DO JOGADOR
  // ========================================

  private renderPlayerProjectiles(): void {
    const layer =
      document.getElementById('projectile-layer');

    if (!layer) return;

    const projectiles =
      this.projectileService.getProjectiles();

    const active = new Set<number>();

    for (const shot of projectiles) {
      active.add(shot.id);

      let element =
        this.projectileElements.get(shot.id);

      if (!element) {
        element = document.createElement('div');

        Object.assign(element.style, {
          position: 'absolute',
          borderRadius: '50%',
          pointerEvents: 'none'
        });

        layer.appendChild(element);
        this.projectileElements.set(
          shot.id,
          element
        );
      }

      const themed = !!shot.artId && this.settings.graphicsQuality !== 'low' && this.settings.effectIntensity > 0 && !this.settings.reduceFlashes;
      const artKey = themed ? `${shot.artId}:${shot.equippedArt ? shot.color : ''}` : '';
      if (element.dataset['artKey'] !== artKey) {
        element.dataset['artKey'] = artKey;
        element.style.backgroundImage = themed ? projectileArt(combatArt(shot.artId!, shot.equippedArt ? shot.color : undefined)) : 'none';
        element.style.backgroundSize = 'contain';
        element.style.backgroundRepeat = 'no-repeat';
        element.style.borderRadius = themed ? '0' : '50%';
      }
      if (themed) {
        const width = Math.max(26, shot.size * 4.7), height = width * 34 / 68;
        element.style.width = `${width}px`;
        element.style.height = `${height}px`;
        element.style.backgroundColor = 'transparent';
        const angle = Math.atan2(shot.directionY,shot.directionX)*180/Math.PI;
        element.style.transform = `translate(${shot.x+shot.size/2-width/2}px,${shot.y+shot.size/2-height/2}px) rotate(${angle}deg)`;
      } else {
        element.style.width = `${shot.size}px`;
        element.style.height = `${shot.size}px`;
        element.style.backgroundColor = shot.color;
        element.style.transform = `translate(${shot.x}px,${shot.y}px)`;
      }
    }

    for (const [id, element] of this.projectileElements) {
      if (active.has(id)) continue;

      element.remove();
      this.projectileElements.delete(id);
    }
  }

  // ========================================
  // MINIMAPA — CINCO INIMIGOS VIVOS
  // ========================================

  private updateMiniMap(
    now: number,
    force = false
  ): void {
    if (
      !force &&
      now - this.lastMapSync < 150
    ) {
      return;
    }

    this.lastMapSync = now;

    if (this.player) {
      const p = this.forge.active ? this.player.getPosition() : (this.village.guild.returnPosition ?? this.player.getPosition());

      this.gameStateService.setPlayerPosition({
        x: p.x + this.player.getSize() / 2,
        y: p.y + this.player.getSize() / 2
      });
    }

    const objective = this.settings.showTutorials && this.settings.hints && !this.forge.active && !this.village.guild.active ? this.gameStateService.tutorialObjective() : null;
    let marker: {x:number;y:number} | null = null;
    if (objective === 'enemy') {
      const enemy = this.enemies.find(e => e.training && !e.isDead);
      if (enemy) marker = {x: enemy.x + enemy.size/2, y: enemy.y + enemy.size/2};
    } else if (objective === 'berries' && this.player) {
      const p = this.player.getPosition();
      let distance = Infinity;
      for (const bush of this.bushes()) {
        if (bush.harvested) continue;
        const x = bush.column*this.TILE + this.TILE/2, y = bush.row*this.TILE + this.TILE/2;
        const d = Math.hypot(p.x-x, p.y-y);
        if (d < distance) { distance = d; marker = {x,y}; }
      }
    }
    const previous = this.gameStateService.mapObjective();
    if (previous?.x !== marker?.x || previous?.y !== marker?.y) this.gameStateService.mapObjective.set(marker);
    this.gameStateService.setMapScene(this.forge.active ? 'cave' : 'world');
    this.gameStateService.setMapLevel(this.fountainPlayer.level());
    this.gameStateService.setMapMinerals(this.forge.mineralPositions);
    // Somente inimigos da cena atual, nunca os slimes exteriores na caverna.
    const positions = this.enemies
      .filter(enemy => !enemy.isDead && (this.forge.active ? enemy.caveTier > 0 : enemy.caveTier === 0))
      .map(enemy => ({
        x: enemy.x + enemy.size / 2,
        y: enemy.y + enemy.size / 2
      }));

    this.gameStateService.setEnemyPositions(
      positions
    );
  }


  // ========================================
  // GUIA VISUAL DO INIMIGO DO TUTORIAL
  // ========================================

  private updateTutorialEnemyGuide(): void {
    const guide = document.getElementById('enemy-guide');
    if (!guide) return;

    const dots = guide.querySelectorAll<HTMLElement>('.guide-dot');
    const tutorialEnemy = this.enemies.find(enemy => enemy.training);

    if (
      !this.tutorialEnemyGuideActive ||
      !this.player ||
      !tutorialEnemy ||
      tutorialEnemy.isDead
    ) {
      guide.style.display = 'none';

      for (const dot of dots) {
        dot.style.display = 'none';
      }

      return;
    }

    const playerPosition = this.player.getPosition();
    const playerSize = this.player.getSize();

    const playerCenterX = playerPosition.x + playerSize / 2;
    const playerCenterY = playerPosition.y + playerSize / 2;

    const enemyCenterX = tutorialEnemy.x + tutorialEnemy.size / 2;
    const enemyCenterY = tutorialEnemy.y + tutorialEnemy.size / 2;

    const dx = enemyCenterX - playerCenterX;
    const dy = enemyCenterY - playerCenterY;

    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);

    guide.style.left = `${playerCenterX}px`;
    guide.style.top = `${playerCenterY}px`;
    guide.style.width = `${distance}px`;
    guide.style.transform = `rotate(${angle}deg)`;
    guide.style.display = 'block';

    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      const position =
        this.GUIDE_START_OFFSET + i * this.GUIDE_DOT_SPACING;

      if (position >= distance - 25) {
        dot.style.display = 'none';
        continue;
      }

      dot.style.display = 'block';
      dot.style.left = `${position}px`;
    }
  }

  private hideTutorialEnemyGuide(): void {
    const guide = document.getElementById('enemy-guide');
    if (!guide) return;

    guide.style.display = 'none';

    const dots = guide.querySelectorAll<HTMLElement>('.guide-dot');
    for (const dot of dots) {
      dot.style.display = 'none';
    }
  }

  public startTutorialEnemyGuide(): void {
    this.tutorialEnemyGuideActive = true;
  }

  public stopTutorialEnemyGuide(): void {
    this.tutorialEnemyGuideActive = false;
    this.hideTutorialEnemyGuide();
  }

  // ========================================
  // CÂMERA
  // ========================================

  private updateCamera(): void {
    const camera =
      document.getElementById('camera');

    if (!camera || !this.player) return;

    const p = this.player.getPosition();
    const size = this.player.getSize();

    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;

    if (this.village.guild.active || this.forge.active) {
      const room = this.forge.active ? CAVE_ROOM : GUILD_ROOM;
      const axis = (view:number, origin:number, length:number, center:number):number =>
        view >= length ? (view-length)/2-origin : Math.max(view-origin-length,Math.min(-origin,view/2-center));
      this.cameraX=axis(screenWidth,room.x,room.w,p.x+size/2);
      this.cameraY=axis(screenHeight,room.y,room.h,p.y+size/2);
      camera.style.transform=`translate(${this.cameraX}px,${this.cameraY}px)`;
      return;
    }

    const camX = Math.max(
      Math.min(
        screenWidth - this.MAP_SIZE,
        0
      ),
      Math.min(
        0,
        screenWidth / 2 -
        (p.x + size / 2)
      )
    );

    const camY = Math.max(
      Math.min(
        screenHeight - this.MAP_SIZE,
        0
      ),
      Math.min(
        0,
        screenHeight / 2 -
        (p.y + size / 2)
      )
    );

    this.cameraX = camX;
    this.cameraY = camY;

    camera.style.transform =
      `translate(${camX}px,${camY}px)`;
  }

  // ========================================
  // LIMITE DO TUTORIAL
  // ========================================

  private checkTutorialBoundary(): void {
    if (!this.player) return;

    const p = this.player.getPosition();

    const atBoundary =
      p.x >= 2500 ||
      p.y >= 2500 ||
      p.x <= 0 ||
      p.y <= 0;

    if (
      atBoundary &&
      !this.playerWasAtBoundary
    ) {
      this.tutorialBoundary.emit();
    }

    this.playerWasAtBoundary = atBoundary;
  }

  // ========================================
  // LIMPEZA SEGURA — ANGULAR SSR
  // ========================================

  ngOnDestroy(): void {
    this.clearCombatVisuals();
    this.destroyed = true;
    this.discoveryAbort.abort();
    this.village.onDiscovery = undefined;
    if (this.weatherTimer !== null) clearInterval(this.weatherTimer);
    this.weatherTimer = null;
    this.weatherRequest?.abort();
    this.weatherRequest = null;
    if (isPlatformBrowser(this.platformId)) document.removeEventListener('visibilitychange', this.onWeatherVisibility);
    this.ruinsRoot?.remove();
    this.ruinsNotice?.remove();
    this.slimeRespawnElapsed.clear();
    if(this.fountainAccount.accountId() === this.worldOwner && this.player && !this.gameOver() && !this.village.guild.active && !this.forge.active && !this.fountain.active && !this.farm.active && !this.forge.trading) {const p=this.player.getPosition(); if(this.player.canRestorePosition(p.x,p.y))this.settings.rememberPosition(p.x,p.y);}
    if(this.fountainAccount.accountId() === this.worldOwner && this.settings.autoSave)this.settings.saveCheckpoint();
    this.fountain.destroy();
    this.farm.destroy();
    this.clearGuardianStrike();
    this.forge.destroy();
    this.village.destroy();

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    window.removeEventListener('pagehide',this.saveBeforeHide);
    window.removeEventListener('pointerdown',this.startMusic);
    window.removeEventListener('keydown',this.startMusic);
    this.audioService.stopMusic();
    if (this.animationFrameId) {
      cancelAnimationFrame(
        this.animationFrameId
      );

      this.animationFrameId = 0;
    }

    for (const element of this.projectileElements.values()) {
      element.remove();
    }

    this.projectileElements.clear();

    for (const shot of this.enemyShots) {
      shot.element.remove();
    }

    this.enemyShots = [];
    this.hitVolleyIds.clear();
  }
}