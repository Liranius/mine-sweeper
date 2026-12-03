import { computed, signal } from '@angular/core';
import { Point2d } from '../../../../../../../shared/models/point-2d';
import { GameConfig } from '../../../../../../../shared/models/game';

const maxSize = 64;

export class BoardViewport {
  private readonly size = signal(40);
  private readonly minimum = signal(12);
  private manualZoom = false;
  readonly canZoomIn = computed(() => this.size() < maxSize);
  readonly canZoomOut = computed(() => this.size() > this.minimum());

  constructor(private readonly element: HTMLElement) {}

  fit(board: GameConfig, reset = false): void {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth || !clientHeight) return;
    const fit = Math.floor(
      Math.min((clientWidth - 12) / board.width, (clientHeight - 12) / board.height),
    );
    this.minimum.set(Math.max(8, Math.min(24, fit)));
    if (reset) this.manualZoom = false;
    if (!this.manualZoom) {
      const touch = matchMedia('(any-pointer: coarse)').matches;
      const preferred = touch && (board.width > 9 || board.height > 9) ? 40 : Math.min(44, fit);
      this.setSize(Math.max(28, preferred));
    } else if (this.size() < this.minimum()) {
      this.setSize(this.minimum());
    }
    if (reset) this.element.scrollTo(0, 0);
  }

  pan(dx: number, dy: number): void {
    this.element.scrollBy(-dx, -dy);
  }

  zoom(step: number): void {
    const rect = this.element.getBoundingClientRect();
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.scale(this.size() + step * 6, center, center);
  }

  pinch(from: Point2d, to: Point2d, other: Point2d): void {
    const distance = (p: Point2d) => Math.hypot(p.x - other.x, p.y - other.y);
    const midpoint = (p: Point2d) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
    if (distance(from) < 1) return;
    this.scale((this.size() * distance(to)) / distance(from), midpoint(from), midpoint(to));
  }

  private scale(size: number, from: Point2d, to: Point2d): void {
    const tiles = this.element.firstElementChild!;
    const before = tiles.getBoundingClientRect();
    const x = (from.x - before.left) / before.width;
    const y = (from.y - before.top) / before.height;
    this.manualZoom = true;
    this.setSize(Math.min(maxSize, Math.max(this.minimum(), size)));
    const after = tiles.getBoundingClientRect();
    this.element.scrollBy(after.left + x * after.width - to.x, after.top + y * after.height - to.y);
  }

  private setSize(size: number): void {
    this.size.set(size);
    this.element.style.setProperty('--cell-size', size + 'px');
  }
}
