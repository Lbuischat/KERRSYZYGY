import {
  Component,
  Input,
  OnDestroy,
  ChangeDetectionStrategy,
  inject
} from '@angular/core';

import { GameSettingsService } from '../../settings/settings.service';
import { GameplayTextPipe } from '../../../../services/language/gameplay-text';
import { ProceduralPreview } from '../../procedural/procedural-preview';
import { FocusSessionService } from '../../../../services/tasks/focus-session';
import {
  toSignal
} from '@angular/core/rxjs-interop';

import {
  GameStateService
} from '../../../../services/game-state/game-state.service';

export interface MiniMapEntity {
  x: number;
  y: number;
}

@Component({
  selector: 'app-mini-map',
  standalone: true,
  imports: [GameplayTextPipe, ProceduralPreview],
  templateUrl: './mini-map.html',
  styleUrl: './mini-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})

export class MiniMap implements OnDestroy {
  private readonly focusSession = inject(FocusSessionService);
  readonly state = inject(GameStateService);
  readonly settings = inject(GameSettingsService);
  readonly expanded = this.state.mapExpanded;
  toggle(): void {
    if (this.focusSession.active || this.state.enteringWorld() || this.state.tutorialPaused()) return;
    if (!this.expanded() && document.querySelector('app-inventory, .aster-fountain-overlay, #game-over-title')) return;
    this.expanded.update(value => !value);
  }
  ngOnDestroy(): void { this.expanded.set(false); }


  private readonly gameStateService =
    inject(GameStateService);


  // =========================================================
  // WORLD
  // =========================================================

  @Input() worldWidth = 20 * 128;
  @Input() worldHeight = 20 * 128;


  // =========================================================
  // PLAYER
  // =========================================================

  @Input()
  playerPosition: MiniMapEntity = {
    x: 1255,
    y: 1255
  };


  // =========================================================
  // PLAYER DIRECTION
  // =========================================================

  @Input()
  direcaoJogador = 0;


  // =========================================================
  // ENEMIES
  // =========================================================

  @Input()
  enemies: MiniMapEntity[] = [];


  // =========================================================
  // LIVE ENEMY POSITIONS
  // =========================================================

  readonly scene = toSignal(this.gameStateService.mapScene$, { initialValue: 'world' as const });
  readonly minerals = toSignal(this.gameStateService.mapMinerals$, { initialValue: [] as MiniMapEntity[] });
  readonly level = toSignal(this.gameStateService.mapLevel$, { initialValue: 1 });
  readonly landmarks = [
    {name:'Vila de Aster', x:576, y:448, symbol:'✦'},
    {name:'Fazenda Astral', x:608, y:1980, symbol:'✿'},
    {name:'Caverna de Órion', x:2320, y:145, symbol:'◆'},
    {name:'Ruínas de Lyra', x:1872, y:280, symbol:'◇'}
  ];
  readonly gates = [{y:1920,level:3},{y:1280,level:5},{y:640,level:8}];

  readonly radarEnemies = toSignal(
    this.gameStateService.enemyPositions$,
    {
      initialValue: [] as MiniMapEntity[]
    }
  );


  // =========================================================
  // PLAYER POSITION
  // =========================================================

  getPlayerX(): number {

    return this.worldToPercentage(
      this.playerPosition.x,
      this.worldWidth
    );

  }


  getPlayerY(): number {

    return this.worldToPercentage(
      this.playerPosition.y,
      this.worldHeight
    );

  }


  // =========================================================
  // ENEMY POSITION
  // =========================================================

  getEnemyX(
    enemy: MiniMapEntity
  ): number {

    return this.worldToPercentage(
      enemy.x,
      this.worldWidth
    );

  }


  getEnemyY(
    enemy: MiniMapEntity
  ): number {

    return this.worldToPercentage(
      enemy.y,
      this.worldHeight
    );

  }


  // =========================================================
  // WORLD → MINI MAP
  // =========================================================

  private worldToPercentage(
    position: number,
    worldSize: number
  ): number {

    if (worldSize <= 0) {
      return 0;
    }

    const percentage =
      (position / worldSize) * 100;

    return Math.max(
      0,
      Math.min(
        100,
        percentage
      )
    );

  }

}