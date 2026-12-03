import { ApplicationRef, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { first, fromEvent, interval, merge, switchMap } from 'rxjs';
import { GameConfig, PresetLevel } from '../../../../../shared/models/game';

@Component({
  standalone: false,
  selector: 'mswp-game',
  templateUrl: './game.component.html',
  styleUrl: './game.component.scss',
})
export class GameComponent {
  selection?: PresetLevel | GameConfig;
  readonly readyVersion = signal<string | undefined>(undefined);
  deferredVersion?: string;

  constructor() {
    const updates = inject(SwUpdate);
    if (!updates.isEnabled) return;

    updates.versionUpdates.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event.type === 'VERSION_READY') this.readyVersion.set(event.latestVersion.hash);
    });

    // Navigation already checks for updates. Also cover long-lived and resumed games.
    inject(ApplicationRef)
      .isStable.pipe(
        first((stable) => stable),
        switchMap(() =>
          merge(
            interval(60 * 60 * 1000),
            fromEvent(document, 'visibilitychange'),
            fromEvent(window, 'online'),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        if (document.hidden || !navigator.onLine || !navigator.serviceWorker?.controller) return;
        void updates.checkForUpdate().catch(() => {
          // A failed check can wait until the next resume, reconnect or periodic check.
        });
      });
  }

  showHome() {
    this.selection = undefined;
    this.deferredVersion = undefined;
  }

  applyUpdate() {
    window.location.reload();
  }
}
