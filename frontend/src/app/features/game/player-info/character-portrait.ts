
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { characterAtlasPosition } from './character-catalog';

export type CharacterKind =
  | 'explorer'
  | 'oracle'
  | 'guardian'
  | 'hunter'
  | 'chrono'
  | 'android'
  | 'mechanic'
  | 'botanist'
  | 'shadow'
  | 'captain';

export interface Personagem {
  id: string;
  nome: string;
  classe: string;
  frase: string;
  descricao: string;
  estilo: string;
  tema: string;
  kind: CharacterKind;
  colour: string;
  skin: string;
  hair: string;
  armor: string;
  cape: string;
  personalidade: string;
  movimento: string;
  aparencia: 'masculina' | 'feminina';
  weapon: string;
  passive: { name: string; kind: 'speed' | 'regen' | 'defense' | 'dodge' | 'dash' | 'heal'; percent: number };
  motion: { duration: number; lift: number; tilt: number; sway: number; squash: number };
}

// O catálogo importa Personagem apenas como tipo, sem ciclo em runtime.

@Component({
  selector: 'app-character-portrait',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `<span class="portrait-art" role="img"
    [attr.aria-label]="'Retrato de ' + personagem.nome"
    [style.background-position]="position" [class.thumbnail]="thumbnail"
    [style.--portrait-accent]="personagem.colour"></span>`,
  styles: [`
    :host {display:block;aspect-ratio:1;min-width:0;max-width:100%;pointer-events:none;}
    .portrait-art.thumbnail {background-image:url('/assets/sprites/character-thumbnails.webp');}
    .portrait-art {display:block;width:100%;height:100%;border-radius:inherit;
      background-color:#1a192b;background-image:url('/assets/sprites/character-portraits.webp');
      background-repeat:no-repeat;background-size:500% 400%;
      image-rendering:auto;aspect-ratio:1;overflow:hidden;
      box-shadow:inset 0 0 0 1px var(--portrait-accent,#bda6ff);}
  `]
})
export class CharacterPortrait {
  @Input({ required: true }) personagem!: Personagem;
  @Input() thumbnail = false;
  get position(): string {
    return characterAtlasPosition(this.personagem.id);
  }
}
