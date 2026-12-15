import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  Output,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import { Player } from '../player/player';
import { GameStateService } from '../../../services/game-state/game-state.service';
import { GameSettingsService } from '../settings/settings.service';
import { AccountSessionService } from '../../../services/backend/account-session.service';

// ========================================
// TYPES
// ========================================

type TutorialStep =
  | 'movement'
  | 'sprint'
  | 'stamina'
  | 'attack'
  | 'attackEnemy'
  | 'gatherBerries'
  | 'controls'
  | 'complete';

type MovementDirection =
  | 'up'
  | 'left'
  | 'down'
  | 'right';

// ========================================
// COMPONENT
// ========================================

@Component({
  selector: 'app-tutorial',
  standalone: true,
  imports: [GameplayTextPipe, ],
  templateUrl: './tutorial.html',
  styleUrl: './tutorial.css'
})
export class tutorial implements OnInit, OnDestroy {

  // ========================================
  // PLATFORM
  // ========================================

  private readonly platformId = inject(PLATFORM_ID);

  private readonly cdr = inject(ChangeDetectorRef);
  readonly worldState = inject(GameStateService);
  pauseTutorial(): void { this.worldState.tutorialPaused.set(true); }
  resumeTutorial(): void { this.worldState.tutorialPaused.set(false); }
  readonly settings = inject(GameSettingsService);

  private readonly accountSession = inject(AccountSessionService);

  // ========================================
  // PLAYER INPUT
  // ========================================

  @Input() player?: Player;

  // ========================================
  // CURRENT STEP
  // ========================================

  currentStep: TutorialStep = 'movement';

  completed = false;

  // ========================================
  // MOVEMENT - FOUR DIRECTIONS
  // ========================================

  readonly directionOptions: {
    id: MovementDirection;
    label: string;
    keys: string[];
  }[] = [
    {
      id: 'up',
      label: 'UP',
      keys: ['W', '↑']
    },
    {
      id: 'left',
      label: 'LEFT',
      keys: ['A', '←']
    },
    {
      id: 'down',
      label: 'DOWN',
      keys: ['S', '↓']
    },
    {
      id: 'right',
      label: 'RIGHT',
      keys: ['D', '→']
    }
  ];

  readonly completedDirections =
    signal<ReadonlySet<MovementDirection>>(
      new Set<MovementDirection>()
    );

  private movementAdvanceTimer?:
    ReturnType<typeof setTimeout>;

  get movementProgress(): number {
    return this.completedDirections().size * 25;
  }

  get movementCount(): number {
    return this.completedDirections().size;
  }

  hasMoved(direction: MovementDirection): boolean {
    return this.completedDirections().has(direction);
  }

  // ========================================
  // SPRINT
  // ========================================

  sprintProgress = 0;

  private sprintTime = 0;

  private readonly SPRINT_REQUIRED = 2;

  // ========================================
  // STAMINA
  // ========================================

  staminaProgress = 0;

  // ========================================
  // BASIC ATTACK
  // ========================================

  attackPerformed = false;

  // ========================================
  // TUTORIAL ENEMY
  // ========================================

  @Output()
  enemyStepStarted = new EventEmitter<void>();

  tutorialEnemyDefeated = false;

  // ========================================
  // BERRY COLLECTION
  // ========================================

  berriesGathered = 0;

  readonly BERRIES_REQUIRED = 3;

  // ========================================
  // GAME LOOP
  // ========================================

  private animationFrameId = 0;

  private lastTime = 0;

  // ========================================
  // INITIALIZATION
  // ========================================

  ngOnInit(): void {

    // requestAnimationFrame is browser-only.
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.restoreProgress();
    this.syncMapObjective();

    // If the player returned during the training-enemy step, show the guide again.
    if (this.currentStep === 'attackEnemy') {
      requestAnimationFrame(() => this.enemyStepStarted.emit());
    }

    if (this.completed) {
      return;
    }

    this.lastTime = performance.now();

    this.startTutorialLoop();

  }

  // ========================================
  // MOVEMENT INPUT
  // ========================================

  @HostListener('document:keydown', ['$event'])
  onMovementKey(event: KeyboardEvent): void {

    if (this.worldState.gameplayPaused || this.currentStep !== 'movement') {
      return;
    }

    // Ignore modified keyboard shortcuts.
    if (event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }

    // Don't register keyboard input inside text fields.
    const target = event.target as HTMLElement | null;

    if (
      target?.closest(
        'input, textarea, select, [contenteditable="true"]'
      )
    ) {
      return;
    }

    const key = event.key.toLowerCase();

    let direction: MovementDirection | null = null;

    if (key === 'w' || key === 'arrowup') {
      direction = 'up';
    } else if (
      key === 'a' || key === 'arrowleft'
    ) {
      direction = 'left';
    } else if (
      key === 's' || key === 'arrowdown'
    ) {
      direction = 'down';
    } else if (
      key === 'd' || key === 'arrowright'
    ) {
      direction = 'right';
    }

    if (!direction) {
      return;
    }

    // Prevent arrow keys from scrolling the page.
    if (key.startsWith('arrow')) {
      event.preventDefault();
    }

    // Each direction only needs to be registered once.
    if (this.hasMoved(direction)) {
      return;
    }

    const next = new Set(this.completedDirections());

    next.add(direction);

    this.completedDirections.set(next);
    this.saveProgress();

    this.cdr.markForCheck();

    // Wait briefly so the player can see all four checkmarks.
    if (
      next.size === 4 &&
      !this.movementAdvanceTimer
    ) {

      this.movementAdvanceTimer = setTimeout(() => {

        this.movementAdvanceTimer = undefined;

        if (this.currentStep === 'movement' && !this.worldState.gameplayPaused) {
          this.nextStep();
        }

      }, 650);

    }

  }

  // ========================================
  // BASIC ATTACK EVENT
  // ========================================

  public onBasicAttack(): void {

    if (this.currentStep !== 'attack') {
      return;
    }

    this.attackPerformed = true;

    this.nextStep();

  }

  // ========================================
  // ENEMY DEFEATED EVENT
  // ========================================

  public onTutorialEnemyDefeated(): void {

    if (this.currentStep !== 'attackEnemy') {
      return;
    }

    this.tutorialEnemyDefeated = true;

    this.nextStep();

  }

  // ========================================
  // BERRY COLLECTION EVENT
  // ========================================

  public onBerryGathered(): void {

    if (this.currentStep !== 'gatherBerries') {
      return;
    }

    if (this.berriesGathered >= this.BERRIES_REQUIRED) {
      return;
    }

    this.berriesGathered++;
    this.saveProgress();

    this.cdr.markForCheck();

    if (this.berriesGathered >= this.BERRIES_REQUIRED) {
      this.nextStep();
    }

  }

  // ========================================
  // TUTORIAL GAME LOOP
  // ========================================

  private startTutorialLoop(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const update = (currentTime: number): void => {

      if (this.completed) {
        return;
      }

      // Prevent large progress jumps after a delayed frame.
      const deltaTime = Math.min(
        0.1,
        Math.max(0, (currentTime - this.lastTime) / 1000)
      );

      this.lastTime = currentTime;

      if (!this.worldState.gameplayPaused) this.updateTutorial(deltaTime);

      if (!this.completed) {
        this.animationFrameId =
          requestAnimationFrame(update);
      }

    };

    this.animationFrameId = requestAnimationFrame(update);

  }

  // ========================================
  // UPDATE TUTORIAL
  // ========================================

  private updateTutorial(deltaTime: number): void {

    if (this.completed) {
      return;
    }

    switch (this.currentStep) {

      case 'movement':
        // Se uma pausa interrompeu o avanço, retoma sem perder as direções.
        if (this.movementCount === 4 && !this.movementAdvanceTimer) this.nextStep();
        break;

      case 'sprint':
        this.updateSprint(deltaTime);
        break;

      case 'stamina':
        this.updateStamina();
        break;

      case 'attack':
        // Waiting for Player attack event.
        break;

      case 'attackEnemy':
        // Waiting for tutorial enemy defeat event.
        break;

      case 'gatherBerries':
        // Waiting for berry collection events.
        break;

      case 'complete':
        break;

    }

  }

  // ========================================
  // SPRINT
  // ========================================

  private updateSprint(deltaTime: number): void {

    if (!this.player) {
      return;
    }

    if (!this.player.getIsSprinting()) {
      return;
    }

    this.sprintTime += deltaTime;

    const nextProgress = Math.min(
      100,
      (this.sprintTime / this.SPRINT_REQUIRED) * 100
    );

    if (
      Math.floor(nextProgress) !==
      Math.floor(this.sprintProgress)
    ) {

      this.sprintProgress = nextProgress;

      this.cdr.markForCheck();

    }

    if (this.sprintTime >= this.SPRINT_REQUIRED) {

      this.sprintProgress = 100;

      this.nextStep();

    }

  }

  // ========================================
  // STAMINA
  // ========================================

  private updateStamina(): void {

    if (!this.player) {
      return;
    }

    const stamina = this.player.getStamina();

    const nextProgress = Math.min(
      100,
      Math.max(0, 100 - stamina)
    );

    if (
      Math.floor(nextProgress) !==
      Math.floor(this.staminaProgress)
    ) {

      this.staminaProgress = nextProgress;

      this.cdr.markForCheck();

    }

    if (stamina <= 0) {

      this.staminaProgress = 100;

      this.nextStep();

    }

  }

  // ========================================
  // ADVANCE TUTORIAL
  // ========================================

  private syncMapObjective(): void {
    this.worldState.tutorialObjective.set(this.currentStep === 'attackEnemy' ? 'enemy' : this.currentStep === 'gatherBerries' ? 'berries' : null);
  }

  private nextStep(): void {

    switch (this.currentStep) {

      // MOVEMENT → SPRINT
      case 'movement':

        this.currentStep = 'sprint';

        this.sprintProgress = 0;

        this.sprintTime = 0;

        break;

      // SPRINT → STAMINA
      case 'sprint':

        this.currentStep = 'stamina';

        this.staminaProgress = 0;

        break;

      // STAMINA → ATTACK
      case 'stamina':

        this.currentStep = 'attack';

        this.attackPerformed = false;

        break;

      // ATTACK → ENEMY
      case 'attack':

        this.currentStep = 'attackEnemy';

        this.tutorialEnemyDefeated = false;

        // Tell the parent component to start the enemy encounter.
        this.enemyStepStarted.emit();

        break;

      // ENEMY → BERRIES
      case 'attackEnemy':

        this.currentStep = 'gatherBerries';

        this.tutorialEnemyDefeated = true;

        break;

      // BERRIES → COMPLETE
      case 'gatherBerries':
        this.currentStep = this.settings.showTutorials ? 'controls' : 'complete';
        this.completed = !this.settings.showTutorials;
        break;

      case 'controls':
        this.currentStep = 'complete';
        this.completed = true;

        break;

      case 'complete':
        break;

    }

    this.syncMapObjective();
    this.saveProgress();
    this.cdr.markForCheck();

  }

  // ========================================
  // CURRENT PROGRESS
  // ========================================

  public getProgress(): number {

    switch (this.currentStep) {

      case 'movement':
        return this.movementProgress;

      case 'sprint':
        return this.sprintProgress;

      case 'stamina':
        return this.staminaProgress;

      case 'attack':
        return this.attackPerformed ? 100 : 0;

      case 'attackEnemy':
        return this.tutorialEnemyDefeated ? 100 : 0;

      case 'gatherBerries':
        return Math.min(
          100,
          (this.berriesGathered / this.BERRIES_REQUIRED) * 100
        );

      case 'controls':
      case 'complete':
        return 100;

    }

  }

  finishControls(): void {
    if (this.currentStep === 'controls' && !this.worldState.gameplayPaused) this.nextStep();
  }

  public isComplete(): boolean {
    return this.completed;
  }

  // ========================================
  // ACCOUNT-SCOPED TUTORIAL PROGRESS
  // ========================================

  private get progressKey(): string {
    return this.accountSession.storageKey('kerrsyzygy-tutorial');
  }

  private saveProgress(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const state = {
      currentStep: this.currentStep,
      directions: [...this.completedDirections()],
      sprintProgress: this.sprintProgress,
      sprintTime: this.sprintTime,
      staminaProgress: this.staminaProgress,
      attackPerformed: this.attackPerformed,
      tutorialEnemyDefeated: this.tutorialEnemyDefeated,
      berriesGathered: this.berriesGathered,
      completed: this.completed
    };

    try {
      localStorage.setItem(this.progressKey, JSON.stringify(state));
    } catch {
      // Disabled/full storage must not block gameplay.
    }
  }

  private restoreProgress(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      const raw = localStorage.getItem(this.progressKey);
      if (!raw) return;
      const state: unknown = JSON.parse(raw);
      if (!state || typeof state !== 'object') return;
      const saved = state as Record<string, unknown>;
      const steps: TutorialStep[] = [
        'movement', 'sprint', 'stamina', 'attack',
        'attackEnemy', 'gatherBerries', 'controls', 'complete'
      ];

      if (steps.includes(saved['currentStep'] as TutorialStep)) {
        this.currentStep = saved['currentStep'] as TutorialStep;
      }
      if (Array.isArray(saved['directions'])) {
        const valid: MovementDirection[] = ['up', 'left', 'down', 'right'];
        this.completedDirections.set(new Set(
          saved['directions'].filter((d): d is MovementDirection => valid.includes(d))
        ));
      }
      const bounded = (value: unknown, max: number): number =>
        typeof value === 'number' && Number.isFinite(value)
          ? Math.max(0, Math.min(max, value))
          : 0;
      this.sprintProgress = bounded(saved['sprintProgress'], 100);
      this.sprintTime = bounded(saved['sprintTime'], this.SPRINT_REQUIRED);
      this.staminaProgress = bounded(saved['staminaProgress'], 100);
      this.attackPerformed = saved['attackPerformed'] === true;
      this.tutorialEnemyDefeated = saved['tutorialEnemyDefeated'] === true;
      this.berriesGathered = Math.floor(bounded(saved['berriesGathered'], this.BERRIES_REQUIRED));
      this.completed = saved['completed'] === true || this.currentStep === 'complete';
    } catch {
      // Ignore invalid older data.
    }
  }

  @HostListener('window:pagehide')
  persistBeforeLeaving(): void {
    this.saveProgress();
  }

  // ========================================
  // CLEANUP
  // ========================================

  ngOnDestroy(): void {
    this.saveProgress();

    if (
      isPlatformBrowser(this.platformId) &&
      this.animationFrameId
    ) {
      cancelAnimationFrame(this.animationFrameId);
    }

    if (this.movementAdvanceTimer) {

      clearTimeout(this.movementAdvanceTimer);

      this.movementAdvanceTimer = undefined;

    }

  }

}