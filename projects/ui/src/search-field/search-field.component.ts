import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';

/**
 * Champ de recherche partagé : loupe, saisie, reset.
 * Apprendre et l'admin Parents fournissent chacun leurs suggestions à côté.
 */
@Component({
  selector: 'app-search-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-field.component.html',
  styleUrl: './search-field.component.scss',
})
export class SearchFieldComponent {
  readonly value = model('');
  readonly placeholder = input('');
  readonly ariaLabel = input.required<string>();
  readonly testId = input('search');
  readonly cleared = output<void>();
  readonly enter = output<void>();

  protected readonly showReset = computed(() => this.value().trim().length > 0);

  protected onInput(event: Event): void {
    const target = event.target;
    this.value.set(target instanceof HTMLInputElement ? target.value : '');
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.enter.emit();
    }
  }

  protected clear(): void {
    this.value.set('');
    this.cleared.emit();
  }
}
