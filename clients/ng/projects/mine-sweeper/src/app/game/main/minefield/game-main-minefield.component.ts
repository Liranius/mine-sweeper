import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import { CellAction, CellState } from '../../../../../../../shared/models/cell';
import {
  CellOperationResult,
  GameConfig,
  GameResult,
  MinefieldConfig,
} from '../../../../../../../shared/models/game';
import { Point2d } from '../../../../../../../shared/models/point-2d';
import { GameService } from '../../../core/services/game.service';

@Component({
  standalone: false,
  selector: 'mswp-game-main-minefield',
  templateUrl: './game-main-minefield.component.html',
  styles: [':host { display: block; overflow: auto; border: 2px inset #ddd; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameMainMinefieldComponent implements OnChanges {
  @Input() config?: GameConfig;
  @Output() readonly played = new EventEmitter<CellOperationResult>();
  minefieldConfig?: MinefieldConfig;
  gameResult?: GameResult;
  preview?: Point2d;

  constructor(private readonly gameService: GameService) {}

  ngOnChanges(): void {
    if (!this.config) return;
    const { width, height } = this.config;
    this.gameResult = undefined;
    this.preview = undefined;
    this.minefieldConfig = {
      ...this.config,
      results: Array.from({ length: width }, () =>
        Array.from({ length: height }, () => ({ state: CellState.Unrevealed })),
      ),
    };
  }

  isPreviewed(x: number, y: number): boolean {
    return !!this.preview && Math.abs(this.preview.x - x) <= 1 && Math.abs(this.preview.y - y) <= 1;
  }

  revealCell(action: CellAction): void {
    const board = this.minefieldConfig;
    if (this.gameResult || !board) return;
    this.gameService.operateCell(action).subscribe((turn) => {
      this.gameResult = turn.result;
      for (const { position, data } of turn.cells) board.results[position.x][position.y] = data;
      this.played.emit(turn);
    });
  }
}
