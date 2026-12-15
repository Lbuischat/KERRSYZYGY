import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class AudioService {
  readonly caption = signal('');
  private subtitles = false;
  private captionTimer?: ReturnType<typeof setTimeout>;
  private activeSounds = new Map<HTMLAudioElement,string>();
  private riverDistance = Infinity;
  setSubtitles(enabled:boolean):void { this.subtitles=enabled; if(!enabled)this.caption.set(''); }
  private showCaption(sound:string):void {
    if (!this.subtitles) return;
    const labels: Record<string,string> = {'player.attack':'[Attack]','player.dash':'[Dash]','player.hurt':'[Player hurt]','enemy.attack':'[Slime attack]','enemy.death':'[Slime defeated]','environment.bush':'[Leaves rustling]'};
    const text=labels[sound] ?? (sound.startsWith('item.')?'[Item collected]':'');
    if(!text)return; this.caption.set(text); clearTimeout(this.captionTimer); this.captionTimer=setTimeout(()=>this.caption.set(''),1800);
  }
  private refreshEffects():void {
    for(const [audio,sound] of this.activeSounds) audio.volume=this.muted?0:this.masterVolume*this.getCategoryVolume(sound)*(this.soundVolumes[sound]??1);
    if(this.riverAudio)this.riverAudio.volume=this.muted?0:Math.max(0,1-this.riverDistance/500)*this.masterVolume*this.environmentVolume;
  }
  private music: HTMLAudioElement | null = null;
  private riverAudio: HTMLAudioElement | null = null;

  musicVolume = 0.5;
  sfxVolume = 0.5;

  environmentVolume = 0.7;
  monstersVolume = 0.7;
  natureVolume = 0.7;

  masterVolume = 1;

  muted = false;

  private readonly sounds: Record<string, string> = {
    // Music
    'music.title': 'audio/music/title.mp3',
    'music.world': 'audio/music/aster-world.wav',
    'music.combat': 'audio/music/combat.mp3',

    // Player
    'player.attack': 'audio/player/attack.wav',
    'player.dash': 'audio/player/dash.wav',
    'player.hurt': 'audio/player/hurt.wav',

    // Item pickup
    'item.pop1': 'audio/item/pop1.wav',
    'item.pop2': 'audio/item/pop2.wav',
    'item.pop3': 'audio/item/pop3.wav',
    'item.pop4': 'audio/item/pop4.wav',
    'item.pop5': 'audio/item/pop5.wav',

    // Enemy
    'enemy.attack': 'audio/enemy/attack.wav',
    'enemy.death': 'audio/enemy/death.wav',

    // Environment
    'environment.river': 'audio/environment/river.mp3',
    'environment.bush': 'audio/environment/bush.wav',

    // UI
    'ui.click': 'audio/ui/click.wav',
    'ui.open': 'audio/ui/open.wav',
    'ui.close': 'audio/ui/close.wav',
  };

  // ================================================================
  // INDIVIDUAL SOUND VOLUMES
  // ================================================================

  private readonly soundVolumes: Record<string, number> = {
    // Player
    'player.attack': 0.7,
    'player.dash': 0.3,
    'player.hurt': 0.8,

    //items-pick up
    'item.pop1': 0.7,
    'item.pop2': 0.7,
    'item.pop3': 0.7,
    'item.pop4': 0.7,
    'item.pop5': 0.7,

    // Enemy
    'enemy.attack': 0.7,
    'enemy.death': 0.8,

    // Environment
    'environment.bush': 0.7,

    // UI
    'ui.click': 0.5,
    'ui.open': 0.5,
    'ui.close': 0.5,
  };

  // ================================================================
  // SOUND CATEGORY
  // ================================================================

  private getCategoryVolume(sound: string): number {
    if (sound.startsWith('enemy.')) {
      return this.monstersVolume;
    }

    if (sound.startsWith('environment.river')) {
      return this.environmentVolume;
    }

    if (sound.startsWith('environment.')) {
      return this.natureVolume;
    }

    return this.sfxVolume;
  }

  // ================================================================
  // SOUND EFFECTS
  // ================================================================

  playSfx(sound: string): void {
    const path = this.sounds[sound];

    if (path) this.showCaption(sound);
    if (!path || this.muted || typeof Audio === 'undefined') {
      return;
    }

    const audio = new Audio(path);

    const individualVolume = this.soundVolumes[sound] ?? 1;

    const categoryVolume = this.getCategoryVolume(sound);

    audio.volume = this.masterVolume * categoryVolume * individualVolume;

    this.activeSounds.set(audio,sound);
    const cleanup=()=>this.activeSounds.delete(audio);
    audio.addEventListener('ended',cleanup,{once:true});
    audio.addEventListener('error',cleanup,{once:true});
    audio.play().catch(cleanup);
  }

  playItemPickup(): void {
    const pops = [
      'item.pop1',
      'item.pop2',
      'item.pop3',
      'item.pop4',
      'item.pop5',
    ];

    const randomIndex = Math.floor(
      Math.random() * pops.length
    );

    this.playSfx(pops[randomIndex]);
  }

  // ================================================================
  // MUSIC
  // ================================================================

  playMusic(sound: string): void {
    const path = this.sounds[sound];

    if (!path || typeof Audio === 'undefined') {
      return;
    }

    this.stopMusic();

    this.music = new Audio(path);

    this.music.loop = true;

    this.updateMusicVolume();

    this.music.play().catch(() => {
      // Browser blocked autoplay.
    });
  }

  stopMusic(): void {
    if (!this.music) {
      return;
    }

    this.music.pause();
    this.music.currentTime = 0;
    this.music = null;
  }

  // ================================================================
  // RIVER AMBIENT AUDIO
  // ================================================================

  updateRiverVolume(distance: number): void {
    this.riverDistance = distance;
    const hearingDistance = 500;

    if (distance >= hearingDistance || this.muted) {
      if (this.riverAudio) {
        this.riverAudio.volume = 0;
      }

      return;
    }

    if (!this.riverAudio) {
      const path = this.sounds['environment.river'];

      if (!path) {
        return;
      }

      this.riverAudio = new Audio(path);

      this.riverAudio.loop = true;

      this.riverAudio.play().catch(() => {
        // Browser blocked playback.
      });
    }

    const proximity = 1 - distance / hearingDistance;

    this.riverAudio.volume = proximity * this.masterVolume * this.environmentVolume;
  }

  stopRiver(): void {
    if (!this.riverAudio) {
      return;
    }

    this.riverAudio.pause();
    this.riverAudio.currentTime = 0;
    this.riverAudio = null;
    this.riverDistance = Infinity;
  }

  // ================================================================
  // VOLUME
  // ================================================================

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));

    this.updateMusicVolume();
    this.refreshEffects();

    if (this.riverAudio) {
      // River gets recalculated by the player
      // on the next game frame.
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));

    this.updateMusicVolume();
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.refreshEffects();
  }

  setEnvironmentVolume(volume: number): void {
    this.environmentVolume = Math.max(0, Math.min(1, volume));
    this.refreshEffects();
  }

  setMonstersVolume(volume: number): void {
    this.monstersVolume = Math.max(0, Math.min(1, volume));
    this.refreshEffects();
  }

  setNatureVolume(volume: number): void {
    this.natureVolume = Math.max(0, Math.min(1, volume));
    this.refreshEffects();
  }

  private updateMusicVolume(): void {
    if (!this.music) {
      return;
    }

    this.music.volume = this.muted ? 0 : this.masterVolume * this.musicVolume;
  }

  // ================================================================
  // MUTE
  // ================================================================

  setMuted(muted: boolean): void {
    this.muted = muted;

    this.updateMusicVolume();

    this.refreshEffects();
  }

  toggleMute(): void {
    this.setMuted(!this.muted);
  }

  isMuted(): boolean {
    return this.muted;
  }
}
