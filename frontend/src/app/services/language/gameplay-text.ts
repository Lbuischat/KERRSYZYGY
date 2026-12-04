import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from './language.service';
import { gameplayTranslations } from './gameplay.generated';
import type { Language } from './language.types';

// Traduz apenas na apresentação. Nunca altera IDs, nomes persistidos ou efeitos.
export function gameplayText(text: string, language: Language): string {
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
