import { Component, EventEmitter, Output } from '@angular/core';
import { GameService } from '../../core/services/game.service';
import {
  GameConfig,
  gameConfigError,
  maxMineCount,
  PresetLevel,
} from '../../../../../../shared/models/game';

@Component({
  standalone: false,
  selector: 'mswp-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent {
  readonly title = 'Minesweeper';
  readonly levels = ['easy', 'normal', 'hard'] as const;
  readonly presets = GameService.Preset;
  customConfig: GameConfig = { width: 9, height: 9, mineCount: 10 };
  isSettingCustomGame = false;
  readonly maxMineCount = maxMineCount;
  @Output() readonly gameStart = new EventEmitter<PresetLevel | GameConfig>();

  get configError(): string | undefined {
    return gameConfigError(this.customConfig);
  }

  startCustomGame(): void {
    if (!this.configError) this.gameStart.emit({ ...this.customConfig });
  }
}
