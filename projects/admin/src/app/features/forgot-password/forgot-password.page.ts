import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ARRIVAL } from '../../shared/arrival/arrival-steps';
import { ArrivalFrame } from '../../shared/arrival/arrival-frame';

import { ForgotPasswordService } from './data-access/forgot-password.service';
import { EMAIL_FORMAT_MESSAGE, isPlausibleEmail } from '../../shared/email-format/email-format';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';

/**
 * Feature forgot-password — saisie email (SCRUM-109).
 * Succès toujours générique (email connu ou non).
 */
@Component({
  selector: 'app-forgot-password-page',
  imports: [
    FormsModule,
    RouterLink,
    ArrivalFrame,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  templateUrl: './forgot-password.page.html',
  styleUrl: './forgot-password.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPage {
  protected readonly arrival = ARRIVAL.forgot;
  private readonly api = inject(ForgotPasswordService);

  readonly email = signal('');
  readonly successMessage = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  readonly canSubmit = computed(() => isPlausibleEmail(this.email()) && !this.loading());
  readonly emailFormatError = computed(() => {
    const value = this.email().trim();
    if (!value || isPlausibleEmail(value)) {
      return null;
    }
    return EMAIL_FORMAT_MESSAGE;
  });

  submit(): void {
    if (this.loading() || !isPlausibleEmail(this.email())) {
      return;
    }
    this.error.set(null);
    this.successMessage.set(null);
    this.loading.set(true);

    this.api.requestReset(this.email().trim()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.successMessage.set(
          res.message ||
            'Si un compte existe pour cet email, un lien de réinitialisation a été envoyé.',
        );
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        // Validation email invalide côté API (400) — sinon message générique réseau
        if (err.status === 400) {
          this.error.set(httpErrorMessage(err, 'Adresse email invalide.'));
          return;
        }
        if (err.status === 0) {
          this.error.set(httpErrorMessage(err, 'Impossible de joindre le serveur. Vérifie que le back tourne.'));
          return;
        }
        // Anti-énumération : en cas d'erreur inattendue, ne pas révéler l'existence du compte
        this.successMessage.set(
          'Si un compte existe pour cet email, un lien de réinitialisation a été envoyé.',
        );
      },
    });
  }
}
