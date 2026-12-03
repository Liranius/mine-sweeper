import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { copyGameLink, gameUrl } from './game-link';

@Component({
  selector: 'mswp-share-game',
  templateUrl: './share-game.component.html',
  styleUrl: './share-game.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareGameComponent {
  readonly url = gameUrl();
  readonly message = signal('');
  readonly sharing = signal(false);

  async share(dialog: HTMLDialogElement): Promise<void> {
    const data = { title: document.title, url: this.url };
    if (navigator.share) {
      try {
        if (!navigator.canShare || navigator.canShare(data)) {
          this.sharing.set(true);
          await navigator.share(data);
          return;
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      } finally {
        this.sharing.set(false);
      }
    }
    if (!dialog.isConnected) return;
    this.message.set('');
    dialog.showModal();
  }

  async copy(input: HTMLTextAreaElement): Promise<void> {
    if (await copyGameLink(this.url)) {
      this.message.set('Link copied');
    } else {
      input.focus();
      input.select();
      this.message.set('Select and copy the link above.');
    }
  }
}
