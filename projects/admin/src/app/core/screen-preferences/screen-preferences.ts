import type { AdminTokenSession } from '../auth/admin-token';
import { landingPath } from '../auth/space-landing';
import { SpaceRoles } from '../auth/space-roles';
import {
  emptyAccountPrefs,
  type AccountScreenPrefs,
  type ScreenSpace,
  type SpaceScreenPrefs,
  type StoredGamification,
} from './screen-preferences.model';

const PARENT_ALLOW = new Set([
  '/parent',
  '/parent/enfants',
  '/parent/profil',
  '/parent/matieres',
]);

const TEACHER_ALLOW = new Set([
  '/teacher',
  '/teacher/profil',
  '/teacher/ecoles',
  '/teacher/eleves',
  '/teacher/matieres',
  '/teacher/questions',
]);

export const SCREEN_PREFS_KEY_PREFIX = 'appv4.prefs.';

export function screenPrefsStorageKey(sub: string): string {
  return `${SCREEN_PREFS_KEY_PREFIX}${sub}`;
}

export function isAllowedAdminPath(path: string, space: ScreenSpace): boolean {
  const bare = path.split('?')[0].split('#')[0];
  return space === 'parent' ? PARENT_ALLOW.has(bare) : TEACHER_ALLOW.has(bare);
}

export function spaceHome(space: ScreenSpace): string {
  return space === 'parent' ? '/parent' : '/teacher';
}

/**
 * Landing après jeton : chemins auth spéciaux inchangés ;
 * sinon dernière page allowlistée de l’espace, sinon accueil d’espace.
 */
export function preferredLandingPath(
  session: AdminTokenSession,
  rememberedPath: string | null | undefined,
): string {
  const fallback = landingPath(session);
  if (fallback !== '/parent' && fallback !== '/teacher') {
    return fallback;
  }
  const space: ScreenSpace | null =
    session.activeRole === SpaceRoles.parent
      ? 'parent'
      : session.activeRole === SpaceRoles.teacher
        ? 'teacher'
        : null;
  if (!space || !rememberedPath) {
    return fallback;
  }
  return isAllowedAdminPath(rememberedPath, space) ? stripQuery(rememberedPath) : fallback;
}

export function stripQuery(path: string): string {
  return path.split('?')[0].split('#')[0];
}

export function parseAccountPrefs(raw: string | null | undefined): AccountScreenPrefs {
  const empty = emptyAccountPrefs();
  if (raw == null || raw === '') {
    return empty;
  }
  try {
    const json = JSON.parse(raw) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return empty;
    }
    const obj = json as Record<string, unknown>;
    return {
      parent: parseSpace(obj['parent'], '/parent'),
      teacher: parseSpace(obj['teacher'], '/teacher'),
    };
  } catch {
    return empty;
  }
}

export function serializeAccountPrefs(prefs: AccountScreenPrefs): string {
  return JSON.stringify(prefs);
}

export function rememberPath(
  prefs: AccountScreenPrefs,
  space: ScreenSpace,
  path: string,
): AccountScreenPrefs {
  const bare = stripQuery(path);
  if (!isAllowedAdminPath(bare, space)) {
    return prefs;
  }
  return withSpace(prefs, space, { ...prefs[space], lastPath: bare });
}

export function rememberToggle(
  prefs: AccountScreenPrefs,
  space: ScreenSpace,
  key: string,
  open: boolean,
): AccountScreenPrefs {
  return withSpace(prefs, space, {
    ...prefs[space],
    toggles: { ...prefs[space].toggles, [key]: open },
  });
}

export function rememberSubjectId(
  prefs: AccountScreenPrefs,
  subjectId: number | null,
): AccountScreenPrefs {
  return withSpace(prefs, 'teacher', { ...prefs.teacher, subjectId });
}

export function rememberShape(prefs: AccountScreenPrefs, shape: string | null): AccountScreenPrefs {
  return withSpace(prefs, 'teacher', { ...prefs.teacher, shape });
}

export function rememberGamification(
  prefs: AccountScreenPrefs,
  gamification: StoredGamification | null,
): AccountScreenPrefs {
  return withSpace(prefs, 'teacher', { ...prefs.teacher, gamification });
}

/** Matière encore présente dans la liste API, sinon null (comportement actuel). */
export function resolveSubjectId(
  stored: number | null | undefined,
  availableIds: readonly number[],
): number | null {
  if (stored == null) {
    return null;
  }
  return availableIds.includes(stored) ? stored : null;
}

/** Forme encore dans le catalogue, sinon null. */
export function resolveShape(
  stored: string | null | undefined,
  availableCodes: readonly string[],
): string | null {
  if (stored == null || stored === '') {
    return null;
  }
  return availableCodes.includes(stored) ? stored : null;
}

function withSpace(
  prefs: AccountScreenPrefs,
  space: ScreenSpace,
  next: SpaceScreenPrefs,
): AccountScreenPrefs {
  return space === 'parent'
    ? { ...prefs, parent: next }
    : { ...prefs, teacher: next };
}

function parseSpace(raw: unknown, home: string): SpaceScreenPrefs {
  const base = emptyAccountPrefs()[home === '/parent' ? 'parent' : 'teacher'];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const lastPath = typeof obj['lastPath'] === 'string' ? obj['lastPath'] : home;
  const toggles = parseToggles(obj['toggles']);
  const subjectId = typeof obj['subjectId'] === 'number' && Number.isInteger(obj['subjectId'])
    ? obj['subjectId']
    : null;
  const shape = typeof obj['shape'] === 'string' ? obj['shape'] : null;
  const gamification = parseGamification(obj['gamification']);
  return { lastPath, toggles, subjectId, shape, gamification };
}

function parseToggles(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'boolean') {
      out[key] = value;
    }
  }
  return out;
}

function parseGamification(raw: unknown): StoredGamification | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const maxAttempts = obj['maxAttempts'];
  const points = obj['points'];
  if (
    typeof maxAttempts !== 'number' ||
    !Number.isInteger(maxAttempts) ||
    maxAttempts < 1 ||
    typeof obj['difficulty'] !== 'string' ||
    typeof obj['difficultyLabel'] !== 'string' ||
    typeof obj['customizePoints'] !== 'boolean' ||
    typeof obj['gamificationDisabled'] !== 'boolean' ||
    !Array.isArray(points)
  ) {
    return null;
  }
  const normalized = points.map((point) => (point === null || typeof point === 'number' ? point : null));
  return {
    maxAttempts,
    difficulty: obj['difficulty'],
    difficultyLabel: obj['difficultyLabel'],
    customizePoints: obj['customizePoints'],
    gamificationDisabled: obj['gamificationDisabled'],
    points: normalized,
  };
}
