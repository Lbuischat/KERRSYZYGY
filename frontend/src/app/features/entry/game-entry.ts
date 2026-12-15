
import { Component, HostListener, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Title } from '../title/title';
import { Login } from '../auth/login/login';

import { LanguageService } from '../../services/language/language.service';
import { GameplayTextPipe } from '../../services/language/gameplay-text';
import { Language } from '../../services/language/language.types';

@Component({
  selector: 'app-game-entry',
  imports: [Title, Login, GameplayTextPipe],
  templateUrl: './game-entry.html',
  styleUrl: './game-entry.css',
})
export class GameEntry implements OnDestroy {
  showLogin = signal(false);
  isTransitioning = signal(false);
  showLanguages = signal(false);

  private readonly transitionDuration = 1200;
  private transitionTimer?: ReturnType<typeof setTimeout>;

  constructor(
    public readonly languageService: LanguageService,
    readonly route: ActivatedRoute
  ) {
    // Retorna diretamente ao login após criar uma conta.
    if (this.route.snapshot.queryParamMap.get('login') === '1') {
      this.showLogin.set(true);
    }
  }

  enterLogin(): void {
    if (this.isTransitioning() || this.showLogin()) {
      return;
    }

    this.isTransitioning.set(true);
    this.showLanguages.set(false);

    this.transitionTimer = setTimeout(() => {
      this.showLogin.set(true);
    }, this.transitionDuration);
  }

  // Enter e Espaço só avançam na capa, nunca em campos de login ou no menu.
  @HostListener('document:keydown', ['$event'])
  onEntryKey(event: KeyboardEvent): void {
    if (event.repeat || event.isComposing || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
        (event.key !== 'Enter' && event.key !== ' ') || this.showLogin() || this.isTransitioning() || this.showLanguages()) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input,textarea,select,button,a,[contenteditable=true],[role=button]')) return;
    event.preventDefault();
    this.enterLogin();
  }

  ngOnDestroy(): void {
    if (this.transitionTimer !== undefined) clearTimeout(this.transitionTimer);
  }

  toggleLanguages(): void {
    this.showLanguages.update((value) => !value);
  }

  changeLanguage(language: Language): void {
    this.languageService.setLanguage(language);
    this.showLanguages.set(false);
  }

  currentLanguageLabel(): string {
    return this.languageService.currentLabel();
  }
}
