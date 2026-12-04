import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SearchFieldComponent } from '@appv4/ui';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';

import type { AdminParentSuggestionItem } from '../../../core/api/api-models';
import { SpaceHeader } from '../../../core/layout/space-header';
import { httpErrorMessage } from '../../../shared/http-error-message/http-error-message';
import { ParentsSearchService } from './data-access/parents-search.service';

/**
 * Page admin Parents : retrouver un parent par nom affiché (ADMIN-66).
 * Pas de Blocage dans ce lot — fiche lecture seule après choix.
 */
@Component({
  selector: 'app-parents-page',
  imports: [SearchFieldComponent, SpaceHeader],
  templateUrl: './parents.page.html',
  styleUrl: './parents.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParentsPage {
  private readonly api = inject(ParentsSearchService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queries = new Subject<string>();

  readonly query = signal('');
  readonly suggestions = signal<AdminParentSuggestionItem[]>([]);
  readonly selected = signal<AdminParentSuggestionItem | null>(null);
  readonly error = signal<string | null>(null);
  readonly listOpen = signal(false);

  constructor() {
    this.queries
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        tap((text) => {
          if (!text) {
            this.suggestions.set([]);
            this.listOpen.set(false);
            this.error.set(null);
          }
        }),
        switchMap((text) => {
          if (!text) {
            return of<AdminParentSuggestionItem[]>([]);
          }
          this.error.set(null);
          return this.api.suggest(text).pipe(
            catchError((err: HttpErrorResponse) => {
              this.error.set(httpErrorMessage(err, 'Impossible de chercher un parent.'));
              this.suggestions.set([]);
              this.listOpen.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((rows) => {
        if (this.query().trim().length === 0) {
          return;
        }
        this.suggestions.set(rows);
        this.listOpen.set(rows.length > 0);
      });
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    if (this.selected() !== null) {
      this.selected.set(null);
    }
    this.queries.next(value.trim());
  }

  protected onCleared(): void {
    this.query.set('');
    this.selected.set(null);
    this.suggestions.set([]);
    this.listOpen.set(false);
    this.error.set(null);
    this.queries.next('');
  }

  protected choose(item: AdminParentSuggestionItem): void {
    this.selected.set(item);
    this.query.set(item.displayName);
    this.suggestions.set([]);
    this.listOpen.set(false);
    this.error.set(null);
  }

  protected onEnter(): void {
    const first = this.suggestions()[0];
    if (first) {
      this.choose(first);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.listOpen.set(false);
  }
}
