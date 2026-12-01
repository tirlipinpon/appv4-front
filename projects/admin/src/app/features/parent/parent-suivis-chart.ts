import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  viewChild,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ChartDataset,
  type Scale,
} from 'chart.js';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
);

export interface SuivisSeries {
  label: string;
  values: (number | null)[];
  role: 'line' | 'bar' | 'arc';
}

/** Données déjà lues par la page. Le graphique ne les recalcule pas. */
export interface SuivisChartModel {
  type: 'line' | 'combo' | 'gauge' | 'bar';
  aria: string;
  labels: string[];
  summary: string[];
  series: SuivisSeries[];
  yMax?: number;
  yStep?: number;
  emphasis?: boolean[];
}

interface Palette {
  violet: string;
  orange: string;
  line: string;
  track: string;
  grid: string;
  tick: string;
  point: string;
  text: string;
  card: string;
  outline: string;
  font: string;
}

/**
 * Dessine un graphique Chart.js pour le suivi parent.
 * Les couleurs viennent de la charte de la page (cartes du template Smart, dark).
 */
@Component({
  selector: 'app-parent-suivis-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'model().type',
    '[style.height.rem]': 'barHeight()',
  },
  template: `
    <div class="plot">
      <canvas #canvas aria-hidden="true"></canvas>
    </div>
    <p class="summary">{{ model().aria }}</p>
    <ul class="summary">
      @for (line of model().summary; track $index) {
        <li>{{ line }}</li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; position: relative; height: 16.5rem; }
    :host(.gauge) { height: 9rem; max-width: 18rem; margin-inline: auto; }
    .plot { position: relative; height: 100%; }
    canvas { display: block; width: 100% !important; height: 100% !important; }
    .summary {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `,
})
export class ParentSuivisChart {
  readonly model = input.required<SuivisChartModel>();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  barHeight(): number | null {
    const model = this.model();
    if (model.type !== 'bar') {
      return null;
    }
    return Math.max(8, model.labels.length * 2.2 + 1.5);
  }

  constructor() {
    effect((onCleanup) => {
      const model = this.model();
      const ref = this.canvas();
      if (ref == null) {
        return;
      }
      const chart = new Chart(ref.nativeElement, configuration(ref.nativeElement, model));
      onCleanup(() => chart.destroy());
    });
  }
}

function configuration(canvas: HTMLCanvasElement, model: SuivisChartModel): ChartConfiguration {
  const palette = readPalette(canvas);
  const font = { family: palette.font, size: 12 };
  const tickFont = { family: palette.font, size: 11 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const horizontal = model.type === 'bar';
  const datasets = model.series.map((series, index) => dataset(series, index, model, palette));

  const options: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    animation: reduce ? false : { duration: 220, easing: 'easeOutQuart' },
    interaction: { mode: model.type === 'gauge' ? 'nearest' : 'index', intersect: false },
    plugins: {
      legend: {
        display: model.type === 'combo',
        position: 'top',
        align: 'end',
        labels: {
          color: palette.tick,
          boxWidth: 10,
          boxHeight: 8,
          padding: 14,
          font,
        },
      },
      tooltip: {
        backgroundColor: palette.card,
        titleColor: palette.text,
        bodyColor: palette.tick,
        borderColor: palette.outline,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        filter: (item) => model.type !== 'gauge' || item.dataIndex === 0,
        callbacks: {
          label: (item) => {
            const raw = item.raw;
            const printed = typeof raw === 'number' ? raw.toLocaleString('fr-FR') : item.formattedValue;
            return `${item.dataset.label} : ${printed}`;
          },
        },
      },
    },
  };

  if (model.type === 'gauge') {
    const arc = options as ChartConfiguration<'doughnut'>['options'];
    if (arc != null) {
      arc.rotation = -90;
      arc.circumference = 180;
      arc.cutout = '72%';
    }
  } else {
    options.layout = { padding: { top: 4, right: 4, bottom: 0, left: 0 } };
    options.scales = scales(model, palette, tickFont, horizontal);
  }

  return {
    type: model.type === 'gauge' ? 'doughnut' : model.type === 'line' ? 'line' : 'bar',
    data: { labels: model.labels, datasets },
    options,
  };
}

function dataset(
  series: SuivisSeries,
  index: number,
  model: SuivisChartModel,
  palette: Palette,
): ChartDataset {
  if (series.role === 'arc') {
    return {
      label: series.label,
      data: series.values,
      backgroundColor: [palette.line, palette.track],
      borderWidth: 0,
      hoverOffset: 0,
    };
  }
  if (series.role === 'line') {
    const points = pointColors(model, palette);
    return {
      type: 'line',
      label: series.label,
      data: series.values,
      yAxisID: model.type === 'combo' ? 'y1' : 'y',
      borderColor: palette.line,
      backgroundColor: palette.line,
      borderWidth: 2,
      tension: 0.35,
      pointBackgroundColor: points.background,
      pointBorderColor: points.border,
      pointBorderWidth: 2,
      pointRadius: points.radius,
      pointHoverRadius: 6,
    };
  }
  return {
    type: 'bar',
    label: series.label,
    data: series.values,
    yAxisID: 'y',
    backgroundColor: index === 0 ? palette.violet : palette.orange,
    borderWidth: 0,
    borderRadius: 2,
    maxBarThickness: 28,
    categoryPercentage: 0.62,
    barPercentage: 0.86,
  };
}

function pointColors(model: SuivisChartModel, palette: Palette): {
  background: string | string[];
  border: string | string[];
  radius: number | number[];
} {
  if (model.emphasis == null) {
    return { background: palette.text, border: palette.line, radius: 4 };
  }
  return {
    background: model.emphasis.map((active) => (active ? palette.text : palette.point)),
    border: model.emphasis.map((active) => (active ? palette.line : palette.tick)),
    radius: model.emphasis.map((active) => (active ? 5 : 3)),
  };
}

function scales(
  model: SuivisChartModel,
  palette: Palette,
  tickFont: { family: string; size: number },
  horizontal: boolean,
): NonNullable<ChartConfiguration['options']>['scales'] {
  const numberTick = (value: string | number) =>
    typeof value === 'number' ? value.toLocaleString('fr-FR') : value;
  const categoryTick = function (this: Scale, value: string | number) {
    return this.getLabelForValue(Number(value));
  };
  const scales: NonNullable<ChartConfiguration['options']>['scales'] = {
    x: {
      grid: { display: horizontal, color: palette.grid, drawTicks: false },
      border: { display: false },
      beginAtZero: horizontal,
      ticks: {
        color: palette.tick,
        font: tickFont,
        maxRotation: 0,
        autoSkip: true,
        padding: 8,
        callback: horizontal ? numberTick : categoryTick,
      },
    },
    y: {
      beginAtZero: true,
      max: horizontal ? undefined : model.yMax,
      grid: { display: !horizontal, color: palette.grid, drawTicks: false },
      border: { display: false },
      ticks: {
        color: palette.tick,
        font: tickFont,
        padding: 8,
        stepSize: horizontal ? undefined : model.yStep,
        callback: horizontal ? categoryTick : numberTick,
      },
    },
  };
  if (model.type === 'combo') {
    scales['y1'] = {
      position: 'right',
      beginAtZero: true,
      grid: { display: false },
      border: { display: false },
      ticks: { color: palette.tick, font: tickFont, padding: 8, callback: numberTick },
    };
  }
  return scales;
}

function readPalette(element: HTMLElement): Palette {
  const style = getComputedStyle(element);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    violet: read('--suivi-violet', '#9f78ff'),
    orange: read('--suivi-orange', '#f6a025'),
    line: read('--suivi-line', '#3fa7dc'),
    track: read('--suivi-track', '#2a3548'),
    grid: read('--suivi-grid', 'rgba(234, 234, 234, 0.14)'),
    tick: read('--suivi-tick', '#c9d6ea'),
    point: read('--suivi-point', '#1a202e'),
    text: read('--suivi-text', '#f3f6fb'),
    card: read('--suivi-card', '#1a202e'),
    outline: read('--suivi-outline', '#3a4a63'),
    font: read('--app-font', 'Roboto, "Helvetica Neue", sans-serif'),
  };
}
