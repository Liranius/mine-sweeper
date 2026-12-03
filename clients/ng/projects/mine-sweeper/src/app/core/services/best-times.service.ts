import { Injectable } from '@angular/core';
import { PresetLevel } from '../../../../../../shared/models/game';

@Injectable({ providedIn: 'root' })
export class BestTimesService {
  readonly times: Partial<Record<PresetLevel, number>> = {};
  readonly levels = ['easy', 'normal', 'hard'] as const;

  constructor() {
    for (const level of this.levels) this.read(level);
  }

  record(level: PresetLevel, seconds: number): boolean {
    this.read(level);
    if (seconds >= (this.times[level] ?? Infinity)) return false;
    this.times[level] = seconds;
    try {
      localStorage.setItem('minesweeper.best.' + level, String(seconds));
    } catch {
      // Keep the record in memory if storage is unavailable.
    }
    return true;
  }

  private read(level: PresetLevel): void {
    try {
      const value = Number(localStorage.getItem('minesweeper.best.' + level));
      if (Number.isInteger(value) && value >= 1 && value <= 999)
        this.times[level] = Math.min(this.times[level] ?? Infinity, value);
    } catch {
      // Reading storage can be denied by browser privacy settings.
    }
  }
}
