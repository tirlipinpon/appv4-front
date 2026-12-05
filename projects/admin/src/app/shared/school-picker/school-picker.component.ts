import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { SchoolAddressMatchResponse, SchoolOption } from '../../core/api/api-models';
import { bestSchoolNameGhost } from './school-name-ghost';

/** Adresse à valider par le back. {@code confirmed} : l'adulte a relu l'adresse normalisée. */
export interface SchoolAddressQuery {
  lines: string[];
  confirmed: boolean;
}

type SearchMode = 'name' | 'address';

const NAME_PAUSE_MS = 300;
const NAME_MIN_LENGTH = 2;
/** Limites de SchoolAddressMatchRequest côté back. */
const ADDRESS_MAX_LINES = 4;
const ADDRESS_LINE_MAX_LENGTH = 200;

/**
 * Sélecteur d'École de l'annuaire : pays, puis nom ou adresse, puis une carte.
 * Aucun appel HTTP ici : l'hôte reçoit les recherches, appelle l'API et renvoie les résultats.
 * Le choix émis est toujours une ligne de l'annuaire renvoyée par l'API.
 * Sur le nom : suggestion grise dans le champ (Tab l'accepte) ; la valeur reste le texte tapé sinon.
 */
@Component({
  selector: 'app-school-picker',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './school-picker.component.html',
  styleUrl: './school-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchoolPickerComponent implements OnDestroy {
  /** Pays présents dans l'annuaire. {@code null} tant qu'ils ne sont pas chargés. */
  readonly countries = input<readonly string[] | null>(null);
  readonly country = input<string | null>(null);
  /** Faux quand l'hôte choisit le pays ailleurs (fiche enfant : le pays décide aussi des classes). */
  readonly countryEditable = input(true);
  /** Faux quand l'hôte a déjà son propre bouton de retrait. */
  readonly clearable = input(true);
  readonly selected = input<SchoolOption | null>(null);
  readonly nameResults = input<readonly SchoolOption[]>([]);
  readonly addressResult = input<SchoolAddressMatchResponse | null>(null);
  readonly disabled = input(false);

  readonly countryChange = output<string | null>();
  readonly nameSearch = output<string>();
  readonly addressSearch = output<SchoolAddressQuery>();
  readonly picked = output<SchoolOption>();
  readonly cleared = output<void>();

  readonly mode = signal<SearchMode>('name');
  readonly nameText = linkedSignal<string | null, string>({ source: this.country, computation: () => '' });
  readonly addressText = linkedSignal<string | null, string>({ source: this.country, computation: () => '' });
  /** Texte de la dernière validation : le résultat reçu ne vaut que pour ce texte. */
  private readonly validatedText = linkedSignal<string | null, string | null>({
    source: this.country,
    computation: () => null,
  });
  private validatedLines: string[] = [];
  private nameTimer: ReturnType<typeof setTimeout> | null = null;

  readonly countryInDirectory = computed(() => {
    const country = this.country();
    const countries = this.countries();
    return !!country && countries !== null && countries.includes(country);
  });

  readonly countryMissing = computed(() => {
    const country = this.country();
    const countries = this.countries();
    return !!country && countries !== null && !countries.includes(country);
  });

  readonly searchable = computed(() => this.countryInDirectory() && !this.disabled());

  readonly addressLines = computed(() =>
    this.addressText()
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== ''),
  );

  readonly addressTooLong = computed(() => {
    const lines = this.addressLines();
    return lines.length > ADDRESS_MAX_LINES || lines.some((line) => line.length > ADDRESS_LINE_MAX_LENGTH);
  });

  readonly addressReady = computed(
    () => this.searchable() && this.addressLines().length > 0 && !this.addressTooLong(),
  );

  readonly addressOutcome = computed(() => {
    const sent = this.validatedText();
    return sent !== null && sent === this.addressText() ? this.addressResult() : null;
  });

  readonly cards = computed<readonly SchoolOption[]>(() => {
    if (this.mode() === 'name') {
      return this.nameText().trim().length >= NAME_MIN_LENGTH ? this.nameResults() : [];
    }
    const outcome = this.addressOutcome();
    return outcome?.status === 'RESOLVED' ? outcome.schools : [];
  });

  /** Suite grise après le texte tapé ; vide tant qu'aucune école ne colle. */
  readonly nameGhost = computed(() => {
    if (this.mode() !== 'name') {
      return '';
    }
    return bestSchoolNameGhost(this.nameText(), this.nameResults());
  });

  ngOnDestroy(): void {
    this.clearNameTimer();
  }

  onCountry(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.countryChange.emit(value === '' ? null : value);
  }

  onName(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.nameText.set(text);
    this.scheduleNameSearch(text);
  }

  /** Tab (ou flèche droite en fin de saisie) ajoute la suite grise au texte du champ, sans choisir l'école. */
  onNameKeydown(event: KeyboardEvent): void {
    const ghost = this.nameGhost();
    if (!ghost || this.disabled()) {
      return;
    }
    const input = event.target as HTMLInputElement;
    const atEnd = input.selectionStart === this.nameText().length && input.selectionEnd === this.nameText().length;
    const accept = event.key === 'Tab' || (event.key === 'ArrowRight' && atEnd);
    if (!accept) {
      return;
    }
    event.preventDefault();
    const next = this.nameText() + ghost;
    this.nameText.set(next);
    input.value = next;
    input.setSelectionRange(next.length, next.length);
    this.scheduleNameSearch(next);
  }

  onAddress(event: Event): void {
    this.addressText.set((event.target as HTMLTextAreaElement).value);
  }

  validateAddress(): void {
    if (!this.addressReady()) {
      return;
    }
    this.validatedText.set(this.addressText());
    this.validatedLines = this.addressLines();
    this.addressSearch.emit({ lines: this.validatedLines, confirmed: false });
  }

  confirmAddress(): void {
    if (!this.searchable() || this.addressOutcome()?.status !== 'NEEDS_CONFIRMATION') {
      return;
    }
    this.addressSearch.emit({ lines: this.validatedLines, confirmed: true });
  }

  pick(school: SchoolOption): void {
    if (this.disabled()) {
      return;
    }
    this.picked.emit(school);
  }

  clear(): void {
    if (this.disabled() || !this.selected()) {
      return;
    }
    this.cleared.emit();
  }

  /** Rue, code postal et commune tels que l'annuaire les donne ; un champ vide est omis. */
  addressOf(school: SchoolOption): string {
    const place = [school.postalCode, school.city].filter((part) => !!part).join(' ');
    return [school.street, place].filter((part) => !!part).join(', ');
  }

  private scheduleNameSearch(text: string): void {
    this.clearNameTimer();
    if (text.trim().length < NAME_MIN_LENGTH) {
      return;
    }
    this.nameTimer = setTimeout(() => {
      this.nameTimer = null;
      const query = this.nameText().trim();
      if (query === text.trim() && this.searchable()) {
        this.nameSearch.emit(query);
      }
    }, NAME_PAUSE_MS);
  }

  private clearNameTimer(): void {
    if (this.nameTimer !== null) {
      clearTimeout(this.nameTimer);
      this.nameTimer = null;
    }
  }
}
