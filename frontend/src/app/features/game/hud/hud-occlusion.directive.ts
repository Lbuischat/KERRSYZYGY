
import { isPlatformBrowser } from '@angular/common';

import {
  AfterViewInit,
  Directive,
  ElementRef,
  Inject,
  NgZone,
  OnDestroy,
  PLATFORM_ID
} from '@angular/core';

@Directive({
  selector: '[appHudOcclusion]',
  standalone: true
})
export class HudOcclusionDirective
  implements AfterViewInit, OnDestroy {

  private frameId: number | null = null;
  private lastUpdate = 0;

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly zone: NgZone,
    @Inject(PLATFORM_ID)
    private readonly platformId: object
  ) {}

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      const tick = (time: number) => {
        // Verifica aproximadamente 12 vezes por segundo.
        if (time - this.lastUpdate >= 80) {
          this.lastUpdate = time;
          this.updatePanels();
        }

        this.frameId = requestAnimationFrame(tick);
      };

      this.frameId = requestAnimationFrame(tick);
    });
  }

  private updatePanels(): void {

    // Posição real do personagem na tela,
    // já considerando a câmera do jogo.
    const player =
      document.querySelector<HTMLElement>(
        '#player-character'
      ) ??
      document.querySelector<HTMLElement>('#player');

    const playerRect = player?.getBoundingClientRect();

    const panels =
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        '[data-hud-occlusion]'
      );

    panels.forEach(panel => {

      if (
        !playerRect ||
        playerRect.width <= 0 ||
        playerRect.height <= 0
      ) {
        panel.classList.remove('hud-player-covered');
        return;
      }

      const panelRect = panel.getBoundingClientRect();

      // Pequena margem para a transparência
      // começar antes de esconder o personagem.
      const margin = 12;

      const overlapping =
        playerRect.right + margin > panelRect.left &&
        playerRect.left - margin < panelRect.right &&
        playerRect.bottom + margin > panelRect.top &&
        playerRect.top - margin < panelRect.bottom;

      panel.classList.toggle(
        'hud-player-covered',
        overlapping
      );
    });
  }

  ngOnDestroy(): void {
    if (
      isPlatformBrowser(this.platformId) &&
      this.frameId !== null
    ) {
      cancelAnimationFrame(this.frameId);
    }

    this.host.nativeElement
      .querySelectorAll('[data-hud-occlusion]')
      .forEach(panel => {
        panel.classList.remove('hud-player-covered');
      });
  }
}
