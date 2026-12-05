import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { SpaceRoles, type SpaceRole } from '../auth/space-roles';
import {
  emptyAccountPrefs,
  type AccountScreenPrefs,
  type ScreenSpace,
  type StoredGamification,
} from './screen-preferences.model';
import {
  parseAccountPrefs,
  preferredLandingPath,
  rememberGamification,
  rememberPath,
  rememberShape,
  rememberSubjectId,
  rememberToggle,
  screenPrefsStorageKey,
  serializeAccountPrefs,
  spaceHome,
} from './screen-preferences';

/**
 * Préférences d’écran admin (ADMIN-41).
 *
 * <p><b>Business :</b> au prochain login sur ce navigateur, rouvrir la page et les panneaux.
 * <p><b>Technique :</b> localStorage keyed by JWT `sub` ; fail-soft si quota / mode privé.
 * <p><b>Métier / flow :</b> tracker Router → blob ; login / role-switch lisent
 * {@link landingUrlForSession}.
 */
@Injectable({ providedIn: 'root' })
export class ScreenPreferencesService {
  private readonly auth = inject(AuthService);
  private tracking = false;

  /** Démarre l’écoute NavigationEnd (idempotent). */
  startTracking(router: Router): void {
    if (this.tracking) {
      return;
    }
    this.tracking = true;
    router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)).subscribe((event) => {
      const space = this.activeSpace();
      if (!space) {
        return;
      }
      this.update((prefs) => rememberPath(prefs, space, event.urlAfterRedirects));
    });
  }

  landingUrlForSession(): string {
    const session = this.auth.session();
    const space = session.activeRole === SpaceRoles.parent
      ? 'parent'
      : session.activeRole === SpaceRoles.teacher
        ? 'teacher'
        : null;
    const remembered = space ? this.read()?.[space].lastPath ?? null : null;
    return preferredLandingPath(session, remembered);
  }

  /** Clic sur l’onglet déjà actif : accueil d’espace + mémorise cet accueil. */
  rememberSpaceHome(role: SpaceRole): string {
    const space = roleToSpace(role);
    if (!space) {
      return '/';
    }
    const home = spaceHome(space);
    this.update((prefs) => rememberPath(prefs, space, home));
    return home;
  }

  isToggleOpen(space: ScreenSpace, key: string): boolean {
    return this.read()?.[space].toggles[key] === true;
  }

  setToggle(space: ScreenSpace, key: string, open: boolean): void {
    this.update((prefs) => rememberToggle(prefs, space, key, open));
  }

  teacherSubjectId(): number | null {
    return this.read()?.teacher.subjectId ?? null;
  }

  setTeacherSubjectId(subjectId: number | null): void {
    this.update((prefs) => rememberSubjectId(prefs, subjectId));
  }

  teacherShape(): string | null {
    return this.read()?.teacher.shape ?? null;
  }

  setTeacherShape(shape: string | null): void {
    this.update((prefs) => rememberShape(prefs, shape));
  }

  teacherGamification(): StoredGamification | null {
    return this.read()?.teacher.gamification ?? null;
  }

  setTeacherGamification(gamification: StoredGamification | null): void {
    this.update((prefs) => rememberGamification(prefs, gamification));
  }

  private activeSpace(): ScreenSpace | null {
    return roleToSpace(this.auth.session().activeRole);
  }

  private read(): AccountScreenPrefs | null {
    const sub = this.auth.session().sub;
    if (!sub) {
      return null;
    }
    try {
      return parseAccountPrefs(localStorage.getItem(screenPrefsStorageKey(sub)));
    } catch {
      return emptyAccountPrefs();
    }
  }

  private update(mutate: (prefs: AccountScreenPrefs) => AccountScreenPrefs): void {
    const sub = this.auth.session().sub;
    if (!sub) {
      return;
    }
    try {
      const current = parseAccountPrefs(localStorage.getItem(screenPrefsStorageKey(sub)));
      localStorage.setItem(screenPrefsStorageKey(sub), serializeAccountPrefs(mutate(current)));
    } catch {
      // fail-soft : quota / private mode — pages inchangées
    }
  }
}

function roleToSpace(role: SpaceRole | null): ScreenSpace | null {
  if (role === SpaceRoles.parent) {
    return 'parent';
  }
  if (role === SpaceRoles.teacher) {
    return 'teacher';
  }
  return null;
}
