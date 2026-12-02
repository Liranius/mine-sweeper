import { Component } from '@angular/core';
import { GameConfig, PresetLevel } from '../../../../../shared/models/game';

@Component({
  standalone: false,
  selector: 'mswp-game',
  templateUrl: './game.component.html',
  styleUrl: './game.component.scss',
})
export class GameComponent {
  selection?: PresetLevel | GameConfig;
}
