import { DOCUMENT, Injectable, PLATFORM_ID, effect, inject, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AudioService } from '../../../services/audio/audio.service';
import { AccountSessionService } from '../../../services/account-session.service';

export type GraphicsQuality = 'low' | 'medium' | 'high';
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
  private position: {x:number;y:number} | null = null;
  constructor() {
    this.loadSettings();
    let active = this.account.accountId();
    effect(() => {
      const next = this.account.accountId();
      if(next===active)return;
      active=next;
      untracked(() => { this.position = null; this.loadSettings(); });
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
    el.style.setProperty('--ks-ui-scale', String([0.85,1,1.15][this.uiScale] ?? 1));
  }
  private saveSettings(): void {
    this.apply();
    const values = Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, this[k as keyof Preferences]]));
    try { this.storage()?.setItem(this.key, JSON.stringify(values)); } catch { /* storage blocked */ }
  }
  private loadSettings(): void {
    Object.assign(this, DEFAULTS);
    try {
      const raw = this.storage()?.getItem(this.key) ?? this.storage()?.getItem('kerrsyzygy-settings');
      const values = raw ? JSON.parse(raw) : {};
      for (const k of Object.keys(DEFAULTS) as (keyof Preferences)[]) {
        const v = values[k];
        if (k === 'graphicsQuality') { if (['low','medium','high'].includes(v)) this.graphicsQuality = v; }
        else if (typeof DEFAULTS[k] === 'boolean' && typeof v === 'boolean') Object.assign(this, {[k]:v});
        else if (typeof DEFAULTS[k] === 'number' && typeof v === 'number' && Number.isFinite(v)) {
          Object.assign(this, {[k]: Math.round(Math.max(k === 'difficulty' ? 1 : 0, Math.min(k === 'difficulty' ? 10 : k === 'uiScale' ? 2 : 100,v)))});
        }
      }
    } catch { /* defaults remain */ }
    this.apply();
  }
  resetDefaults(): void { Object.assign(this, DEFAULTS); this.saveSettings(); }
  setGraphicsQuality(value: GraphicsQuality): void { this.graphicsQuality = value; this.saveSettings(); }
  rememberPosition(x:number,y:number): void { if(this.position?.x!==x || this.position?.y!==y)this.position = {x,y}; }
  saveCheckpoint(): boolean {
    if (!this.position) return false;
    try { const store=this.storage(); if(!store)return false; const key=this.account.storageKey('kerrsyzygy-position-v1'); const value=JSON.stringify(this.position); if(store.getItem(key)!==value)store.setItem(key,value); return true; } catch { return false; }
  }
  readCheckpoint(): {x:number;y:number}|null {
    try { const p=JSON.parse(this.storage()?.getItem(this.account.storageKey('kerrsyzygy-position-v1')) ?? 'null');
      return p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.y>=0 && p.x<=2500 && p.y<=2500 ? p : null;
    } catch { return null; }
  }
  toggleDamageNumbers(): void { this.showDamageNumbers = !this.showDamageNumbers; this.saveSettings(); }
  toggleTutorials(): void { this.showTutorials = !this.showTutorials; this.saveSettings(); }
  toggleHints(): void { this.hints = !this.hints; this.saveSettings(); }
  toggleEnemyHealthBars(): void { this.enemyHealthBars = !this.enemyHealthBars; this.saveSettings(); }
  toggleAutoEquip(): void { this.autoEquip = !this.autoEquip; this.saveSettings(); }
  toggleAutoSave(): void { this.autoSave = !this.autoSave; this.saveSettings(); }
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
