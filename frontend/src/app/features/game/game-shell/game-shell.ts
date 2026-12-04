import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { GameSettingsService } from '../settings/settings.service';
import { AudioService } from '../../../services/audio/audio.service';

import {
  Component,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  inject
} from '@angular/core';

import { Router } from '@angular/router';

import { Hud } from '../hud/hud';
import { GameWorld } from '../game-world/game-world';
import { Inventory } from '../hud/inventory/inventory';
import { tutorial } from '../tutorial/tutorial';

import { FocusMode } from '../../tasks/focus-mode/focus-mode';

import { FocusSessionService } from '../../../services/tasks/focus-session';
import { PlayerService } from '../../../services/player.service';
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
export class GameShell implements OnDestroy {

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

  inventoryOpen = false;
  tutorialMessageVisible = false;

  private tutorialMessageTimer?: ReturnType<typeof setTimeout>;

  constructor() {

    // Fecha interfaces temporárias ao iniciar o Focus Mode.
    effect(() => {
      if (this.focusService.session()) {
        this.inventoryOpen = false;
        this.tutorialMessageVisible = false;
      }
    });
  }

  // ========================================
  // SELECTED CHARACTER
  // ========================================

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

    if (this.focusService.active) {
      return;
    }

    void this.router.navigate(['/settings']);
  }

  // ========================================
  // INVENTORY
  // ========================================

  toggleInventory(): void {

    if (this.focusService.active) {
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

    if (key === 'i') {
      this.toggleInventory();
    }
  }

  // ========================================
  // CLEANUP
  // ========================================

  ngOnDestroy(): void {

    if (this.tutorialMessageTimer) {
      clearTimeout(this.tutorialMessageTimer);
    }
  }
}
