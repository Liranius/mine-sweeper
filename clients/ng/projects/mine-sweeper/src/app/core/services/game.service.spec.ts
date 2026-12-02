import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { CellOperation, CellState } from '../../../../../../shared/models/cell';
import { GameResult } from '../../../../../../shared/models/game';
import { Minefield } from '../../../../../../shared/models/minefield';
import { GameService } from './game.service';

describe('GameService', () => {
  let service: GameService;

  beforeEach(() => {
    service = TestBed.inject(GameService);
    service.start('easy');
    // Draw from the end of the candidate list. With (7, 0) safe, column 8 and (7, 8) contain mines.
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
  });

  afterEach(() => vi.restoreAllMocks());

  function turn(operation: CellOperation, x: number, y: number) {
    return firstValueFrom(service.operateCell({ operation, position: { x, y } }));
  }

  it('protects the first actual reveal, including after marking and unmarking', async () => {
    expect((await turn(CellOperation.Flag, 8, 8)).started).toBe(false);
    expect((await turn(CellOperation.Reveal, 8, 8)).started).toBe(false);
    expect((await turn(CellOperation.Mark, 8, 8)).remainingMines).toBe(10);
    const first = await turn(CellOperation.Reveal, 8, 8);
    expect(first.started).toBe(true);
    expect(first.result).toBeUndefined();
    expect(first.cells).toContainEqual({
      position: { x: 8, y: 8 },
      data: { state: CellState.Revealed, result: 3 },
    });
  });

  it('requires all safe cells to be opened, even when they have flags or question marks', async () => {
    for (let x = 0; x < 9; x++) {
      for (let y = 0; y < 9; y++)
        expect((await turn(CellOperation.Flag, x, y)).result).toBeUndefined();
    }
    expect((await turn(CellOperation.Mark, 0, 0)).result).toBeUndefined();
    await turn(CellOperation.Mark, 7, 0);
    const next = await turn(CellOperation.Reveal, 7, 0);
    expect(next.started).toBe(true);
    expect(next.result).toBeUndefined();
  });

  it('wins without flags and automatically flags the remaining mines, including question marks', async () => {
    await turn(CellOperation.Flag, 8, 8);
    await turn(CellOperation.Mark, 8, 8);
    await turn(CellOperation.Flag, 0, 0);
    const playing = await turn(CellOperation.Reveal, 1, 0);
    expect(playing.result).toBeUndefined();
    await turn(CellOperation.Mark, 0, 0);
    const won = await turn(CellOperation.Reveal, 0, 0);
    expect(won.result).toBe(GameResult.Win);
    expect(won.remainingMines).toBe(0);
    expect(won.cells.filter((c) => c.data.state === CellState.Flagged)).toHaveLength(10);
    expect(() =>
      service.operateCell({ operation: CellOperation.Reveal, position: { x: 8, y: 8 } }),
    ).toThrow();
  });

  it('chords only with exactly the displayed number of flags and expands empty neighbors', async () => {
    await turn(CellOperation.Reveal, 7, 0);
    await turn(CellOperation.Flag, 8, 0);
    expect((await turn(CellOperation.RevealNeighbors, 7, 0)).cells).toEqual([]);
    await turn(CellOperation.Flag, 8, 1);
    await turn(CellOperation.Flag, 6, 0);
    expect((await turn(CellOperation.RevealNeighbors, 7, 0)).cells).toEqual([]);
    await turn(CellOperation.Mark, 6, 0);
    const chord = await turn(CellOperation.RevealNeighbors, 7, 0);
    expect(chord.cells).toContainEqual({
      position: { x: 6, y: 0 },
      data: { state: CellState.Revealed, result: 0 },
    });
    expect(chord.cells.length).toBeGreaterThan(8);
  });

  it('loses on an equal but incorrect flag count and preserves the rest of the board', async () => {
    await turn(CellOperation.Reveal, 7, 0);
    await turn(CellOperation.Flag, 8, 0);
    await turn(CellOperation.Flag, 6, 0);
    const lost = await turn(CellOperation.RevealNeighbors, 7, 0);
    expect(lost.result).toBe(GameResult.Lose);
    expect(lost.cells.filter((cell) => cell.data.ending === 'detonated')).toHaveLength(1);
    expect(lost.cells.filter((cell) => cell.data.ending === 'mine')).toHaveLength(8);
    expect(
      lost.cells.filter((cell) => cell.data.ending === 'wrong-flag').map((cell) => cell.position),
    ).toEqual([{ x: 6, y: 0 }]);
    expect(
      lost.cells.some(
        (cell) => cell.position.x === 0 || (cell.position.x === 8 && cell.position.y === 0),
      ),
    ).toBe(false);
  });

  it('places 667 distinct mines in exactly 667 draws and excludes the first cell', () => {
    const field = new Minefield(30, 24, 667);
    const first = field.cells[29][23];
    field.placeMines(first);
    expect(first.mine).toBeUndefined();
    expect(new Set(field.mines.map((mine) => mine.cell)).size).toBe(667);
    expect(Math.random).toHaveBeenCalledTimes(667);
  });

  it('rejects invalid custom games before replacing an existing game', async () => {
    for (const config of [
      { width: 8, height: 9, mineCount: 10 },
      { width: 30, height: 25, mineCount: 10 },
      { width: 9, height: 9, mineCount: 0 },
      { width: 9, height: 9, mineCount: 10.5 },
      { width: 9, height: 9, mineCount: 65 },
    ])
      expect(() => service.start(config)).toThrow(RangeError);
    expect((await turn(CellOperation.Reveal, 7, 0)).started).toBe(true);
  });
});
