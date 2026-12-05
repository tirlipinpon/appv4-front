import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';

import type { TeacherSubjectsResponse } from '../../core/api/api-models';
import { SpaceHeader } from '../../core/layout/space-header';
import { SpaceTrailNames } from '../../core/layout/space-trail';
import { ScreenPreferencesService } from '../../core/screen-preferences/screen-preferences.service';
import { resolveSubjectId } from '../../core/screen-preferences/screen-preferences';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';
import { SubjectIconViewComponent } from '../../shared/subject-icons/subject-icon-view.component';
import { QuestionDestination, SubjectQuestionsComponent } from './components/subject-questions.component';
import { TeacherSubjectsService } from './data-access/teacher-subjects.service';
import { TeacherQuestionsService } from './data-access/teacher-questions.service';

interface SubjectRow {
  id: number;
  name: string;
  place: string;
  questionCount: number;
  iconCode?: string | null;
  accentColor?: string | null;
}

interface GradeBlock {
  grade: string;
  subjects: SubjectRow[];
}

interface SchoolBlock {
  schoolId: number;
  schoolName: string;
  grades: GradeBlock[];
}

/**
 * Questions des matières que le professeur suit (SCRUM-174).
 * Une matière déjà dans la classe, suivie par un collègue, n'est pas proposée ici.
 * Une seule matière est ouverte : les autres restent des choix, pas des éditeurs empilés.
 */
@Component({
  selector: 'app-teacher-questions-page',
  imports: [SpaceHeader, SubjectQuestionsComponent, SubjectIconViewComponent],
  providers: [TeacherQuestionsService],
  templateUrl: './teacher-questions.page.html',
  styleUrl: './teacher-questions.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherQuestionsPage implements OnInit {
  private readonly subjectsApi = inject(TeacherSubjectsService);
  private readonly screenPrefs = inject(ScreenPreferencesService);
  private readonly trailNames = inject(SpaceTrailNames);
  private trailGeneration = 0;

  readonly schools = signal<SchoolBlock[]>([]);
  readonly openId = signal<number | null>(null);
  readonly subjectChoices = computed(() =>
    this.schools().flatMap((school) => school.grades.flatMap((grade) => grade.subjects)),
  );
  /** Écoles qui ont au moins une matière, pour le choix groupé. */
  readonly pickerSchools = computed(() =>
    this.schools()
      .map((school) => ({
        ...school,
        grades: school.grades.filter((grade) => grade.subjects.length > 0),
      }))
      .filter((school) => school.grades.length > 0),
  );
  readonly openSubject = computed(() => this.subjectChoices().find((subject) => subject.id === this.openId()) ?? null);
  /** Un tableau d'un seul élément, pour recréer l'écran quand la matière change. */
  readonly openList = computed(() => {
    const subject = this.openSubject();
    return subject ? [subject] : [];
  });
  readonly destinations = computed(() => destinationsOf(this.schools()));
  readonly loading = signal(true);
  readonly ready = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.trailNames.clearSubject(this.trailGeneration));
  }

  open(id: number): void {
    this.openId.set(id);
    this.screenPrefs.setTeacherSubjectId(id);
    this.publishOpenSubject();
  }

  schoolOpen(schoolId: number): boolean {
    return this.screenPrefs.isToggleOpen('teacher', `questions.school-${schoolId}`);
  }

  onSchoolToggle(schoolId: number, event: Event): void {
    const open = (event.target as HTMLDetailsElement).open;
    this.screenPrefs.setToggle('teacher', `questions.school-${schoolId}`, open);
  }

  /** Nombre de sections proposées dans le choix, pour cette école. */
  sectionCountLabel(count: number): string {
    return count === 1 ? '1 section' : `${count} sections`;
  }

  /** Noms des sections, dans l'ordre renvoyé par l'API. */
  sectionNames(grades: readonly { grade: string }[]): string {
    return grades.map((grade) => grade.grade).join(', ');
  }

  /** Teinte API de la matière, seulement si c'est un code #rrggbb. */
  subjectAccent(subject: SubjectRow): string | null {
    const color = subject.accentColor;
    return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : null;
  }

  ngOnInit(): void {
    this.subjectsApi.load().subscribe({
      next: (body) => this.apply(body),
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(httpErrorMessage(err, 'Matières indisponibles.'));
      },
    });
  }

  private apply(body: TeacherSubjectsResponse): void {
    const schools: SchoolBlock[] = [];
    for (const school of body.schools ?? []) {
      if (school.schoolId == null) {
        continue;
      }
      const grades: GradeBlock[] = [];
      for (const grade of school.grades ?? []) {
        if (!grade.grade) {
          continue;
        }
        const subjects: SubjectRow[] = [];
        const place = [school.schoolName ?? '', grade.grade].filter((part) => part).join(' — ');
        for (const subject of grade.subjects ?? []) {
          if (subject.id == null || !subject.name || subject.followedByMe === false) {
            continue;
          }
          subjects.push({
            id: subject.id,
            name: subject.name,
            place,
            questionCount: subject.questionCount ?? 0,
            iconCode: subject.iconCode ?? null,
            accentColor: subject.accentColor ?? null,
          });
        }
        grades.push({ grade: grade.grade, subjects });
      }
      schools.push({
        schoolId: school.schoolId,
        schoolName: school.schoolName ?? '',
        grades,
      });
    }
    this.schools.set(schools);
    const choices = schools.flatMap((school) => school.grades.flatMap((grade) => grade.subjects));
    const ids = choices.map((subject) => subject.id);
    const remembered = resolveSubjectId(this.screenPrefs.teacherSubjectId(), ids);
    const current = this.openId();
    if (remembered != null) {
      this.openId.set(remembered);
    } else if (!choices.some((subject) => subject.id === current)) {
      this.openId.set(choices[0]?.id ?? null);
    }
    const opened = this.openId();
    if (opened != null) {
      this.screenPrefs.setTeacherSubjectId(opened);
    }
    this.publishOpenSubject();
    this.ready.set(true);
    this.loading.set(false);
  }

  /** Le fil reprend la matière ouverte. Il n'invente pas son nom. */
  private publishOpenSubject(): void {
    this.trailGeneration = this.trailNames.publishSubject(this.openSubject()?.name ?? null);
  }
}

function destinationsOf(schools: SchoolBlock[]): QuestionDestination[] {
  const choices: QuestionDestination[] = [];
  for (const school of schools) {
    for (const grade of school.grades) {
      for (const subject of grade.subjects) {
        choices.push({ id: subject.id, label: subject.place ? `${subject.place} — ${subject.name}` : subject.name });
      }
    }
  }
  return choices;
}
