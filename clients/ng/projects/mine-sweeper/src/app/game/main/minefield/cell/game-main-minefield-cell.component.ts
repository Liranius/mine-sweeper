import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
} from '@angular/core';
import {
  CellAction,
  CellOperation,
  CellResultData,
  CellState,
} from '../../../../../../../../shared/models/cell';
import { Point2d } from '../../../../../../../../shared/models/point-2d';

@Component({
  standalone: false,
  selector: 'mswp-game-main-minefield-cell',
  templateUrl: './game-main-minefield-cell.component.html',
  styleUrls: ['./game-main-minefield-cell.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameMainMinefieldCellComponent implements OnDestroy {
  @Input() data: CellResultData = { state: CellState.Unrevealed };
  @Input() x = 0;
  @Input() y = 0;
  @Input() pressed = false;
  @Input() locked = false;
  @Output() readonly reveal = new EventEmitter<CellAction>();
  @Output() readonly preview = new EventEmitter<Point2d | undefined>();
  readonly cellState = CellState;
  private chording = false;
  private suppressClick = false;
  private rightPressed = false;
  private holdTimer?: number;
  private lastTap = -Infinity;

  get number(): number {
    return this.data.state === CellState.Revealed ? this.data.result : 0;
  }

  get content(): string {
    if (this.data.ending === 'wrong-flag') return '✕';
    if (this.data.ending) return '💣';
    if (this.data.state === CellState.Flagged) return '🚩';
    if (this.data.state === CellState.Marked) return '?';
    return this.number > 0 ? String(this.number) : '';
  }

  get description(): string {
    if (this.data.ending === 'wrong-flag') return 'Wrong flag';
    if (this.data.ending === 'detonated') return 'Detonated mine';
    if (this.data.ending === 'mine') return 'Mine';
    if (this.data.state === CellState.Revealed) return this.number ? String(this.number) : 'Empty';
    return CellState[this.data.state];
  }

  mouseDown(event: MouseEvent): void {
    this.suppressClick = false;
    this.rightPressed = event.button === 2;
    if (event.buttons === 3 || event.button === 1) {
      event.preventDefault();
      this.chording = true;
      this.suppressClick = true;
      this.preview.emit({ x: this.x, y: this.y });
    }
  }

  mouseUp(event: MouseEvent): void {
    if (this.chording) {
      this.cancelMouse();
      this.chord();
    } else if (this.rightPressed && event.button === 2 && !this.suppressClick) {
      this.cycleMark();
    }
    this.rightPressed = false;
  }

  cancelMouse(): void {
    this.rightPressed = false;
    if (this.chording) {
      this.chording = false;
      this.preview.emit(undefined);
    }
  }

  click(event: MouseEvent): void {
    if (!this.suppressClick || event.detail === 0) this.open();
  }

  chord(): void {
    if (this.number > 0) this.emit(CellOperation.RevealNeighbors);
  }

  touchStart(): void {
    this.cancelTouch();
    this.holdTimer = window.setTimeout(() => {
      this.holdTimer = undefined;
      this.lastTap = -Infinity;
      this.cycleMark();
    }, 500);
  }

  touchMove(event: TouchEvent): void {
    const touch = event.touches[0];
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (
      !touch ||
      touch.clientX < rect.left ||
      touch.clientX >= rect.right ||
      touch.clientY < rect.top ||
      touch.clientY >= rect.bottom
    )
      this.cancelTouch();
  }

  touchEnd(event: TouchEvent): void {
    event.preventDefault();
    if (this.holdTimer === undefined) return;
    this.cancelTouch();
    const now = performance.now();
    if (now - this.lastTap <= 300) {
      this.chord();
      this.lastTap = -Infinity;
    } else {
      this.open();
      this.lastTap = now;
    }
  }

  cancelTouch(): void {
    window.clearTimeout(this.holdTimer);
    this.holdTimer = undefined;
  }

  ngOnDestroy(): void {
    this.cancelTouch();
  }

  private open(): void {
    if (this.data.state === CellState.Unrevealed || this.data.state === CellState.Marked) {
      this.emit(CellOperation.Reveal);
    }
  }

  private cycleMark(): void {
    switch (this.data.state) {
      case CellState.Unrevealed:
        this.emit(CellOperation.Flag);
        break;
      case CellState.Flagged:
        this.emit(CellOperation.Mark);
        break;
      case CellState.Marked:
        this.emit(CellOperation.Unreveal);
        break;
    }
  }

  private emit(operation: CellOperation): void {
    if (!this.locked) this.reveal.emit({ position: { x: this.x, y: this.y }, operation });
  }
}
