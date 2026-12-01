import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../core/auth/child-auth.service';
import { knownSubjectIcon, subjectCardTint, subjectIconSrc } from '../../shared/subject-icons/subject-icons';
import { ChildSubjectsService } from './data-access/child-subjects.service';

/**
 * Grille des matières de l'enfant (LEARN-29).
 * Affiche uniquement ce que GET /api/ext/subjects renvoie.
 */
@Component({
  selector: 'app-learn-page',
  imports: [RouterLink],
  templateUrl: './learn.page.html',
  styleUrl: './learn.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LearnPage implements OnInit {
  private readonly api = inject(ChildSubjectsService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly subjects = this.api.subjects;
  protected readonly query = signal('');
  protected readonly typed = computed(() => foldLetters(this.query().trim()));
  protected readonly rows = computed(() => {
    const text = this.typed();
    if (!text) {
      return [];
    }
    return this.subjects().filter((subject) => foldLetters(subject.name ?? '').startsWith(text));
  });
  protected readonly totalLabel = computed(() => {
    const count = this.typed() ? this.rows().length : this.subjects().length;
    return `${count} sur ${this.subjects().length}`;
  });

  ngOnInit(): void {
    this.api.load().subscribe({
      next: () => {
        this.loading.set(false);
        this.error.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Impossible de charger les matières.'));
      },
    });
  }

  protected cardTint(subject: { iconCode?: string | null; accentColor?: string | null }): string {
    const accent = subject.accentColor;
    if (accent && /^#[0-9a-fA-F]{6}$/.test(accent)) {
      return accent;
    }
    return subjectCardTint(subject.iconCode);
  }

  protected iconSrc(iconCode: string | null | undefined): string | null {
    return subjectIconSrc(iconCode);
  }

  protected iconEmoji(iconCode: string | null | undefined): string | null {
    return knownSubjectIcon(iconCode)?.emoji ?? null;
  }

  protected questionLabel(count: number | undefined): string {
    const n = count ?? 0;
    return n === 1 ? '1 question' : `${n} questions`;
  }

  protected clear(): void {
    this.query.set('');
  }

  protected onInput(event: Event): void {
    const target = event.target;
    this.query.set(target instanceof HTMLInputElement ? target.value : '');
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter') {
      return;
    }
    const name = this.rows()[0]?.name;
    if (!name) {
      return;
    }
    event.preventDefault();
    this.query.set(name);
  }

  protected head(name: string | null | undefined): string {
    const value = name ?? '';
    return value.slice(0, headCount(value, this.query()));
  }

  protected tail(name: string | null | undefined): string {
    const value = name ?? '';
    return value.slice(headCount(value, this.query()));
  }
}

function foldLetters(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

function headCount(name: string, typed: string): number {
  const target = foldLetters(typed.trim()).length;
  if (target === 0) {
    return 0;
  }
  let seen = 0;
  let count = 0;
  for (const char of name) {
    if (seen >= target) {
      break;
    }
    seen += foldLetters(char).length;
    count += 1;
  }
  return count;
}
