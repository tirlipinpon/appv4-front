import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ARRIVAL } from '../../shared/arrival/arrival-steps';
import { ArrivalFrame } from '../../shared/arrival/arrival-frame';

import { AuthService } from '../../core/auth/auth.service';
import { ScreenPreferencesService } from '../../core/screen-preferences/screen-preferences.service';
import { evaluatePasswordRules, isPasswordValid } from '../../shared/password-rules/password-rules';
import { EMAIL_FORMAT_MESSAGE, isPlausibleEmail } from '../../shared/email-format/email-format';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';
import { SignupService } from './data-access/signup.service';

/**
 * Feature signup — email et mot de passe (SCRUM-106).
 * Le choix de rôle est la page suivante, la même qu'après Google ou Facebook (SCRUM-155).
 */
@Component({
  selector: 'app-signup-page',
  imports: [
    FormsModule,
    RouterLink,
    ArrivalFrame,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
  ],
  templateUrl: './signup.page.html',
  styleUrl: './signup.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignupPage {
  protected readonly arrival = ARRIVAL.signup;
  private readonly signupApi = inject(SignupService);
  private readonly auth = inject(AuthService);
  private readonly screenPrefs = inject(ScreenPreferencesService);
  private readonly router = inject(Router);

  displayName = '';

  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  readonly passwordRules = computed(() => evaluatePasswordRules(this.password()));
  readonly emailFormatError = computed(() => {
    const value = this.email().trim();
    if (!value || isPlausibleEmail(value)) {
      return null;
    }
    return EMAIL_FORMAT_MESSAGE;
  });
  readonly canSubmit = computed(() => {
    return isPlausibleEmail(this.email()) && isPasswordValid(this.password()) && !this.loading();
  });

  submit(): void {
    if (this.loading() || !isPlausibleEmail(this.email()) || !isPasswordValid(this.password())) {
      return;
    }
    this.error.set(null);
    this.loading.set(true);

    this.signupApi.signup(this.email().trim(), this.password(), this.displayName).subscribe({
      next: (res) => {
        this.auth.setToken(res.token);
        this.loading.set(false);
        void this.router.navigateByUrl(this.screenPrefs.landingUrlForSession());
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.extractMessage(err));
      },
    });
  }

  private extractMessage(err: HttpErrorResponse): string {
    const fallback =
      err.status === 0
        ? 'Impossible de joindre le serveur. Vérifie que le back tourne.'
        : 'Inscription impossible.';
    return httpErrorMessage(err, fallback);
  }
}
