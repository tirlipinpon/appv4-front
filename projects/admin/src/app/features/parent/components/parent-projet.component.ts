import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import type { ProjetClosFil, ProjetFil, ProjetResponse } from '../../../core/api/api-models';
import { httpErrorMessage } from '../../../shared/http-error-message/http-error-message';
import { ParentProjetService } from '../data-access/parent-projet.service';

type OpenFil = ProjetFil & {
  createdAt?: string | null;
  idea?: string | null;
  stateLabel?: string | null;
  stepLabel?: string | null;
  attenduLabel?: string | null;
};

type ClosedFil = ProjetClosFil & {
  createdAt?: string | null;
  idea?: string | null;
  stateLabel?: string | null;
};

interface ProjetRow {
  key: string;
  testId: string;
  createdAt: string | null;
  status: string | null;
  idea: string | null;
  step: string | null;
  question: string | null;
  understood: string | null;
  attendu: string | null;
  options: string[];
  choices: string[];
  resume: string | null;
  proposition: string | null;
  imageRelevant: boolean | null;
  notice: string | null;
  messages: string[];
  images: string[];
  stopPhrase: string | null;
  validated: boolean;
  canStop: boolean;
  canValidate: boolean;
  projectId: number | null;
}

/**
 * Bloc Projet d'un enfant, sur l'onglet Matières (ADMIN-69).
 * Autoriser, lire, arrêter et valider selon les flags API et le rôle référent.
 */
@Component({
  selector: 'app-parent-projet',
  imports: [MatButtonModule],
  templateUrl: './parent-projet.component.html',
  styleUrl: './parent-projet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParentProjetComponent implements OnChanges {
  private readonly api = inject(ParentProjetService);
  private readonly createdAtFormat = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  });

  readonly childId = input.required<number>();
  readonly referent = input(false);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly projet = signal<ProjetResponse | null>(null);

  protected readonly visible = computed(() => this.projet()?.visible === true);
  protected readonly open = computed(() => this.projet()?.open ?? null);
  protected readonly closed = computed(() => this.projet()?.closed ?? []);
  protected readonly offer = computed(() => this.projet()?.offer === true);
  protected readonly canDecide = computed(() => this.referent() === true);
  protected readonly showAuth = computed(
    () => this.canDecide() && this.open() == null && (!this.offer() || this.closed().length === 0),
  );
  protected readonly rows = computed(() => {
    const rows: ProjetRow[] = [];
    const open = this.open();
    if (open != null) {
      rows.push(this.openRow(open));
    }
    for (const item of this.closed()) {
      rows.push(this.closedRow(item));
    }
    return rows;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['childId']) {
      this.reload();
    }
  }

  protected imageSrc(raw: string): string {
    return raw.startsWith('data:') ? raw : `data:image/webp;base64,${raw}`;
  }

  protected createdLabel(value: string | null): string | null {
    if (value == null || value.trim() === '') {
      return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    return this.createdAtFormat.format(date);
  }

  protected allow(allowed: boolean): void {
    this.run(() => this.api.allow(this.childId(), allowed));
  }

  protected stop(): void {
    this.run(() => this.api.stop(this.childId()));
  }

  protected hasDetails(row: ProjetRow): boolean {
    return (
      row.step != null ||
      row.question != null ||
      row.understood != null ||
      row.attendu != null ||
      row.options.length > 0 ||
      row.choices.length > 0 ||
      row.resume != null ||
      row.proposition != null ||
      row.imageRelevant !== null ||
      row.notice != null ||
      row.messages.length > 0 ||
      row.stopPhrase != null ||
      row.validated
    );
  }

  protected validate(row: ProjetRow): void {
    const projectId = row.projectId;
    if (projectId == null) {
      return;
    }
    this.run(() => this.api.validate(this.childId(), projectId));
  }

  private openRow(open: ProjetFil): ProjetRow {
    const fil = open as OpenFil;
    const pack = fil.pack;
    return {
      key: `open-${fil.id ?? 'courant'}`,
      testId: 'parent-projet-open',
      createdAt: this.text(fil.createdAt),
      status: this.text(fil.stateLabel),
      idea: this.idea(fil.idea, pack?.idea),
      step: this.text(fil.stepLabel) ?? this.text(fil.step),
      question: this.text(fil.question),
      understood: this.text(fil.understood),
      attendu: this.text(fil.attenduLabel) ?? this.text(fil.attendu),
      options: fil.options ?? [],
      choices: this.choices(pack?.choices, fil.choices),
      resume: this.text(pack?.resume),
      proposition: this.text(pack?.proposition),
      imageRelevant: pack?.image ?? null,
      notice: this.text(fil.notice),
      messages: fil.messages ?? [],
      images: fil.images ?? [],
      stopPhrase: null,
      validated: false,
      canStop: this.canDecide(),
      canValidate: false,
      projectId: fil.id ?? null,
    };
  }

  private closedRow(item: ProjetClosFil): ProjetRow {
    const fil = item as ClosedFil;
    const pack = fil.pack;
    return {
      key: `closed-${fil.id ?? fil.state ?? 'clos'}`,
      testId: `parent-projet-closed-${fil.id}`,
      createdAt: this.text(fil.createdAt),
      status: this.text(fil.stateLabel) ?? this.text(fil.state),
      idea: this.idea(fil.idea, pack?.idea),
      step: null,
      question: null,
      understood: null,
      attendu: null,
      options: [],
      choices: pack?.choices ?? [],
      resume: this.text(pack?.resume),
      proposition: this.text(pack?.proposition),
      imageRelevant: pack?.image ?? null,
      notice: null,
      messages: fil.messages ?? [],
      images: fil.images ?? [],
      stopPhrase: this.text(fil.stopPhrase),
      validated: fil.validated === true,
      canStop: false,
      canValidate: this.canDecide() && fil.state === 'fini' && fil.validated !== true,
      projectId: fil.id ?? null,
    };
  }

  private idea(direct: string | null | undefined, packed: string | null | undefined): string | null {
    return this.text(direct) ?? this.text(packed);
  }

  private choices(packed: string[] | undefined, live: string[] | undefined): string[] {
    if (packed != null && packed.length > 0) {
      return packed;
    }
    return live ?? [];
  }

  private text(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.read(this.childId()).subscribe({
      next: (response) => {
        this.projet.set(response);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.projet.set(null);
        this.loading.set(false);
        this.error.set(httpErrorMessage(err, 'Impossible de charger le projet.'));
      },
    });
  }

  private run(call: () => ReturnType<ParentProjetService['read']>): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    call().subscribe({
      next: (response) => {
        this.projet.set(response);
        this.busy.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(httpErrorMessage(err, 'Action projet refusée.'));
      },
    });
  }
}
