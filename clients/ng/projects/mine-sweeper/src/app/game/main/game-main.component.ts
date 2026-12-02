import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

import { GameConfig } from '../../../../../../shared/models/game';

@Component({
  standalone: false,
  selector: 'mswp-game-main',
  templateUrl: './game-main.component.html',
  styleUrls: ['./game-main.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameMainComponent {
  @Input() readonly config?: GameConfig;
}
