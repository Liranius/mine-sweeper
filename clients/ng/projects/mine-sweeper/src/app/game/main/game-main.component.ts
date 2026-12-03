import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import {
  CellOperationResult,
  GameConfig,
  GameResult,
  isPresetLevel,
  PresetLevel,
} from '../../../../../../shared/models/game';
import { GameService } from '../../core/services/game.service';
import { BestTimesService } from '../../core/services/best-times.service';

@Component({
  standalone: false,
  selector: 'mswp-game-main',
  templateUrl: './game-main.component.html',
  styleUrl: './game-main.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown.f2)': 'restart($event)',
    '[style.--cols]': 'board?.width',
    '[style.--rows]': 'board?.height',
  },
})
export class GameMainComponent implements OnChanges, OnDestroy {
  @Input() config?: PresetLevel | GameConfig;
  @Input() updateReady = false;
  @Output() readonly chooseDifficulty = new EventEmitter<void>();
  board?: GameConfig;
  flagMode = false;
  remainingMines = 0;
  readonly seconds = signal(0);
  readonly gameResult = GameResult;
  result?: GameResult;
  newBest = false;
  level: PresetLevel | 'custom' = 'custom';
  private clock?: number;
  private startedAt = 0;

  constructor(
    private readonly gameService: GameService,
    readonly bestTimes: BestTimesService,
  ) {}

  ngOnChanges(changes: SimpleChanges<GameMainComponent>): void {
    if (changes.config) this.restart();
  }

  restart(event?: Event): void {
    event?.preventDefault();
    if (!this.config) return;
    this.gameService.start(this.config).subscribe((config) => {
      this.stopClock();
      this.flagMode = false;
      this.seconds.set(0);
      this.result = undefined;
      this.newBest = false;
      this.level = isPresetLevel(this.config) ? this.config : 'custom';
      this.remainingMines = config.mineCount;
      this.board = config;
    });
  }

  updateStatus(turn: CellOperationResult): void {
    this.remainingMines = turn.remainingMines;
    if (turn.started && this.clock === undefined) {
      this.startedAt = performance.now();
      this.seconds.set(1);
      this.clock = window.setInterval(() => this.updateClock(), 1000);
    }
    this.result = turn.result;
    if (turn.result) {
      this.updateClock();
      this.stopClock();
      if (turn.result === GameResult.Win && this.level !== 'custom') {
        this.newBest = this.bestTimes.record(this.level, this.seconds());
      }
    }
  }

  counter(value: number): string {
    return value < 0 ? '-' + String(-value).padStart(2, '0') : String(value).padStart(3, '0');
  }

  ngOnDestroy(): void {
    this.stopClock();
  }

  private updateClock(): void {
    this.seconds.set(Math.min(999, 1 + Math.floor((performance.now() - this.startedAt) / 1000)));
  }

  private stopClock(): void {
    window.clearInterval(this.clock);
    this.clock = undefined;
  }
}
