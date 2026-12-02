import { Injectable } from '@angular/core';
import { of, Observable } from 'rxjs';

import {
  Cell,
  CellAction,
  CellOperation,
  CellResult,
  CellState,
} from '../../../../../../shared/models/cell';
import {
  isPresetLevel,
  CellOperationResult,
  GameConfig,
  GameResult,
  PresetLevel,
} from '../../../../../../shared/models/game';
import { Minefield } from '../../../../../../shared/models/minefield';

@Injectable({ providedIn: 'root' })
export class GameService {
  static readonly Preset: Record<PresetLevel, GameConfig> = {
    easy: { width: 9, height: 9, mineCount: 10 },
    normal: { width: 16, height: 16, mineCount: 40 },
    hard: { width: 30, height: 16, mineCount: 99 },
  };

  private result?: GameResult;
  private minefield?: Minefield;

  start(arg: PresetLevel | GameConfig): Observable<GameConfig> {
    const config = isPresetLevel(arg) ? GameService.Preset[arg] : arg;
    this.minefield = new Minefield(config.width, config.height, config.mineCount);
    this.result = undefined;
    return of({ ...config });
  }

  operateCell({ position, operation }: CellAction): Observable<CellOperationResult> {
    const field = this.minefield;
    if (!field) throw new Error('[Game Service] Game not started.');
    if (this.result) throw new Error('[Game Service] Game is ended. No more operation accepted.');

    const target = field.cells[position.x][position.y];
    const cells: CellResult[] = [];
    switch (operation) {
      case CellOperation.Flag:
        if (target.state !== CellState.Unrevealed) break;
        target.state = CellState.Flagged;
        cells.push({ position, data: { state: target.state } });
        break;
      case CellOperation.Mark:
        if (target.state !== CellState.Flagged) break;
        target.state = CellState.Marked;
        cells.push({ position, data: { state: target.state } });
        break;
      case CellOperation.Unreveal:
        if (target.state !== CellState.Marked) break;
        target.state = CellState.Unrevealed;
        cells.push({ position, data: { state: target.state } });
        break;
      case CellOperation.Reveal:
        if (target.state !== CellState.Flagged && target.state !== CellState.Revealed) {
          field.placeMines(target);
          this.reveal(field, [target], cells);
        }
        break;
      case CellOperation.RevealNeighbors: {
        if (target.state !== CellState.Revealed) break;
        const neighbors = field.getNeighborCells(target);
        const number = neighbors.filter((cell) => cell.mine).length;
        const flags = neighbors.filter((cell) => cell.state === CellState.Flagged).length;
        if (number > 0 && flags === number) this.reveal(field, neighbors, cells);
        break;
      }
      default:
        throw new Error(`[Game Service] Unknown cell operation "${operation}".`);
    }

    return of({
      cells,
      started: field.mines.length > 0,
      remainingMines:
        field.mineCount -
        field.cells.flat().filter((cell) => cell.state === CellState.Flagged).length,
      result: this.result,
    });
  }

  private reveal(field: Minefield, pending: Cell[], changes: CellResult[]): void {
    while (pending.length) {
      const cell = pending.pop()!;
      if (cell.state === CellState.Flagged || cell.state === CellState.Revealed) continue;
      cell.state = CellState.Revealed;
      if (cell.mine) {
        this.result = GameResult.Lose;
        this.showLoss(field, cell, changes);
        return;
      }

      const neighbors = field.getNeighborCells(cell);
      const number = neighbors.filter((neighbor) => neighbor.mine).length;
      changes.push({ position: cell.position, data: { state: cell.state, result: number } });
      if (number === 0) pending.push(...neighbors);
    }

    if (
      field.cells.every((column) =>
        column.every((cell) => cell.mine || cell.state === CellState.Revealed),
      )
    ) {
      this.result = GameResult.Win;
      for (const { cell } of field.mines) {
        if (cell.state === CellState.Flagged) continue;
        if (cell.state === CellState.Marked) cell.state = CellState.Unrevealed;
        cell.state = CellState.Flagged;
        changes.push({ position: cell.position, data: { state: cell.state } });
      }
    }
  }

  private showLoss(field: Minefield, detonated: Cell, changes: CellResult[]): void {
    changes.push({
      position: detonated.position,
      data: { state: CellState.Revealed, result: -1, ending: 'detonated' },
    });
    for (const cell of field.cells.flat()) {
      if (cell.mine && cell.state !== CellState.Flagged && cell !== detonated) {
        changes.push({
          position: cell.position,
          data: { state: CellState.Revealed, result: -1, ending: 'mine' },
        });
      } else if (!cell.mine && cell.state === CellState.Flagged) {
        changes.push({
          position: cell.position,
          data: { state: cell.state, ending: 'wrong-flag' },
        });
      }
    }
  }
}
