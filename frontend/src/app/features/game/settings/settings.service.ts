import { DOCUMENT, Injectable, PLATFORM_ID, effect, inject, signal, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AudioService } from '../../../services/audio/audio.service';
import { AccountSessionService } from '../../../services/backend/account-session.service';
import { readCloudPreferences } from './cloud-preferences';
import { CheckpointAutoSave, checkedCheckpoint, samePosition } from './checkpoint-autosave';
import { readGuestSettings } from '../../../services/backend/guest-transfer';
import { PreferenceAutoSave } from './preference-autosave';
import { GamePersistenceService } from '../../../services/backend/game-persistence.service';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type HudMode = 'full' | 'normal' | 'minimal';
const DEFAULTS = {
  showDamageNumbers: true,
  showTutorials: true,
  hints: true,
  enemyHealthBars: true,
  autoEquip: false,
  autoSave: true,
  difficulty: 1,
  masterVolume: 100,
  musicVolume: 100,
  sfxVolume: 100,
  environmentVolume: 100,
  monstersVolume: 100,
  natureVolume: 100,
  subtitles: false,
  muteAll: false,
  reduceFlashes: false,
  screenShake: true,
  motionBlur: false,
  colorBlindMode: false,
  uiScale: 1,
  autoPickup: false,
  reducedKeybinds: false,
  clickToWalk: false,
  graphicsQuality: 'medium' as GraphicsQuality,
  hudMode: 'normal' as HudMode,
  inventoryKey: 'i' as 'i' | 'b',
  mapKey: 'm' as 'm' | 'g',
  highContrast: false,
  reducedMotion: false,
  effectIntensity: 1,
};
type Preferences = typeof DEFAULTS;
@Injectable({ providedIn: 'root' })
export class GameSettingsService {
  private readonly account = inject(AccountSessionService);
  private readonly audioService = inject(AudioService);
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  showDamageNumbers = DEFAULTS.showDamageNumbers;
  showTutorials = DEFAULTS.showTutorials;
  hints = DEFAULTS.hints;
  enemyHealthBars = DEFAULTS.enemyHealthBars;
  autoEquip = DEFAULTS.autoEquip;
  autoSave = DEFAULTS.autoSave;
  difficulty = DEFAULTS.difficulty;
  masterVolume = DEFAULTS.masterVolume;
  musicVolume = DEFAULTS.musicVolume;
  sfxVolume = DEFAULTS.sfxVolume;
  environmentVolume = DEFAULTS.environmentVolume;
  monstersVolume = DEFAULTS.monstersVolume;
  natureVolume = DEFAULTS.natureVolume;
  subtitles = DEFAULTS.subtitles;
  muteAll = DEFAULTS.muteAll;
  reduceFlashes = DEFAULTS.reduceFlashes;
  screenShake = DEFAULTS.screenShake;
  motionBlur = DEFAULTS.motionBlur;
  colorBlindMode = DEFAULTS.colorBlindMode;
  uiScale = DEFAULTS.uiScale;
  autoPickup = DEFAULTS.autoPickup;
  reducedKeybinds = DEFAULTS.reducedKeybinds;
  clickToWalk = DEFAULTS.clickToWalk;
  graphicsQuality = DEFAULTS.graphicsQuality;
  hudMode = DEFAULTS.hudMode;
  inventoryKey = DEFAULTS.inventoryKey;
  mapKey = DEFAULTS.mapKey;
  highContrast = DEFAULTS.highContrast;
  reducedMotion = DEFAULTS.reducedMotion;
  effectIntensity = DEFAULTS.effectIntensity;
  private position: {x:number;y:number;owner:string|null} | null = null;
  private readonly cloud = inject(GamePersistenceService);
  private settingsOwner = this.account.accountId();
  private autoSession: PreferenceAutoSave<Preferences> | null = null;
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
  readonly cloudAutoEnabled = signal(false);
  readonly checkpointAutoEnabled=signal(false);
  readonly checkpointAutoBusy=signal(false);
  readonly checkpointAutoMessage=signal('');
  private checkpointSync:CheckpointAutoSave|null=null;
  private checkpointLastAttempt=0;
  async enableCheckpointAutoSave():Promise<void>{
    if(this.checkpointAutoBusy()||this.checkpointAutoEnabled()||!this.autoSave)return;
    const owner=this.account.accountId(),token=this.account.getAccessToken();
    if(!owner||!token||this.settingsOwner!==owner)return;
    const current=()=>this.account.accountId()===owner&&this.account.getAccessToken()===token&&this.settingsOwner===owner;
    const local=this.readCheckpoint();this.checkpointAutoBusy.set(true);
    try{const remote=checkedCheckpoint(await this.cloud.getCloudCheckpoint());if(!current())return;
      if(!local||!samePosition(local,remote.position)||!samePosition(local,this.readCheckpoint()))throw new Error('Save or restore the checkpoint manually before enabling automatic sync.');
      this.checkpointSync=new CheckpointAutoSave(owner,token,remote);this.checkpointAutoEnabled.set(true);this.checkpointLastAttempt=Date.now();this.checkpointAutoMessage.set('Automatic checkpoint sync enabled.');
    }catch(error){if(current())this.checkpointAutoMessage.set(error instanceof Error?error.message:'Checkpoint sync unavailable.');}
    finally{this.checkpointAutoBusy.set(false);}
  }
  disableCheckpointAutoSave(message=''):void{this.checkpointSync=null;this.checkpointAutoEnabled.set(false);this.checkpointAutoMessage.set(message);}
  private async flushCheckpoint():Promise<void>{
    const sync=this.checkpointSync;if(!sync||this.checkpointAutoBusy()||!this.autoSave||Date.now()-this.checkpointLastAttempt<30000)return;
    const current=()=>this.checkpointSync===sync&&this.account.accountId()===sync.owner&&this.account.getAccessToken()===sync.token&&this.settingsOwner===sync.owner;
    if(!current()){this.disableCheckpointAutoSave();return;}
    const next=sync.next(this.readCheckpoint());if(!next)return;
    this.checkpointLastAttempt=Date.now();this.checkpointAutoBusy.set(true);
    try{const result=await this.cloud.saveCloudCheckpoint(sync.owner,next.revision,next.position);if(!current())return;sync.confirm(next,result);this.checkpointAutoMessage.set('Cloud checkpoint saved.');}
    catch{if(current())this.disableCheckpointAutoSave('Automatic checkpoint sync paused. Compare the saves before retrying.');}
    finally{this.checkpointAutoBusy.set(false);}
  }
  readGuestPreferences():Preferences|null{
    const store=this.storage();if(!store||!this.account.getAccessToken())return null;
    try{const raw=readGuestSettings(store);if(!raw)return null;return this.parseCloudPreferences({revision:0,preferences:raw}).preferences;}catch{return null;}
  }

  readonly cloudAutoBusy = signal(false);
  readonly cloudAutoMessage = signal('');

  // Explicit opt-in for the current login only. Never import settings silently.
  async enableCloudAutoSave(): Promise<void> {
    if (this.cloudAutoBusy() || this.cloudAutoEnabled()) return;
    const owner = this.account.accountId(), token = this.account.getAccessToken();
    if (!owner || !token || this.settingsOwner !== owner) return;
    const local = this.snapshotPreferences();
    const current = () => this.account.accountId() === owner && this.account.getAccessToken() === token && this.settingsOwner === owner;
    this.cloudAutoBusy.set(true);
    try {
      const remote = this.parseCloudPreferences(await this.cloud.getCloudPreferences());
      if (!current()) return;
      if (JSON.stringify(local) !== JSON.stringify(this.snapshotPreferences())) throw new Error('Settings changed.');
      if (!remote.preferences || JSON.stringify(remote.preferences) !== JSON.stringify(local)) {
        this.cloudAutoMessage.set('Save or restore cloud settings manually before enabling automatic sync.');
        return;
      }
      this.autoSession = new PreferenceAutoSave(owner,token,remote.revision,local);
      this.cloudAutoEnabled.set(true);
      this.cloudAutoMessage.set('Automatic cloud settings sync enabled for this session.');
    } catch { if (current()) this.cloudAutoMessage.set('Cloud settings unavailable. Local settings preserved.'); }
    finally { this.cloudAutoBusy.set(false); }
  }
  disableCloudAutoSave(message = ''): void {
    if (this.autoTimer !== null) clearTimeout(this.autoTimer);
    this.autoTimer = null;
    this.autoSession = null;
    this.cloudAutoEnabled.set(false);
    this.cloudAutoMessage.set(message);
  }
  private scheduleCloudSettings(): void {
    if (!this.autoSession || this.cloudAutoBusy()) return;
    if (this.autoTimer !== null) clearTimeout(this.autoTimer);
    this.autoTimer = setTimeout(() => { this.autoTimer = null; void this.flushCloudSettings(); }, 1000);
  }
  private async flushCloudSettings(): Promise<void> {
    const sync = this.autoSession;
    if (!sync || this.cloudAutoBusy()) return;
    const current = () => this.autoSession === sync && sync.matches(this.account.accountId(),this.account.getAccessToken()) && this.settingsOwner === sync.accountId;
    if (!current()) { this.disableCloudAutoSave(); return; }
    const pending = sync.next(this.snapshotPreferences());
    if (!pending) return;
    this.cloudAutoBusy.set(true);
    try {
      const result = this.parseCloudPreferences(await this.cloud.saveCloudPreferences(sync.accountId,pending.revision,pending.preferences,true));
      if (!current()) return;
      sync.confirm(pending,result);
      this.cloudAutoMessage.set('Cloud settings saved.');
    } catch {
      if (current()) this.disableCloudAutoSave('Automatic sync paused. Save or restore manually after checking cloud settings.');
    } finally {
      this.cloudAutoBusy.set(false);
      if (current() && sync.next(this.snapshotPreferences())) this.scheduleCloudSettings();
    }
  }
  constructor() {
    this.loadSettings();
    let active = this.account.accountId();
    effect(() => {
      const next = this.account.accountId();
      if(next===active)return;
      active=next;
      untracked(() => { this.disableCloudAutoSave(); this.disableCheckpointAutoSave(); this.position = null; this.settingsOwner = next; this.loadSettings(); });
    });
  }
  get difficultyMultiplier(): number { return 1 + (this.difficulty - 1) * 0.10; }
  private get key(): string { return this.account.storageKey('kerrsyzygy-settings'); }
  private storage(): Storage | null { if (!isPlatformBrowser(this.platformId)) return null; try { return this.doc.defaultView?.localStorage ?? null; } catch { return null; } }
  private apply(): void {
    const a = this.audioService;
    a.setMasterVolume(this.masterVolume/100); a.setMusicVolume(this.musicVolume/100);
    a.setSfxVolume(this.sfxVolume/100); a.setEnvironmentVolume(this.environmentVolume/100);
    a.setMonstersVolume(this.monstersVolume/100); a.setNatureVolume(this.natureVolume/100);
    a.setMuted(this.muteAll); a.setSubtitles(this.subtitles);
    if (!isPlatformBrowser(this.platformId)) return;
    const el = this.doc.documentElement;
    if (!el || !el.classList || !el.style) return;
    el.classList.toggle('ks-hide-damage', !this.showDamageNumbers);
    el.classList.toggle('ks-hide-enemy-health', !this.enemyHealthBars);
    el.classList.toggle('ks-hide-hints', !this.hints);
    el.classList.toggle('ks-hide-tutorials', !this.showTutorials);
    el.classList.toggle('ks-reduce-flashes', this.reduceFlashes);
    el.classList.toggle('ks-colorblind', this.colorBlindMode);
    el.setAttribute('data-ks-graphics', this.graphicsQuality);
    el.classList.toggle('ks-high-contrast', this.highContrast);
    el.classList.toggle('ks-reduced-motion', this.reducedMotion);
    el.setAttribute('data-ks-effects', String(this.effectIntensity));
    el.style.setProperty('--ks-effects-opacity', String([0.25, 0.65, 1][this.effectIntensity] ?? 0.65));
    el.style.setProperty('--ks-ui-scale', String([0.85,1,1.15][this.uiScale] ?? 1));
  }
  snapshotPreferences(): Preferences {
    return Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, this[k as keyof Preferences]])) as Preferences;
  }
  parseCloudPreferences(raw: unknown) { return readCloudPreferences(raw, DEFAULTS); }
  applyCloudPreferences(raw: unknown): boolean {
    if (this.settingsOwner !== this.account.accountId()) return false;
    const cloud = this.parseCloudPreferences(raw);
    if (!cloud.preferences) return false;
    Object.assign(this, cloud.preferences);
    this.saveSettings();
    const stored = this.storage()?.getItem(this.key);
    if (!stored || JSON.stringify(JSON.parse(stored)) !== JSON.stringify(this.snapshotPreferences())) throw new Error('Local settings storage not confirmed.');
    return true;
  }
  private saveSettings(): void {
    if (this.settingsOwner !== this.account.accountId()) return;
    this.apply();
    const values = Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, this[k as keyof Preferences]]));
    try { this.storage()?.setItem(this.key, JSON.stringify(values)); } catch { /* storage blocked */ }
    this.scheduleCloudSettings();
  }
  private loadSettings(): void {
    Object.assign(this, DEFAULTS);
    try {
      const raw = this.storage()?.getItem(this.key) ?? (!this.account.accountId() ? this.storage()?.getItem('kerrsyzygy-settings') : null);
      const values = raw ? JSON.parse(raw) : {};
      for (const k of Object.keys(DEFAULTS) as (keyof Preferences)[]) {
        const v = values[k];
        if (k === 'graphicsQuality') { if (['low','medium','high'].includes(v)) this.graphicsQuality = v; }
        else if (k === 'inventoryKey') { if (v === 'i' || v === 'b') this.inventoryKey = v; }
        else if (k === 'mapKey') { if (v === 'm' || v === 'g') this.mapKey = v; }
        else if (k === 'hudMode') { if (['full','normal','minimal'].includes(v)) this.hudMode = v; }
        else if (typeof DEFAULTS[k] === 'boolean' && typeof v === 'boolean') Object.assign(this, {[k]:v});
        else if (typeof DEFAULTS[k] === 'number' && typeof v === 'number' && Number.isFinite(v)) {
          Object.assign(this, {[k]: Math.round(Math.max(k === 'difficulty' ? 1 : 0, Math.min(k === 'difficulty' ? 10 : (k === 'uiScale' || k === 'effectIntensity') ? 2 : 100,v)))});
        }
      }
    } catch { /* defaults remain */ }
    this.apply();
  }
  resetDefaults(): void { Object.assign(this, DEFAULTS); this.saveSettings(); }
  setInventoryKey(value: 'i' | 'b'): void { this.inventoryKey = value; this.saveSettings(); }
  setMapKey(value: 'm' | 'g'): void { this.mapKey = value; this.saveSettings(); }
  setHudMode(value: HudMode): void { this.hudMode = value; this.saveSettings(); }
  toggleHighContrast(): void { this.highContrast = !this.highContrast; this.saveSettings(); }
  toggleReducedMotion(): void { this.reducedMotion = !this.reducedMotion; this.saveSettings(); }
  setEffectIntensity(value: number): void { this.effectIntensity = Math.max(0, Math.min(2, Math.round(value))); this.saveSettings(); }
  setGraphicsQuality(value: GraphicsQuality): void { this.graphicsQuality = value; this.saveSettings(); }
  rememberPosition(x:number,y:number): void {
    const owner = this.account.accountId();
    if (this.settingsOwner !== owner || !Number.isFinite(x) || !Number.isFinite(y) || x<0 || y<0 || x>2500 || y>2500) return;
    if(this.position?.x!==x || this.position?.y!==y || this.position?.owner!==owner)this.position = {x,y,owner};
  }
  saveCheckpoint(): boolean {
    if (!this.position || this.position.owner !== this.account.accountId() || this.settingsOwner !== this.position.owner) return false;
    try { const store=this.storage(); if(!store)return false; const key=this.account.storageKey('kerrsyzygy-position-v1'); const value=JSON.stringify({x:this.position.x,y:this.position.y}); if(store.getItem(key)!==value)store.setItem(key,value); void this.flushCheckpoint(); return true; } catch { return false; }
  }
  readCheckpoint(): {x:number;y:number}|null {
    try { const p=JSON.parse(this.storage()?.getItem(this.account.storageKey('kerrsyzygy-position-v1')) ?? 'null');
      return p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.y>=0 && p.x<=2500 && p.y<=2500 ? p : null;
    } catch { return null; }
  }
  restoreCloudCheckpoint(owner:string, position:{x:number;y:number}):boolean {
    if(this.account.accountId()!==owner || this.settingsOwner!==owner || !this.account.getAccessToken() ||
       !Number.isFinite(position.x)||!Number.isFinite(position.y)||position.x<0||position.y<0||position.x>2500||position.y>2500) return false;
    try {
      const store=this.storage(); if(!store)return false;
      store.setItem(this.account.storageKey('kerrsyzygy-position-v1'),JSON.stringify(position));
      this.position={...position,owner};
      return true; // GameWorld will collision-check before restoring the position.
    }catch{return false;}
  }
  toggleDamageNumbers(): void { this.showDamageNumbers = !this.showDamageNumbers; this.saveSettings(); }
  toggleTutorials(): void { this.showTutorials = !this.showTutorials; this.saveSettings(); }
  toggleHints(): void { this.hints = !this.hints; this.saveSettings(); }
  toggleEnemyHealthBars(): void { this.enemyHealthBars = !this.enemyHealthBars; this.saveSettings(); }
  toggleAutoEquip(): void { this.autoEquip = !this.autoEquip; this.saveSettings(); }
  toggleAutoSave(): void { this.autoSave = !this.autoSave; if(!this.autoSave)this.disableCheckpointAutoSave(); this.saveSettings(); }
  toggleSubtitles(): void { this.subtitles = !this.subtitles; this.saveSettings(); }
  toggleMuteAll(): void { this.muteAll = !this.muteAll; this.saveSettings(); }
  toggleReduceFlashes(): void { this.reduceFlashes = !this.reduceFlashes; this.saveSettings(); }
  toggleScreenShake(): void { this.screenShake = !this.screenShake; this.saveSettings(); }
  toggleMotionBlur(): void { this.motionBlur = !this.motionBlur; this.saveSettings(); }
  toggleColorBlindMode(): void { this.colorBlindMode = !this.colorBlindMode; this.saveSettings(); }
  toggleAutoPickup(): void { this.autoPickup = !this.autoPickup; this.saveSettings(); }
  toggleReducedKeybinds(): void { this.reducedKeybinds = !this.reducedKeybinds; this.saveSettings(); }
  toggleClickToWalk(): void { this.clickToWalk = !this.clickToWalk; this.saveSettings(); }
  setMasterVolume(value:number): void { this.masterVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setMusicVolume(value:number): void { this.musicVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setSfxVolume(value:number): void { this.sfxVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setEnvironmentVolume(value:number): void { this.environmentVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setMonstersVolume(value:number): void { this.monstersVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setNatureVolume(value:number): void { this.natureVolume = Math.max(0,Math.min(100,Math.round(value))); this.saveSettings(); }
  setDifficulty(value:number): void { this.difficulty = Math.max(1,Math.min(10,Math.round(value))); this.saveSettings(); }
  setUiScale(value:number): void { this.uiScale = Math.max(0,Math.min(2,Math.round(value))); this.saveSettings(); }
}
