/**
 * Évolution du temps par espace, sur une seule échelle.
 * Les jours sans activité valent 0. Les secondes viennent des journées déjà lues.
 * Un barre empilé Chart.js : la hauteur d'un jour se compare aux autres, la couleur dit l'espace.
 */
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, signal, viewChild } from '@angular/core';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';

import type { JourneeMonthResponse } from '../../core/api/api-models';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const SPACES = [
  { code: 'accueil', label: 'Accueil', color: '#2f6fed' },
  { code: 'matieres', label: 'Matières', color: '#0f8a8a' },
  { code: 'board', label: 'Board', color: '#2f9e44' },
  { code: 'question', label: 'Questions', color: '#7b4fd4' },
  { code: 'recompenses', label: 'Récompenses', color: '#d4a017' },
  { code: 'classement', label: 'Classement', color: '#d4537e' },
  { code: 'profil', label: 'Profil', color: '#5c6b7a' },
] as const;

interface DayPoint {
  day: number;
  iso: string;
  seconds: Record<string, number>;
}

interface LegendItem {
  code: string;
  label: string;
  color: string;
  delta: string;
  sign: string;
  shown: boolean;
}

@Component({
  selector: 'app-parent-temps-evolution',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="evolution" data-testid="parent-temps-evolution">
      <h2>Évolution</h2>
      <div class="controls">
        <label>
          Raccourci
          <select data-testid="parent-temps-period" [value]="period()" (change)="setPeriod($event)">
            <option value="7">7 jours</option>
            <option value="30">Ce mois</option>
          </select>
        </label>
        <label>
          Du
          <input data-testid="parent-temps-from" type="date" [value]="from()" (change)="setFrom($event)" />
        </label>
        <label>
          Au
          <input data-testid="parent-temps-to" type="date" [value]="to()" (change)="setTo($event)" />
        </label>
      </div>
      <div class="plot">
        <canvas #canvas aria-hidden="true"></canvas>
      </div>
      <ul class="legend">
        @for (item of legend(); track item.code) {
          <li>
            <button type="button" [attr.aria-pressed]="item.shown" (click)="toggle(item.code)">
              <span class="swatch" [style.background]="item.color"></span>
              {{ item.label }}
              <span [attr.data-sign]="item.sign">{{ item.delta }}</span>
            </button>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .evolution { margin-top: 2.5rem; }
    h2 { margin: 0 0 0.75rem; font-size: 1.35rem; font-weight: 650; letter-spacing: -0.03em; }
    .controls { display: flex; flex-wrap: wrap; gap: 0.8rem; margin-bottom: 0.75rem; color: var(--app-text-muted); }
    select, input { margin-left: 0.4rem; border: 1px solid var(--app-outline); border-radius: 999px; padding: 0.25rem 0.7rem; font: inherit; color: var(--app-text); background: var(--app-surface-card); caret-color: var(--app-primary); }
    select:focus-visible, input:focus-visible, .legend button:focus-visible { outline: 2px solid var(--app-primary); outline-offset: 2px; }
    .plot { position: relative; height: 22rem; border: 1px solid var(--app-outline); border-radius: 12px; background: var(--app-surface-card); box-shadow: 0 10px 24px rgb(6 10 18 / 28%); padding: 0.85rem 0.6rem 0.4rem; }
    canvas { display: block; width: 100% !important; height: 100% !important; }
    .legend { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.75rem 0 0; padding: 0; list-style: none; }
    .legend button { display: inline-flex; align-items: center; gap: 0.4rem; border: 1px solid var(--app-outline); border-radius: 999px; background: var(--app-surface-card); color: var(--app-text); padding: 0.3rem 0.7rem; font: inherit; cursor: pointer; }
    .legend button[aria-pressed='false'] { opacity: 0.4; }
    .swatch { width: 0.7rem; height: 0.7rem; border-radius: 999px; }
    [data-sign='plus'] { color: var(--app-success); }
    [data-sign='moins'] { color: var(--app-error); }
  `,
})
export class ParentTempsEvolution {
  readonly month = input<JourneeMonthResponse | null>(null);
  readonly period = signal(30);
  readonly from = signal('');
  readonly to = signal('');
  private readonly hidden = signal<ReadonlySet<string>>(new Set());
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  private readonly days = computed(() => daysOf(this.month()));
  private readonly endDay = computed(
    () => (this.month()?.journees ?? []).find((journee) => journee.today === true)?.day ?? null,
  );
  private readonly window = computed(() => {
    const from = this.from();
    const to = this.to();
    if (from !== '' && to !== '') {
      const start = from <= to ? from : to;
      const end = from <= to ? to : from;
      return this.days().filter((day) => day.iso >= start && day.iso <= end);
    }
    return sliceTo(this.days(), this.endDay(), this.period());
  });

  readonly legend = computed(() => legendOf(this.window(), this.hidden()));

  constructor() {
    effect((onCleanup) => {
      const days = this.window();
      const hidden = this.hidden();
      const ref = this.canvas();
      if (ref == null) {
        return;
      }
      const chart = new Chart(ref.nativeElement, configuration(ref.nativeElement, days, hidden));
      onCleanup(() => chart.destroy());
    });
  }

  setPeriod(event: Event): void {
    this.from.set('');
    this.to.set('');
    this.period.set(Number((event.target as HTMLSelectElement).value));
  }

  setFrom(event: Event): void {
    this.from.set((event.target as HTMLInputElement).value);
  }

  setTo(event: Event): void {
    this.to.set((event.target as HTMLInputElement).value);
  }

  toggle(code: string): void {
    const next = new Set(this.hidden());
    if (next.has(code)) {
      next.delete(code);
    } else {
      next.add(code);
    }
    this.hidden.set(next);
  }
}

function configuration(
  canvas: HTMLCanvasElement,
  days: DayPoint[],
  hidden: ReadonlySet<string>,
): ChartConfiguration<'bar'> {
  const style = getComputedStyle(canvas);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  const tick = read('--app-text-muted', '#c9d6ea');
  const text = read('--app-text', '#f3f6fb');
  const card = read('--app-surface-card', '#1c283c');
  const outline = read('--app-outline', '#3a4a63');
  const font = read('--app-font', 'Roboto, "Helvetica Neue", sans-serif');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    type: 'bar',
    data: {
      labels: days.map((day) => `${day.iso.slice(8, 10)}/${day.iso.slice(5, 7)}`),
      datasets: SPACES.map((space) => ({
        label: space.label,
        data: days.map((day) => day.seconds[space.code] ?? 0),
        backgroundColor: space.color,
        stack: 'temps',
        hidden: hidden.has(space.code),
        borderWidth: 0,
        borderRadius: 2,
        maxBarThickness: 28,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: reduce ? false : { duration: 220, easing: 'easeOutQuart' },
      interaction: { mode: 'index', intersect: false },
      datasets: { bar: { categoryPercentage: 0.72, barPercentage: 0.9 } },
      plugins: {
        tooltip: {
          backgroundColor: card,
          titleColor: text,
          bodyColor: tick,
          borderColor: outline,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          filter: (item) => Number(item.raw) > 0,
          callbacks: {
            label: (item) => `${item.dataset.label} : ${axisLabel(Number(item.raw))}`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: { color: tick, font: { family: font, size: 12 }, maxRotation: 0, autoSkip: true, padding: 8 },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: outline, drawTicks: false },
          border: { display: false },
          ticks: {
            color: tick,
            font: { family: font, size: 12 },
            padding: 8,
            callback: (value) => axisLabel(Number(value)),
          },
        },
      },
    },
  };
}

function legendOf(days: DayPoint[], hidden: ReadonlySet<string>): LegendItem[] {
  return SPACES.map((space) => {
    const mid = Math.floor(days.length / 2);
    const before = days.slice(0, mid).reduce((sum, day) => sum + (day.seconds[space.code] ?? 0), 0);
    const after = days.slice(mid).reduce((sum, day) => sum + (day.seconds[space.code] ?? 0), 0);
    const gap = after - before;
    return {
      code: space.code,
      label: space.label,
      color: space.color,
      delta: `${gap >= 0 ? '+' : '−'}${minuteLabel(Math.abs(gap))}`,
      sign: gap > 0 ? 'plus' : gap < 0 ? 'moins' : 'nul',
      shown: !hidden.has(space.code),
    };
  });
}

function daysOf(month: JourneeMonthResponse | null): DayPoint[] {
  if (month?.year == null || month.month == null) {
    return [];
  }
  const count = new Date(month.year, month.month, 0).getDate();
  const byDay = new Map<number, Record<string, number>>();
  for (const journee of month.journees ?? []) {
    if (journee.day == null) {
      continue;
    }
    const seconds: Record<string, number> = {};
    for (const line of journee.lines ?? []) {
      const code = line.space === 'questions' ? 'question' : line.space;
      if (code == null || code === '') {
        continue;
      }
      seconds[code] = (seconds[code] ?? 0) + (line.durationSeconds ?? 0);
    }
    byDay.set(journee.day, seconds);
  }
  const days: DayPoint[] = [];
  for (let day = 1; day <= count; day += 1) {
    const iso = `${month.year}-${String(month.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    days.push({ day, iso, seconds: byDay.get(day) ?? {} });
  }
  return days;
}

function sliceTo(days: DayPoint[], endDay: number | null, length: number): DayPoint[] {
  if (days.length === 0) {
    return [];
  }
  const end = endDay ?? days[days.length - 1].day;
  const start = Math.max(1, end - length + 1);
  return days.filter((day) => day.day >= start && day.day <= end);
}

function minuteLabel(seconds: number): string {
  return `${Math.round(seconds / 60)} min`;
}

function axisLabel(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)} s`;
  }
  return `${Math.round(seconds / 60)} min`;
}
