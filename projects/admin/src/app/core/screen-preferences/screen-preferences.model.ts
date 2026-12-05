/**
 * Préférence d’écran (ADMIN-41) — forme stockée par compte.
 *
 * <p><b>Business :</b> retrouver page et panneaux sur ce navigateur, sans sync serveur.
 * <p><b>Technique :</b> un JSON localStorage par claim JWT `sub`, scindé parent/teacher.
 * <p><b>Métier / flow :</b> écrit à la navigation / toggle ; lu au login / switch d’espace.
 */

export type ScreenSpace = 'parent' | 'teacher';

/** Dernier barème choisi pour une *nouvelle* question (pas une édition API). */
export interface StoredGamification {
  maxAttempts: number;
  difficulty: string;
  difficultyLabel: string;
  customizePoints: boolean;
  gamificationDisabled: boolean;
  points: (number | null)[];
}

export interface SpaceScreenPrefs {
  lastPath: string;
  /** Clés stables du genre `students.school-12` → ouvert/fermé. */
  toggles: Record<string, boolean>;
  /** Teacher Questions : matière ouverte si encore dans l’API. */
  subjectId: number | null;
  /** Teacher Questions : forme pour une nouvelle question. */
  shape: string | null;
  gamification: StoredGamification | null;
}

export interface AccountScreenPrefs {
  parent: SpaceScreenPrefs;
  teacher: SpaceScreenPrefs;
}

export function emptySpacePrefs(home: string): SpaceScreenPrefs {
  return {
    lastPath: home,
    toggles: {},
    subjectId: null,
    shape: null,
    gamification: null,
  };
}

export function emptyAccountPrefs(): AccountScreenPrefs {
  return {
    parent: emptySpacePrefs('/parent'),
    teacher: emptySpacePrefs('/teacher'),
  };
}
