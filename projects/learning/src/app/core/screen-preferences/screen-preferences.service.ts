import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { ChildAuthService } from '../auth/child-auth.service';
import {
  emptyLearnPrefs,
  learnPrefsStorageKey,
  parseLearnPrefs,
  preferredLearnLanding,
  readJwtSub,
  rememberLearnPath,
  rememberLearnToggle,
  serializeLearnPrefs,
} from './screen-preferences';

/**
 * Préférences d’écran learning (LEARN-80).
 *
 * <p><b>Business :</b> après login, rouvrir la dernière page enfant (y compris play).
 * <p><b>Technique :</b> localStorage fail-soft ; clé distincte du thème et de l’admin.
 * <p><b>Métier / flow :</b> Router NavigationEnd → blob ; login lit {@link landingUrl}.
 */
@Injectable({ providedIn: 'root' })
export class ScreenPreferencesService {
  private readonly auth = inject(ChildAuthService);
  private tracking = false;

  startTracking(router: Router): void {
    if (this.tracking) {
      return;
    }
    this.tracking = true;
    router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)).subscribe((event) => {
      this.update((prefs) => rememberLearnPath(prefs, event.urlAfterRedirects));
    });
  }

  landingUrl(): string {
    return preferredLearnLanding(this.read()?.lastPath ?? null);
  }

  isToggleOpen(key: string): boolean {
    return this.read()?.toggles[key] === true;
  }

  setToggle(key: string, open: boolean): void {
    this.update((prefs) => rememberLearnToggle(prefs, key, open));
  }

  private read() {
    const sub = readJwtSub(this.auth.getToken());
    if (!sub) {
      return null;
    }
    try {
      return parseLearnPrefs(localStorage.getItem(learnPrefsStorageKey(sub)));
    } catch {
      return emptyLearnPrefs();
    }
  }

  private update(mutate: (prefs: ReturnType<typeof emptyLearnPrefs>) => ReturnType<typeof emptyLearnPrefs>): void {
    const sub = readJwtSub(this.auth.getToken());
    if (!sub) {
      return;
    }
    try {
      const current = parseLearnPrefs(localStorage.getItem(learnPrefsStorageKey(sub)));
      localStorage.setItem(learnPrefsStorageKey(sub), serializeLearnPrefs(mutate(current)));
    } catch {
      // fail-soft
    }
  }
}
