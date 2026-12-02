import { CellResult, CellResultData } from './cell';

export interface GameConfig {
  width: number;
  height: number;
  mineCount: number;
}

export function maxMineCount(width: number, height: number): number {
  return (width - 1) * (height - 1);
}

export function gameConfigError({ width, height, mineCount }: GameConfig): string | undefined {
  if (!Number.isInteger(width) || width < 9 || width > 30) {
    return 'Width must be a whole number from 9 to 30.';
  }
  if (!Number.isInteger(height) || height < 9 || height > 24) {
    return 'Height must be a whole number from 9 to 24.';
  }
  const maximum = maxMineCount(width, height);
  if (!Number.isInteger(mineCount) || mineCount < 10 || mineCount > maximum) {
    return `Mine count must be a whole number from 10 to ${maximum}.`;
  }
  return undefined;
}

export interface MinefieldConfig extends GameConfig {
  results: CellResultData[][];
}

export type PresetLevel = 'easy' | 'normal' | 'hard';
export function isPresetLevel(arg: unknown): arg is PresetLevel {
  return arg === 'easy' || arg === 'normal' || arg === 'hard';
}

export enum GameResult {
  Win = 'Win',
  Lose = 'Lose',
}

export interface CellOperationResult {
  cells: CellResult[];
  started: boolean;
  remainingMines: number;
  result?: GameResult;
}
