import { Component } from '@angular/core';

import { GameConfig } from '../../../../../shared/models/game';
import { GameService } from '../core/services/game.service';

@Component({
  standalone: false,
  selector: 'mswp-game',
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.scss'],
})
export class GameComponent {
  gameConfig?: GameConfig;
  position: 'home' | 'game' = 'home';

  constructor(private readonly gameService: GameService) {}

  startGameWith(config: GameConfig): void {
    this.position = 'game';
    this.gameService
      .start(config)
      .subscribe((acceptedConfig) => (this.gameConfig = acceptedConfig));
  }
}
