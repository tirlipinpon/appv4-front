import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { type ArrivalStep } from './arrival-steps';
import { ArrivalTrail } from './arrival-trail';

@Component({
  selector: 'app-arrival-frame',
  imports: [RouterLink],
  templateUrl: './arrival-frame.html',
  styleUrl: './arrival-frame.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArrivalFrame implements OnInit {
  private readonly trail = inject(ArrivalTrail);
  private readonly route = inject(ActivatedRoute);

  readonly step = input<ArrivalStep | null>(null);
  readonly steps = this.trail.steps;
  readonly currentTitle = computed(() => {
    const nodes = this.steps();
    return nodes[nodes.length - 1]?.title ?? '';
  });

  ngOnInit(): void {
    const step = this.step();
    if (!step) {
      return;
    }
    const queryParams: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.route.snapshot.queryParams)) {
      if (typeof value === 'string') {
        queryParams[key] = value;
      }
    }
    this.trail.enter(step, queryParams);
  }
}
