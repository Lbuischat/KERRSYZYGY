import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from './language.service';
import { gameplayTranslations } from './gameplay.generated';
import type { Language } from './language.types';
import { CHARACTERS } from '../../features/game/player-info/character-catalog';

const characterNames = new Set(CHARACTERS.map(character => character.nome));

// Traduz apenas na apresentação. Nunca altera IDs, nomes persistidos ou efeitos.
export function gameplayText(text: string, language: Language): string {
  if (characterNames.has(text.trim())) return text;
  // Teclas e siglas de controle não são palavras traduzíveis.
  if (/^(?:LMB|RMB|MMB|WASD|[A-Z]|[0-9]+|F[0-9]{1,2}|ESC|SHIFT|CTRL|ALT)$/i.test(text.trim()) && (text.length === 1 || text === text.toUpperCase())) return text;
  if (!Object.prototype.hasOwnProperty.call(gameplayTranslations, text)) return text;
  return gameplayTranslations[text][language] ?? text;
}

@Pipe({ name: 'gameText', standalone: true, pure: false })
export class GameplayTextPipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  transform(text: string | null | undefined): string {
    return gameplayText(text ?? '', this.language.language());
  }
}
