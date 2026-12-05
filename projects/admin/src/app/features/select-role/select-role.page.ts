import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ARRIVAL } from '../../shared/arrival/arrival-steps';
import { ArrivalFrame } from '../../shared/arrival/arrival-frame';

import { ActiveRoleService } from '../../core/auth/active-role.service';
import { SpaceRoles, spaceRoleLabel, type SpaceRole } from '../../core/auth/space-roles';
import { ScreenPreferencesService } from '../../core/screen-preferences/screen-preferences.service';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';

/**
 * Choix d'espace quand le jeton n'en a pas encore (SCRUM-128).
 * Pas de tableau de bord : les titres sont SCRUM-131.
 */
@Component({
  selector: 'app-select-role-page',
  imports: [ArrivalFrame, MatCardModule, MatButtonModule],
  templateUrl: './select-role.page.html',
  styleUrl: './select-role.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectRolePage {
  protected readonly arrival = ARRIVAL.space;
  private readonly rolesApi = inject(ActiveRoleService);
  private readonly screenPrefs = inject(ScreenPreferencesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly choices: SpaceRole[] = [SpaceRoles.parent, SpaceRoles.teacher];
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  buttonLabel(role: SpaceRole): string {
    const label = spaceRoleLabel(role);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  choose(role: SpaceRole): void {
    this.loading.set(true);
    this.error.set(null);
    this.rolesApi
      .switchTo(role)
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
}
