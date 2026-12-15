import { GameplayTextPipe } from '../../../../services/language/gameplay-text';

import { CommonModule } from '@angular/common';
import { Component, inject, effect, ElementRef } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PlayerService } from '../../../../services/game-state/player.service';

@Component({
  selector: 'app-shop-button',
  standalone: true,
  imports: [GameplayTextPipe, CommonModule, RouterLink],
  templateUrl: './shop-button.html',
  styleUrl: './shop-button.css'
})
export class ShopButton {
  // Saldo real do jogador, atualizado pelas missões.
  readonly playerService = inject(PlayerService);
  private readonly host = inject(ElementRef<HTMLElement>);
  constructor() {
    let previous = this.playerService.credits();
    effect(() => {
      const value = this.playerService.credits();
      if (value === previous) return;
      previous = value;
      const amount = this.host.nativeElement.querySelector?.('.currency-amount');
      if (amount && typeof amount.animate === 'function' && typeof window !== 'undefined' &&
          !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
          !document.documentElement.classList.contains('ks-reduced-motion')) {
        amount.animate([{opacity: .7}, {opacity: 1}], {duration: 260});
      }
    });
  }
}
