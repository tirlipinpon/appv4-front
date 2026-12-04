import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import type {
  AnalyseSubjectResponse,
  ChildAnalyseResponse,
  ParentChildResponse,
  ParentProgressResponse,
  ProgressDayResponse,
} from '../../core/api/api-models';
import { SpaceHeader } from '../../core/layout/space-header';
import { httpErrorMessage } from '../../shared/http-error-message/http-error-message';
import { ParentChildrenService } from './data-access/parent-children.service';
import { ParentInsightsService } from './data-access/parent-insights.service';
import { ParentProgressService } from './data-access/parent-progress.service';
import { ParentSuivisChart, type SuivisChartModel } from './parent-suivis-chart';

type MissionDay = NonNullable<ParentProgressResponse['dailyMissionDays']>[number];

interface WeekGroup<T> {
  key: string;
  label: string;
  days: T[];
}

type Forme = NonNullable<ParentProgressResponse['repeatedErrorPatterns']>[number];
type RecentSuccess = NonNullable<ParentProgressResponse['recentSuccess']>;

/**
 * Page Suivi du parent (ADMIN-83, Analyse ADMIN-51).
 * Les graphiques, la semaine, la mission, les blocs et l'Analyse viennent des lectures.
 * La page ne calcule pas l'XP ni les phrases IA.
 */
@Component({
  selector: 'app-parent-suivis-page',
  imports: [SpaceHeader, ParentSuivisChart],
  templateUrl: './parent-suivis.page.html',
  styleUrl: './parent-suivis.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParentSuivisPage implements OnInit {
  private readonly childrenApi = inject(ParentChildrenService);
  private readonly progressApi = inject(ParentProgressService);
  private readonly insightsApi = inject(ParentInsightsService);

  readonly children = signal<ParentChildResponse[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly progress = signal<ParentProgressResponse | null>(null);
  readonly insights = signal<ChildAnalyseResponse | null>(null);
  /** Matière sélectionnée dans le rail Analyse (subjectLabel). */
  readonly selectedSubject = signal<string | null>(null);
  readonly weekIndex = signal(0);
  readonly missionWeekIndex = signal(0);
  readonly missionPicked = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly loading = signal(true);
  private request = 0;
  private insightsRequest = 0;

  readonly selected = computed(
    () => this.children().find((child) => child.id === this.selectedId()) ?? null,
  );
  readonly weeks = computed(() => weeksOf(this.progress()?.days ?? []));
  readonly missionWeeks = computed(() => weeksOf(this.progress()?.dailyMissionDays ?? []));
  readonly missionWeek = computed(() => this.missionWeeks()[this.missionWeekIndex()] ?? null);
  readonly missionDay = computed(() => {
    const week = this.missionWeek();
    if (week == null) {
      return null;
    }
    return week.days.find((day) => day.date === this.missionPicked()) ?? week.days[week.days.length - 1] ?? null;
  });
  readonly week = computed(() => this.weeks()[this.weekIndex()] ?? null);
  readonly chart = computed(() => evolutionChart(this.progress()?.days ?? [], this.week()?.key ?? null));
  readonly weekChart = computed(() => {
    const week = this.weeks()[this.weekIndex()];
    return week == null || week.days.length === 0 ? null : weekCombo(week.days);
  });
  readonly successChart = computed(() => gaugeChart(this.progress()?.recentSuccess));
  readonly formeChart = computed(() => formeBars(this.progress()?.repeatedErrorPatterns ?? []));
  readonly analyseSubject = computed((): AnalyseSubjectResponse | null => {
    const subjects = this.insights()?.analyse?.subjects ?? [];
    if (subjects.length === 0) {
      return null;
    }
    const label = this.selectedSubject();
    return subjects.find((subject) => subject.subjectLabel === label) ?? subjects[0] ?? null;
  });

  ngOnInit(): void {
    this.childrenApi.load().subscribe({
      next: (body) => {
        const children = body.children ?? [];
        this.children.set(children);
        const first = children[0];
        if (first?.id != null) {
          this.select(first.id);
          return;
        }
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(httpErrorMessage(err, 'Suivi indisponible.'));
      },
    });
  }

  pick(child: ParentChildResponse): void {
    if (child.id == null) {
      return;
    }
    this.select(child.id);
  }

  select(childId: number): void {
    this.selectedId.set(childId);
    this.load(childId);
  }

  step(delta: number): void {
    const last = this.weeks().length - 1;
    this.weekIndex.set(Math.min(last, Math.max(0, this.weekIndex() + delta)));
  }

  shiftMission(delta: number): void {
    const last = this.missionWeeks().length - 1;
    const next = Math.min(last, Math.max(0, this.missionWeekIndex() + delta));
    this.missionWeekIndex.set(next);
    const days = this.missionWeeks()[next]?.days ?? [];
    const withMission = [...days].reverse().find((day) => day.status != null);
    this.missionPicked.set((withMission ?? days[days.length - 1])?.date ?? null);
  }

  pickMission(day: MissionDay): void {
    this.missionPicked.set(day.date ?? null);
  }

  private openMission(days: MissionDay[]): void {
    const opened = openMissionWeek(days, parisToday());
    this.missionWeekIndex.set(opened.index);
    this.missionPicked.set(opened.picked);
  }

  missionCount(day: MissionDay): string {
    if (day.progress == null || day.target == null) {
      return '—';
    }
    return `${day.progress}/${day.target}`;
  }

  missionNamed(day: MissionDay): boolean {
    return day.statusLabel != null;
  }

  missionTime(value: string | null | undefined): string {
    if (value == null) {
      return '';
    }
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Paris',
    }).format(new Date(value));
  }

  missionDate(value: string | null | undefined): string {
    if (value == null) {
      return '';
    }
    return shortDate(value);
  }

  count(value: number | null | undefined): string {
    return value == null ? '—' : String(value);
  }

  failed(day: ProgressDayResponse): boolean {
    return day.failed != null && day.failed > 0;
  }

  hasNumber(value: number | null | undefined): boolean {
    return value != null;
  }

  hasNotes(shown: ParentProgressResponse): boolean {
    return (
      shown.trend != null ||
      shown.bestTimeSlotLabel != null ||
      shown.averageSessionMinutes != null ||
      (shown.repeatedErrorPatterns?.length ?? 0) > 0
    );
  }

  gained(value: number | null | undefined): string {
    const amount = value ?? 0;
    return amount > 0 ? `+${amount}` : String(amount);
  }

  decimal(value: number | null | undefined): string {
    if (value == null) {
      return '';
    }
    return value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  pickWindow(code: string | undefined | null): void {
    const childId = this.selectedId();
    if (childId == null || code == null || code === '') {
      return;
    }
    this.loadInsights(childId, code);
  }

  hasAnalyse(shown: ChildAnalyseResponse | null): boolean {
    return (shown?.analyse?.subjects?.length ?? 0) > 0;
  }

  selectSubject(label: string | undefined | null): void {
    if (label == null || label === '') {
      return;
    }
    this.selectedSubject.set(label);
  }

  private load(childId: number): void {
    this.error.set(null);
    this.progress.set(null);
    this.insights.set(null);
    this.selectedSubject.set(null);
    this.loading.set(true);
    const request = ++this.request;
    this.progressApi.read(childId).subscribe({
      next: (body) => {
        if (request !== this.request) {
          return;
        }
        this.progress.set(body);
        this.weekIndex.set(Math.max(0, weeksOf(body.days ?? []).length - 1));
        this.openMission(body.dailyMissionDays ?? []);
        this.loading.set(false);
        this.loadInsights(childId, null);
      },
      error: (err: HttpErrorResponse) => {
        if (request !== this.request) {
          return;
        }
        this.progress.set(null);
        this.insights.set(null);
        this.selectedSubject.set(null);
        this.loading.set(false);
        this.error.set(httpErrorMessage(err, 'Suivi indisponible.'));
      },
    });
  }

  private loadInsights(childId: number, window: string | null): void {
    const request = ++this.insightsRequest;
    this.insightsApi.read(childId, window).subscribe({
      next: (body) => {
        if (request !== this.insightsRequest) {
          return;
        }
        this.insights.set(body);
        const first = body.analyse?.subjects?.[0]?.subjectLabel;
        this.selectedSubject.set(first ?? null);
      },
      error: () => {
        if (request !== this.insightsRequest) {
          return;
        }
        this.insights.set(null);
        this.selectedSubject.set(null);
      },
    });
  }
}

function weeksOf<T extends { date?: string }>(days: T[]): WeekGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const day of days) {
    if (day.date == null) {
      continue;
    }
    const key = mondayOf(day.date);
    const list = groups.get(key) ?? [];
    list.push(day);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, group]) => ({
    key,
    label: weekLabel(key),
    days: group,
  }));
}

function openMissionWeek(days: MissionDay[], today: string): { index: number; picked: string | null } {
  const weeks = weeksOf(days);
  const found = weeks.findIndex((week) => week.days.some((day) => day.date === today));
  const index = found >= 0 ? found : Math.max(0, weeks.length - 1);
  const week = weeks[index];
  const todayDay = week?.days.find((day) => day.date === today);
  return { index, picked: todayDay?.date ?? week?.days[week.days.length - 1]?.date ?? null };
}

function parisToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
}

function mondayOf(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  const weekday = date.getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function weekLabel(monday: string): string {
  const sunday = shift(monday, 6);
  return `${shortDate(monday)} – ${shortDate(sunday)}`;
}

function shift(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

function dayLabel(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(date);
  const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', timeZone: 'UTC' }).format(date);
  const clean = weekday.replace('.', '');
  return `${clean.charAt(0).toUpperCase()}${clean.slice(1)} ${day}`;
}

function evolutionChart(days: ProgressDayResponse[], weekKey: string | null): SuivisChartModel | null {
  const dated = days.filter((day): day is ProgressDayResponse & { date: string } => day.date != null);
  if (dated.length === 0) {
    return null;
  }
  const values = dated.map((day) => day.xpTotal ?? 0);
  const { max, step } = scaleOf(values);
  const labels = dated.map((day) => dayLabel(day.date));
  return {
    type: 'line',
    aria: "Évolution de l'XP",
    labels,
    summary: [...tickLabels(max, step), ...labels],
    yMax: max,
    yStep: step,
    emphasis: dated.map((day) => weekKey != null && mondayOf(day.date) === weekKey),
    series: [{ label: 'XP total', role: 'line', values }],
  };
}

function weekCombo(days: ProgressDayResponse[]): SuivisChartModel {
  const labels = days.map((day) => (day.date == null ? '' : dayLabel(day.date)));
  return {
    type: 'combo',
    aria: 'Réussis, ratés et XP du jour',
    labels,
    summary: labels,
    series: [
      { label: 'Réussis', role: 'bar', values: days.map((day) => day.passed ?? null) },
      { label: 'Ratés', role: 'bar', values: days.map((day) => day.failed ?? null) },
      { label: 'XP du jour', role: 'line', values: days.map((day) => day.xpGained ?? 0) },
    ],
  };
}

function gaugeChart(success: RecentSuccess | null | undefined): SuivisChartModel | null {
  if (success?.successRate == null) {
    return null;
  }
  const rate = success.successRate;
  const arc = Math.max(0, Math.min(100, rate));
  return {
    type: 'gauge',
    aria: 'Réussite',
    labels: ['Réussite', ''],
    summary: [rate.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })],
    series: [{ label: 'Réussite', role: 'arc', values: [arc, Math.max(0, 100 - arc)] }],
  };
}

function formeBars(formes: Forme[]): SuivisChartModel | null {
  const rows = formes.filter((forme) => forme.label != null && forme.count != null);
  if (rows.length === 0) {
    return null;
  }
  return {
    type: 'bar',
    aria: 'Ratés',
    labels: rows.map((forme) => forme.label ?? ''),
    summary: rows.map((forme) => `${forme.label} ${forme.count}`),
    series: [{ label: 'Raté', role: 'bar', values: rows.map((forme) => forme.count ?? 0) }],
  };
}

function scaleOf(values: number[]): { max: number; step: number } {
  const peak = Math.max(...values, 1);
  const rough = Math.max(peak / 5, 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  const step = Math.max(1, nice * magnitude);
  return { max: Math.ceil(peak / step) * step, step };
}

function tickLabels(max: number, step: number): string[] {
  const labels: string[] = [];
  for (let value = 0; value <= max; value += step) {
    labels.push(String(value));
  }
  return labels;
}
