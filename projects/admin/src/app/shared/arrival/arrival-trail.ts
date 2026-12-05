import { Injectable, signal } from '@angular/core';

import { ARRIVAL, arrivalStep, type ArrivalStep } from './arrival-steps';

export interface TrailNode extends ArrivalStep {
  readonly queryParams: Readonly<Record<string, string>>;
}

const STORAGE_KEY = 'appv4.arrival.trail';

/**
 * Chemin réellement ouvert pendant l'arrivée.
 * Connexion repart de zéro. Rouvrir une étape déjà vue raccourcit le chemin.
 */
@Injectable({ providedIn: 'root' })
export class ArrivalTrail {
  readonly steps = signal<readonly TrailNode[]>(this.read());

  enter(step: ArrivalStep, queryParams: Readonly<Record<string, string>> = {}): void {
    const known = arrivalStep(step.path);
    if (!known) {
      return;
    }
    const node: TrailNode = {
      ...known,
      queryParams: known.path === ARRIVAL.reset.path ? { ...queryParams } : {},
    };
    if (known.path === ARRIVAL.login.path) {
      this.commit([node]);
      return;
    }
    const current = this.steps();
    const index = current.findIndex((item) => item.path === known.path);
    const next = index >= 0 ? [...current.slice(0, index), node] : [...current, node];
    this.commit(next);
  }

  private commit(steps: readonly TrailNode[]): void {
    this.steps.set(steps);
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(steps.map((step) => ({ path: step.path, queryParams: step.queryParams }))),
    );
  }

  private read(): TrailNode[] {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.flatMap((item) => this.nodeFromStorage(item));
    } catch {
      return [];
    }
  }

  private nodeFromStorage(item: unknown): TrailNode[] {
    if (typeof item !== 'object' || item === null || !('path' in item)) {
      return [];
    }
    const path = item.path;
    if (typeof path !== 'string') {
      return [];
    }
    const known = arrivalStep(path);
    if (!known) {
      return [];
    }
    const queryParams: Record<string, string> = {};
    const query = 'queryParams' in item ? item.queryParams : null;
    if (typeof query === 'object' && query !== null) {
      for (const [key, value] of Object.entries(query)) {
        if (typeof value === 'string') {
          queryParams[key] = value;
        }
      }
    }
    return [{ ...known, queryParams }];
  }
}
