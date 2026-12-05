import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type {
  AvatarChoice,
  TeacherProfileResponse,
  UpdateTeacherProfileRequest,
} from '../../core/api/api-models';
import { ConnectedAccountService } from '../../core/auth/connected-account.service';
import { SpaceHeader } from '../../core/layout/space-header';
import { UnsavedChangesRegistry } from '../../core/unsaved-changes/unsaved-changes.registry';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';
import {
  PROFILE_PENDING_EDIT,
  profileDisplayNameProblem,
} from '../../shared/profile-contact/profile-display-name';
import { TeacherProfileService } from './data-access/teacher-profile.service';

/**
 * Fiche du professeur (SCRUM-159, SCRUM-200).
 * Les écoles se règlent sur leur page : cet écran n'envoie pas ``schools``
 * pour ne pas écraser une modification faite ailleurs.
 */
@Component({
  selector: 'app-teacher-profile-page',
  imports: [FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule, SpaceHeader],
  templateUrl: './teacher-profile.page.html',
  styleUrl: './teacher-profile.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherProfilePage implements OnInit {
  private readonly api = inject(TeacherProfileService);
  private readonly account = inject(ConnectedAccountService);
  private readonly unsaved = inject(UnsavedChangesRegistry);

  readonly email = signal('');
  readonly displayName = signal('');
  readonly contactEmail = signal('');
  readonly phone = signal('');
  readonly avatarCode = signal('');
  readonly avatarChoices = signal<AvatarChoice[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly ready = signal(false);
  readonly saved = signal(false);
  readonly error = signal<string | null>(null);
  readonly nameError = signal<string | null>(null);
  /** Saisie arrivée après l'envoi : on ne l'écrase pas avec la réponse. */
  readonly pendingNotice = signal<string | null>(null);

  ngOnInit(): void {
    this.api.load().subscribe({
      next: (profile) => {
        this.apply(profile);
        this.loading.set(false);
        this.ready.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.message(err, 'Profil indisponible.'));
      },
    });
  }

  onName(value: string): void {
    this.markDirty();
    this.nameError.set(null);
    this.displayName.set(value);
  }

  onContact(value: string): void {
    this.markDirty();
    this.contactEmail.set(value);
  }

  onPhone(value: string): void {
    this.markDirty();
    this.phone.set(value);
  }

  onAvatar(code: string): void {
    this.markDirty();
    this.avatarCode.set(code);
  }

  /**
   * Enregistre le nom et les coordonnées, sans toucher aux écoles.
   * Si une saisie arrive pendant la requête, on ne la remplace pas par la réponse.
   */
  save(): void {
    if (!this.ready() || this.saving()) {
      return;
    }
    const nameError = profileDisplayNameProblem(this.displayName().trim());
    this.nameError.set(nameError);
    if (nameError) {
      this.saved.set(false);
      this.pendingNotice.set(null);
      return;
    }
    const sent = this.payload();
    const bannerEpoch = this.account.bannerEpoch();
    this.error.set(null);
    this.saved.set(false);
    this.pendingNotice.set(null);
    this.saving.set(true);
    this.unsaved.setSaving(true);
    this.api.save(sent).subscribe({
      next: (profile) => {
        this.saving.set(false);
        this.unsaved.setSaving(false);
        this.rememberSavedName(profile, bannerEpoch);
        if (!this.samePayload(sent, this.payload())) {
          this.saved.set(false);
          this.pendingNotice.set(PROFILE_PENDING_EDIT);
          return;
        }
        this.apply(profile);
        this.saved.set(true);
        this.unsaved.markClean();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.unsaved.setSaving(false);
        this.saved.set(false);
        this.error.set(this.message(err, 'Enregistrement impossible.'));
      },
    });
  }

  private payload(): UpdateTeacherProfileRequest {
    return {
      displayName: this.displayName().trim(),
      contactEmail: this.contactEmail().trim(),
      phone: this.phone().trim(),
      avatarCode: this.avatarCode().trim(),
    };
  }

  private samePayload(left: UpdateTeacherProfileRequest, right: UpdateTeacherProfileRequest): boolean {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  private markDirty(): void {
    this.saved.set(false);
    this.pendingNotice.set(null);
    this.unsaved.markDirty('Profil');
  }

  private rememberSavedName(profile: TeacherProfileResponse, bannerEpoch: number): void {
    if (typeof profile.displayName === 'string') {
      const code = profile.avatarCode?.trim() ? profile.avatarCode.trim() : null;
      this.account.remember(profile.displayName, code, bannerEpoch);
    }
  }

  private apply(profile: TeacherProfileResponse): void {
    this.email.set(profile.email ?? '');
    this.displayName.set(profile.displayName ?? '');
    this.contactEmail.set(profile.contactEmail ?? '');
    this.phone.set(profile.phone ?? '');
    this.avatarCode.set(profile.avatarCode ?? '');
    this.avatarChoices.set(profile.avatarChoices ?? []);
  }

  private message(err: HttpErrorResponse, fallback: string): string {
    return httpErrorMessage(err, fallback);
  }
}
