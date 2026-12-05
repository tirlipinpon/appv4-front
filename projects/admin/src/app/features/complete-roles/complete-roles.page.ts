import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ARRIVAL } from '../../shared/arrival/arrival-steps';
import { ArrivalFrame } from '../../shared/arrival/arrival-frame';

import { SpaceRoles, type SpaceRole } from '../../core/auth/space-roles';
import { ScreenPreferencesService } from '../../core/screen-preferences/screen-preferences.service';
import { CompleteRolesService } from './data-access/complete-roles.service';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';

/**
 * Choix de rôle après la création du compte (SCRUM-155).
 * Email, Google et Facebook arrivent ici s'ils n'ont pas encore de rôle.
 */
@Component({
  selector: 'app-complete-roles-page',
  imports: [ArrivalFrame, MatCardModule, MatCheckboxModule, MatButtonModule],
  templateUrl: './complete-roles.page.html',
  styleUrl: './complete-roles.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompleteRolesPage {
  protected readonly arrival = ARRIVAL.roles;
  private readonly api = inject(CompleteRolesService);
  private readonly screenPrefs = inject(ScreenPreferencesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly wantParent = signal(false);
  readonly wantTeacher = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly canSubmit = computed(
    () => (this.wantParent() || this.wantTeacher()) && !this.loading(),
  );

  submit(): void {
    if (!this.canSubmit()) {
      return;
    }
    this.error.set(null);
    this.loading.set(true);
    this.api
      .complete(this.selectedRoles())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigateByUrl(this.screenPrefs.landingUrlForSession());
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          this.error.set(httpErrorMessage(err, 'Choix impossible.'));
        },
      });
  }

  private selectedRoles(): SpaceRole[] {
    const roles: SpaceRole[] = [];
    if (this.wantParent()) {
      roles.push(SpaceRoles.parent);
    }
    if (this.wantTeacher()) {
      roles.push(SpaceRoles.teacher);
    }
    return roles;
  }
}
