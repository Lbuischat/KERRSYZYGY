import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from './language.service';
import { accountCloudText } from './account-cloud-text';
import { gameplayTranslations } from './gameplay.generated';
import type { Language } from './language.types';
import { CHARACTERS } from '../../features/game/player-info/character-catalog';

const characterNames = new Set(CHARACTERS.map(character => character.nome));

// As proteções são independentes do idioma; calculadas uma vez para o catálogo local.
// Textos fora do catálogo já retornam sem tradução e não precisam ser examinados.
const protectedCatalogTexts = new Set(Object.keys(gameplayTranslations).filter(text => {
  const trimmed = text.trim();
  if (characterNames.has(trimmed)) return true;
  // Teclas e siglas de controle não são palavras traduzíveis.
  return /^(?:LMB|RMB|MMB|WASD|[A-Z]|[0-9]+|F[0-9]{1,2}|ESC|SHIFT|CTRL|ALT)$/i.test(trimmed) && (text.length === 1 || text === text.toUpperCase());
}));

// Traduz apenas na apresentação. Nunca altera IDs, nomes persistidos ou efeitos.
export function gameplayText(text: string, language: Language): string {
  const local=accountCloudText(text,language);if(local!==undefined)return local;
  if (!Object.prototype.hasOwnProperty.call(gameplayTranslations, text) || protectedCatalogTexts.has(text)) return text;
  return gameplayTranslations[text][language] ?? text;
}

@Pipe({ name: 'gameText', standalone: true, pure: false })
export class GameplayTextPipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  transform(text: string | null | undefined): string {
    return gameplayText(text ?? '', this.language.language());
  }
}
