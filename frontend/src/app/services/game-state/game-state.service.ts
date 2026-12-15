import { Injectable, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface GamePosition {
  x: number;
  y: number;
}

export interface PlayerVitals {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  showHealth: boolean;
  showStamina: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class GameStateService {
  // Pausa temporária da sessão do mapa, sem modificar saves.
  readonly enteringWorld = signal(false);
  readonly mapExpanded = signal(false);
  readonly tutorialPaused = signal(false);
  readonly tutorialObjective = signal<'enemy' | 'berries' | null>(null);
  readonly mapObjective = signal<GamePosition | null>(null);
  get gameplayPaused(): boolean {
    return this.enteringWorld() || this.mapExpanded() || this.tutorialPaused();
  }
  resetWorldPanels(): void {
    this.enteringWorld.set(false);
    this.mapExpanded.set(false);
    this.tutorialPaused.set(false);
    this.tutorialObjective.set(null);
    this.mapObjective.set(null);
  }


  private readonly mapSceneSubject = new BehaviorSubject<'world' | 'cave'>('world');
  readonly mapScene$ = this.mapSceneSubject.asObservable();
  private readonly mapLevelSubject = new BehaviorSubject<number>(1);
  readonly mapLevel$ = this.mapLevelSubject.asObservable();

  setMapScene(scene: 'world' | 'cave'): void {
    if (this.mapSceneSubject.value !== scene) this.mapSceneSubject.next(scene);
  }
  setMapLevel(level: number): void {
    if (this.mapLevelSubject.value !== level) this.mapLevelSubject.next(level);
  }

  private readonly mapMineralsSubject = new BehaviorSubject<GamePosition[]>([]);
  readonly mapMinerals$ = this.mapMineralsSubject.asObservable();
  setMapMinerals(positions: GamePosition[]): void {
    const previous = this.mapMineralsSubject.value;
    if (previous.length === positions.length && previous.every((p, i) => p.x === positions[i].x && p.y === positions[i].y)) return;
    this.mapMineralsSubject.next(positions);
  }

  private playerPositionSubject =
    new BehaviorSubject<GamePosition>({
      x: 300,
      y: 300,
    });

  private enemyPositionsSubject =
    new BehaviorSubject<GamePosition[]>([]);

  playerPosition$ =
    this.playerPositionSubject.asObservable();

  enemyPositions$ =
    this.enemyPositionsSubject.asObservable();


  private readonly playerVitalsSubject =
    new BehaviorSubject<PlayerVitals>({
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      showHealth: false,
      showStamina: false
    });

  readonly playerVitals$ =
    this.playerVitalsSubject.asObservable();

  setPlayerVitals(vitals: PlayerVitals): void {
    this.playerVitalsSubject.next({ ...vitals });
  }

  setPlayerPosition(position: GamePosition): void {
    this.playerPositionSubject.next(position);
  }


  setEnemyPositions(positions: GamePosition[]): void {
    this.enemyPositionsSubject.next(positions);
  }

}