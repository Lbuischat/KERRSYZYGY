import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

import { Language } from './language.types';
import { translations, profileTranslations, ProfileText } from './translations';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'kerrsyzygy-ui-language';

  // Os nomes dos idiomas nunca são traduzidos para outro idioma.
  readonly options: ReadonlyArray<{ code: Language; label: string }> = [
    { code: 'en', label: 'English' },
    { code: 'pt', label: 'Português' },
    { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' },
    { code: 'de', label: 'Deutsch' },
    { code: 'ja', label: '日本語' },
    { code: 'ko', label: '한국어' },
    { code: 'zh-Hans', label: '简体中文' },
    { code: 'it', label: 'Italiano' },
    { code: 'ru', label: 'Русский' },
  ];

  readonly language = signal<Language>(this.readLanguage());
  readonly translations = translations;

  private readLanguage(): Language {
    if (isPlatformBrowser(this.platformId)) {
      try {
        const saved = localStorage.getItem(this.storageKey);
        return this.options.find(option => option.code === saved)?.code ?? 'en';
      } catch { /* Navegador sem acesso ao armazenamento. */ }
    }
    return 'en';
  }

  // Mantém o idioma da interface ao recarregar, sem modificar o progresso.
  setLanguage(language: Language): void {
    if (!this.options.some(option => option.code === language)) return;
    this.language.set(language);
    if (isPlatformBrowser(this.platformId)) {
      try { localStorage.setItem(this.storageKey, language); } catch { /* Preferência em memória. */ }
    }
  }

  currentLabel(): string {
    return this.options.find(option => option.code === this.language())?.label ?? 'English';
  }

  t() {
    return this.translations[this.language()];
  }

  // Catálogo local do perfil: sem chamadas à API durante o jogo.
  profileText(key: ProfileText): string {
    return profileTranslations[key][this.language()];
  }
}
