import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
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
import { BoardViewport } from './board-viewport';
import { GameMainMinefieldCellComponent } from './cell/game-main-minefield-cell.component';

const LONG_PRESS_MS = 180;

@Component({
  standalone: false,
  selector: 'mswp-game-main-minefield',
  templateUrl: './game-main-minefield.component.html',
  styleUrl: './game-main-minefield.component.scss',
  host: {
    '(pointerdown)': 'pointerDown($event)',
    '(pointermove)': 'pointerMove($event)',
    '(pointerup)': 'pointerUp($event)',
    '(pointercancel)': 'cancelPointer($event)',
    '(lostpointercapture)': 'cancelPointer($event)',
    '(window:blur)': 'resetGesture()',
    '(window:pointerdown)': 'cancelTap()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameMainMinefieldComponent implements OnChanges, OnDestroy {
  @Input() config?: GameConfig;
  @Input() flagMode = false;
  @Output() readonly played = new EventEmitter<CellOperationResult>();
  minefieldConfig?: MinefieldConfig;
  gameResult?: GameResult;
  preview?: Point2d;

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  readonly viewport = new BoardViewport(this.element);
  private readonly pointers = new Map<number, Point2d>();
  private readonly observer = new ResizeObserver(() => {
    if (this.config) this.viewport.fit(this.config);
  });
  protected touchedTile?: GameMainMinefieldCellComponent;
  private holdTimer?: number;

  constructor(private readonly gameService: GameService) {
    this.observer.observe(this.element);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['config'] || !this.config) return;
    this.resetGesture();
    this.viewport.fit(this.config, true);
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

  pointerDown(event: PointerEvent, tile?: GameMainMinefieldCellComponent): void {
    if (event.pointerType === 'mouse') return;
    event.preventDefault();
    event.stopPropagation();
    this.cancelTap();
    this.element.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!tile || this.gameResult || this.pointers.size !== 1 || !event.isPrimary) return;
    this.touchedTile = tile;
    const isTouch = event.pointerType === 'touch';
    this.holdTimer = window.setTimeout(() => {
      // Consume the tap but keep the tile depressed until release.
      this.holdTimer = undefined;
      if (this.gameResult || tile.locked) return;
      const placingFlag = tile.data.state === CellState.Unrevealed;
      tile.cycleMark();
      if (isTouch && placingFlag) navigator.vibrate?.(10);
    }, LONG_PRESS_MS);
  }

  pointerMove(event: PointerEvent): void {
    const from = this.pointers.get(event.pointerId);
    if (!from) return;
    const to = { x: event.clientX, y: event.clientY };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    // Keep the original contact point until the movement threshold is crossed.
    if (this.touchedTile && Math.hypot(dx, dy) <= 8) return;
    this.cancelTap();
    if (this.pointers.size === 1) {
      this.viewport.pan(dx, dy);
    } else if (this.pointers.size === 2) {
      const other = [...this.pointers.values()].find((point) => point !== from)!;
      this.viewport.pinch(from, to, other);
    }
    this.pointers.set(event.pointerId, to);
  }

  pointerUp(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointerMove(event);
    const tile = this.holdTimer === undefined ? undefined : this.touchedTile;
    this.cancelPointer(event);
    tile?.tap(this.flagMode);
  }

  cancelPointer(event: PointerEvent): void {
    if (this.pointers.delete(event.pointerId)) this.cancelTap();
  }

  cancelTap(): void {
    window.clearTimeout(this.holdTimer);
    this.touchedTile = undefined;
    this.holdTimer = undefined;
  }

  resetGesture(): void {
    this.cancelTap();
    this.pointers.clear();
  }

  ngOnDestroy(): void {
    this.resetGesture();
    this.observer.disconnect();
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
