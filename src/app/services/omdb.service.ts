import { DestroyRef, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  MediaType,
  OmdbDetailResponse,
  OmdbSearchResponse,
} from '../models/omdb.model';

@Injectable({ providedIn: 'root' })
export class OmdbService {
  private readonly baseUrl = 'https://www.omdbapi.com/';
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);

  // Reactive state signals
  readonly apiKey = signal<string>(
    this.isBrowser ? (localStorage.getItem('omdb_api_key') ?? '') : '',
  );
  readonly rawQuery = signal<string>('Dune');
  readonly debouncedQuery = signal<string>('Dune');
  readonly mediaType = signal<MediaType>('');
  readonly page = signal<number>(1);
  readonly selectedImdbId = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (!this.isBrowser) return;

      const key = this.apiKey().trim();
      if (key) {
        localStorage.setItem('omdb_api_key', key);
      } else {
        localStorage.removeItem('omdb_api_key');
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }
    });
  }

  updateApiKey(value: string): void {
    this.apiKey.set(value);
  }

  // Call this from the input handler instead of writing to signals inside an effect()
  updateSearchQuery(value: string): void {
    this.rawQuery.set(value);

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.debouncedQuery.set(value.trim());
      this.page.set(1);
    }, 350);
  }

  // Reactive search resource (auto-cancels previous in-flight requests)
  readonly searchResource = httpResource<OmdbSearchResponse>(() => {
    const key = this.apiKey().trim();
    const s = this.debouncedQuery();
    if (!key || s.length < 2) return undefined;

    const params = new URLSearchParams({
      apikey: key,
      s,
      page: String(this.page()),
    });

    const type = this.mediaType();
    if (type) params.set('type', type);

    return `${this.baseUrl}?${params.toString()}`;
  });

  // Reactive detail resource for the selected movie modal
  readonly detailResource = httpResource<OmdbDetailResponse>(() => {
    const key = this.apiKey().trim();
    const id = this.selectedImdbId();
    if (!key || !id) return undefined;

    const params = new URLSearchParams({
      apikey: key,
      i: id,
      plot: 'full',
    });

    return `${this.baseUrl}?${params.toString()}`;
  });

  // Derived signals
  readonly movies = computed(() => {
    if (!this.searchResource.hasValue()) return [];
    const data = this.searchResource.value();
    return data.Response === 'True' ? (data.Search ?? []) : [];
  });

  readonly totalResults = computed(() => {
    if (!this.searchResource.hasValue()) return 0;
    return Number(this.searchResource.value().totalResults ?? 0);
  });

  readonly totalPages = computed(() => Math.ceil(this.totalResults() / 10));

  readonly apiError = computed(() => {
    if (this.searchResource.error()) {
      return 'Network error while reaching OMDb (check your API key or internet connection).';
    }
    if (this.searchResource.hasValue()) {
      const data = this.searchResource.value();
      if (data.Response === 'False') {
        return data.Error ?? 'No results found.';
      }
    }
    return null;
  });

  readonly detailError = computed(() => {
    if (this.detailResource.error()) {
      return 'Network error while loading title details.';
    }
    if (this.detailResource.hasValue()) {
      const data = this.detailResource.value();
      if (data.Response === 'False') {
        return data.Error ?? 'Title details were not found.';
      }
    }
    return null;
  });

  updateType(type: MediaType): void {
    this.mediaType.set(type);
    this.page.set(1);
  }

  nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
    }
  }

  prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
    }
  }
}