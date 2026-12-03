import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { MinefieldConfig, PresetLevel } from '../../../../../../../shared/models/game';
import { renderPoster } from './result-poster';

@Component({
  selector: 'mswp-share-result',
  templateUrl: './share-result.component.html',
  styleUrl: './share-result.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareResultComponent {
  readonly board = input.required<MinefieldConfig>();
  readonly level = input.required<PresetLevel | 'custom'>();
  readonly seconds = input.required<number>();
  readonly newBest = input.required<boolean>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly gameUrl =
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? document.baseURI;
  readonly poster = signal<{ file: File; url: string; canShare: boolean } | undefined>(undefined);
  readonly rendering = signal(false);
  readonly sharing = signal(false);
  readonly message = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => {
      const image = this.poster();
      if (image) URL.revokeObjectURL(image.url);
    });
  }

  async open(dialog: HTMLDialogElement): Promise<void> {
    this.message.set('');
    dialog.showModal();
    if (this.poster() || this.rendering()) return;

    this.rendering.set(true);
    try {
      // Prepare the file before the share click so the system sheet keeps its user activation.
      const file = await renderPoster(this.board(), this.level(), this.seconds(), this.newBest());
      if (this.destroyRef.destroyed) return;
      const canShare = !!navigator.share && !!navigator.canShare?.({ files: [file] });
      this.poster.set({ file, url: URL.createObjectURL(file), canShare });
    } catch {
      this.message.set('Could not create the image. Reopen to try again or copy the link.');
    } finally {
      this.rendering.set(false);
    }
  }

  async share(file: File): Promise<void> {
    this.sharing.set(true);
    this.message.set('');
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        this.message.set('Could not share. Save the image or copy the link instead.');
      }
    } finally {
      this.sharing.set(false);
    }
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.gameUrl);
      this.message.set('Link copied');
    } catch {
      this.message.set(this.gameUrl);
    }
  }
}
