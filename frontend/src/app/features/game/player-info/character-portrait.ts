
import { Component, Input } from '@angular/core';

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
  motion: { duration: number; lift: number; tilt: number; sway: number; squash: number };
}

// Shared atlas; catalog imports Personagem as a type, so no runtime cycle.
const PORTRAIT_IDS = ['aether','selene','kael','vesper','chrona','lumi','ravi','iris','nox','atlas','altair','draven','sagan','cygni','keiron','lyss','nyra','elowen','calypso','maelis'] as const;

@Component({
  selector: 'app-character-portrait',
  standalone: true,
  template: `<span class="portrait-art" role="img"
    [attr.aria-label]="'Retrato de ' + personagem.nome"
    [style.background-position]="position"
    [style.--portrait-accent]="personagem.colour"></span>`,
  styles: [`
    :host {display:block;aspect-ratio:1;min-width:0;max-width:100%;pointer-events:none;}
    .portrait-art {display:block;width:100%;height:100%;border-radius:inherit;
      background-color:#1a192b;background-image:url('/assets/sprites/character-portraits.webp');
      background-repeat:no-repeat;background-size:500% 400%;
      box-shadow:inset 0 0 0 1px var(--portrait-accent,#bda6ff);}
  `]
})
export class CharacterPortrait {
  @Input({ required: true }) personagem!: Personagem;
  get position(): string {
    const index = Math.max(0, PORTRAIT_IDS.findIndex(id => id === this.personagem.id));
    return `${(index % 5) * 25}% ${Math.floor(index / 5) * 100 / 3}%`;
  }
}
