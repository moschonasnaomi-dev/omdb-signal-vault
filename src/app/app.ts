import { Component, HostListener, inject, signal } from '@angular/core';
import { OmdbService } from './services/omdb.service';
import { MediaType } from './models/omdb.model';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly omdb = inject(OmdbService);

  // Track broken poster URLs so they swap cleanly to a fallback card
  protected readonly brokenPosters = signal<ReadonlySet<string>>(new Set());

  protected readonly filters: { label: string; value: MediaType }[] = [
    { label: 'All', value: '' },
    { label: 'Movies', value: 'movie' },
    { label: 'Series', value: 'series' },
    { label: 'Episodes', value: 'episode' },
  ];

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.omdb.updateSearchQuery(value);
  }

  protected onKeyInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.omdb.updateApiKey(value);
  }

  protected hasValidPoster(poster: string | undefined, imdbID: string | undefined): boolean {
    return Boolean(
      poster &&
      poster !== 'N/A' &&
      (!imdbID || !this.brokenPosters().has(imdbID)),
    );
  }

  protected markPosterBroken(imdbID: string | undefined): void {
    if (!imdbID) return;
    this.brokenPosters.update((prev) => new Set(prev).add(imdbID));
  }

  protected closeModal(): void {
    this.omdb.selectedImdbId.set(null);
  }

  protected openDetail(imdbID: string): void {
    this.omdb.selectedImdbId.set(imdbID);
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    this.closeModal();
  }
}
