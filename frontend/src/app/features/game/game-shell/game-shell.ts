import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { GameSettingsService } from '../settings/settings.service';
import { AudioService } from '../../../services/audio/audio.service';

import {
  AfterViewInit,
  Component,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  signal,
  PLATFORM_ID
} from '@angular/core';

import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { GameStateService } from '../../../services/game-state/game-state.service';

import { Hud } from '../hud/hud';
import { GameWorld } from '../game-world/game-world';
import { Inventory } from '../hud/inventory/inventory';
import { tutorial } from '../tutorial/tutorial';

import { FocusMode } from '../../tasks/focus-mode/focus-mode';

import { FocusSessionService } from '../../../services/tasks/focus-session';
import { PlayerService } from '../../../services/game-state/player.service';
import { resolveCharacter, SPRITES, type SpritePalette, type AccessoryKind } from '../player-info/character-catalog';

// ========================================
// GAME SHELL COMPONENT
// ========================================

@Component({
  selector: 'app-game-shell',
  standalone: true,
  imports: [GameplayTextPipe, 
    Hud,
    GameWorld,
    Inventory,
    tutorial,
    FocusMode
  ],
  templateUrl: './game-shell.html',
  styleUrl: './game-shell.css'
})
export class GameShell implements AfterViewInit, OnDestroy {

  private readonly router = inject(Router);

  readonly settings = inject(GameSettingsService);
  readonly audio = inject(AudioService);
  readonly focusService = inject(FocusSessionService);
  readonly playerService = inject(PlayerService);

  // ========================================
  // COMPONENT REFERENCES
  // ========================================

  @ViewChild(GameWorld)
  gameWorld?: GameWorld;

  @ViewChild(tutorial)
  tutorialCmp?: tutorial;

  // ========================================
  // UI STATE
  // ========================================

  readonly worldState = inject(GameStateService);
  private readonly platformId = inject(PLATFORM_ID);
  readonly worldReady = signal(false);
  private entryFrame = 0;
  inventoryOpen = false;
  tutorialMessageVisible = false;

  private tutorialMessageTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.worldState.resetWorldPanels();
    this.worldState.enteringWorld.set(true);

    // Fecha interfaces temporárias ao iniciar o Focus Mode.
    effect(() => {
      if (this.focusService.session()) {
        this.inventoryOpen = false;
        this.worldState.mapExpanded.set(false);
        this.worldState.tutorialPaused.set(false);
        this.worldState.enteringWorld.set(false);
        this.tutorialMessageVisible = false;
      }
    });
  }

  // ========================================
  // SELECTED CHARACTER
  // ========================================

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    // Aguarda a criação do mapa, do jogador e a restauração do tutorial.
    const checkReady = () => {
      if (!this.gameWorld?.player || !this.tutorialCmp) {
        this.entryFrame = requestAnimationFrame(checkReady);
        return;
      }
      this.worldReady.set(true);
      const firstStep = this.settings.showTutorials && !this.tutorialCmp.isComplete() &&
        this.tutorialCmp.currentStep === 'movement' && this.tutorialCmp.movementCount === 0;
      if (!firstStep || this.focusService.active) this.beginWorld();
    };
    this.entryFrame = requestAnimationFrame(checkReady);
  }

  beginWorld(): void {
    if (this.worldReady()) this.worldState.enteringWorld.set(false);
  }

  get selectedCharacter() {
    return resolveCharacter(this.playerService.p().characterName);
  }

  get selectedSprite(): string {
    return this.selectedCharacter.id;
  }

  // ========================================
  // SPRITE COLORS AND ACCESSORIES
  // ========================================

  get spritePalette(): SpritePalette {
    return SPRITES[this.selectedSprite];
  }

  get spriteAccessory(): AccessoryKind {
    return this.spritePalette.accessory;
  }

  isAccessory(kind: AccessoryKind): boolean {
    return this.spriteAccessory === kind;
  }

  // ========================================
  // SETTINGS
  // ========================================

  openSettings(): void {

    if (this.focusService.active || this.worldState.gameplayPaused) {
      return;
    }

    void this.router.navigate(['/settings']);
  }

  // ========================================
  // INVENTORY
  // ========================================

  toggleInventory(): void {

    if (this.focusService.active || this.worldState.gameplayPaused) {
      return;
    }

    this.inventoryOpen = !this.inventoryOpen;

    console.log(
      '🎒 INVENTORY OPEN:',
      this.inventoryOpen
    );
  }

  // ========================================
  // TUTORIAL MESSAGE
  // ========================================

  showTutorialMessage(): void {
    if (!this.settings.showTutorials) return;

    if (this.focusService.active) {
      return;
    }

    this.tutorialMessageVisible = true;

    if (this.tutorialMessageTimer) {
      clearTimeout(this.tutorialMessageTimer);
    }

    this.tutorialMessageTimer = setTimeout(() => {
      this.tutorialMessageVisible = false;
    }, 2500);
  }

  // ========================================
  // TUTORIAL EVENT FORWARDING
  // ========================================

  onPlayerAttack(): void {

    if (this.focusService.active) {
      return;
    }

    this.tutorialCmp?.onBasicAttack();
  }

  onEnemyDefeated(): void {

    if (this.focusService.active) {
      return;
    }

    this.tutorialCmp?.onTutorialEnemyDefeated();
  }

  onTutorialEnemyStepStarted(): void {
    this.gameWorld?.startTutorialEnemyGuide();
  }

  // ========================================
  // KEYBOARD CONTROLS
  // ========================================

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {

    const key = event.key.toLowerCase();

    if (this.focusService.active) {

      // Permite atualizar a página.
      if (
        event.key === 'F5' ||
        (event.ctrlKey && key === 'r')
      ) {
        return;
      }

      const blockedKeys = [
        'w',
        'a',
        's',
        'd',
        'i',
        'm',
        this.settings.inventoryKey,
        this.settings.mapKey,
        'q',
        'e',
        'f',
        'shift',
        ' ',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
        'escape'
      ];

      if (blockedKeys.includes(key)) {
        event.preventDefault();
      }

      return;
    }

    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (this.worldState.enteringWorld()) {
      if (this.worldReady() && (key === 'enter' || key === ' ')) {
        event.preventDefault();
        this.beginWorld();
      }
      return;
    }
    if (this.worldState.tutorialPaused()) {
      if (key === 'escape') { event.preventDefault(); this.worldState.tutorialPaused.set(false); }
      return;
    }
    if (key === this.settings.mapKey && !this.inventoryOpen && !document.querySelector('.aster-fountain-overlay, #game-over-title')) {
      event.preventDefault();
      this.worldState.mapExpanded.update(value => !value);
      return;
    }
    if (key === 'escape' && this.worldState.mapExpanded()) {
      event.preventDefault();
      this.worldState.mapExpanded.set(false);
      return;
    }
    if (this.worldState.mapExpanded()) return;
    if (key === this.settings.inventoryKey) {
      event.preventDefault();
      this.toggleInventory();
    } else if (key === 'escape' && this.inventoryOpen) {
      this.inventoryOpen = false;
    }
  }

  // ========================================
  // CLEANUP
  // ========================================

  ngOnDestroy(): void {
    if (this.entryFrame && isPlatformBrowser(this.platformId)) cancelAnimationFrame(this.entryFrame);
    this.worldState.resetWorldPanels();

    if (this.tutorialMessageTimer) {
      clearTimeout(this.tutorialMessageTimer);
    }
  }
}
