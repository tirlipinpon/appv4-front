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

import type { ProjetClosFil, ProjetResponse } from '../../../core/api/api-models';
import { httpErrorMessage } from '../../../shared/http-error-message/http-error-message';
import { ParentProjetService } from '../data-access/parent-projet.service';

/**
 * Bloc Projet sur la fiche enfant (ADMIN-69).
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

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['childId']) {
      this.reload();
    }
  }

  protected imageSrc(raw: string): string {
    return raw.startsWith('data:') ? raw : `data:image/webp;base64,${raw}`;
  }

  protected allow(allowed: boolean): void {
    this.run(() => this.api.allow(this.childId(), allowed));
  }

  protected stop(): void {
    this.run(() => this.api.stop(this.childId()));
  }

  protected validate(item: ProjetClosFil): void {
    if (item.id == null) {
      return;
    }
    this.run(() => this.api.validate(this.childId(), item.id!));
  }

  protected canValidate(item: ProjetClosFil): boolean {
    return this.canDecide() && item.state === 'fini' && item.validated !== true;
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
