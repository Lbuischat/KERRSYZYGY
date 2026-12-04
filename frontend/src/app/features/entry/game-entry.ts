
import { Component, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Title } from '../title/title';
import { Login } from '../auth/login/login';

import { LanguageService } from '../../services/language/language.service';
import { Language } from '../../services/language/language.types';

@Component({
  selector: 'app-game-entry',
  imports: [Title, Login],
  templateUrl: './game-entry.html',
  styleUrl: './game-entry.css',
})
export class GameEntry {
  showLogin = signal(false);
  isTransitioning = signal(false);
  showLanguages = signal(false);

  private readonly transitionDuration = 1200;

  constructor(
    public readonly languageService: LanguageService,
    private readonly route: ActivatedRoute
  ) {
    // Retorna diretamente ao login após criar uma conta.
    if (this.route.snapshot.queryParamMap.get('login') === '1') {
      this.showLogin.set(true);
    }
  }

  enterLogin(): void {
    if (this.isTransitioning()) {
      return;
    }

    this.isTransitioning.set(true);
    this.showLanguages.set(false);

    setTimeout(() => {
      this.showLogin.set(true);
    }, this.transitionDuration);
  }

  toggleLanguages(): void {
    this.showLanguages.update((value) => !value);
  }

  changeLanguage(language: Language): void {
    this.languageService.setLanguage(language);
    this.showLanguages.set(false);
  }

    // Exibe o nome do idioma atualmente selecionado.
  currentLanguageLabel(): string {
    switch (this.languageService.language()) {
      case 'en':
        return 'English';
      case 'pt':
        return 'Português';
      case 'es':
        return 'Español';
      case 'fr':
        return 'Français';
      case 'de':
        return 'Deutsch';
      case 'ja':
        return '日本語';
      case 'ko':
        return '한국어';
      case 'zh-Hans':
        return '简体中文';
      case 'it':
        return 'Italiano';
      case 'ru':
        return 'Русский';
      default:
        return 'English';
    }
  }
}
