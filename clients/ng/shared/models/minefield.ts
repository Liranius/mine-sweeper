import { Cell } from './cell';
import { gameConfigError } from './game';
import { Mine } from './mine';

export class Minefield {
  readonly cells: Cell[][];
  readonly mines: Mine[] = [];

  constructor(
    public readonly width: number,
    public readonly height: number,
    public readonly mineCount: number,
  ) {
    const error = gameConfigError(this);
    if (error) throw new RangeError(error);
    this.cells = Array.from({ length: width }, (_, x) =>
      Array.from({ length: height }, (_, y) => new Cell({ x, y })),
    );
  }

  placeMines(firstReveal: Cell): void {
    if (this.mines.length) return;
    const candidates = this.cells.flat().filter((cell) => cell !== firstReveal);
    // Sample without replacement. Even the densest board takes one draw per mine.
    for (let i = 0; i < this.mineCount; i++) {
      const index = Math.floor(Math.random() * candidates.length);
      const cell = candidates[index];
      candidates[index] = candidates[candidates.length - 1];
      candidates.pop();
      const mine = new Mine(cell);
      cell.addMine(mine);
      this.mines.push(mine);
    }
  }

  getNeighborCells({ position: { x, y } }: Cell): Cell[] {
    return this.cells
      .slice(Math.max(0, x - 1), x + 2)
      .flatMap((column) => column.slice(Math.max(0, y - 1), y + 2))
      .filter((cell) => cell.position.x !== x || cell.position.y !== y);
  }
}
