/**
 * Préférences d’écran enfant (LEARN-80).
 *
 * <p><b>Business :</b> retrouver la page (y compris une question en jeu) sur ce navigateur.
 * <p><b>Technique :</b> localStorage `appv4.learn.prefs.` + JWT `sub` ; thème inchangé (`learning.theme`).
 * <p><b>Métier / flow :</b> navigation → blob ; login → allowlist ; play sans réponses restaurées.
 */

export const LEARN_PREFS_KEY_PREFIX = 'appv4.learn.prefs.';

export interface LearnScreenPrefs {
  lastPath: string;
  toggles: Record<string, boolean>;
}

const LEARN_ALLOW: RegExp[] = [
  /^\/home$/,
  /^\/learn$/,
  /^\/learn\/[^/]+$/,
  /^\/learn\/[^/]+\/questions$/,
  /^\/learn\/[^/]+\/play\/[^/]+$/,
  /^\/rewards$/,
  /^\/ranking$/,
  /^\/profile$/,
];

export function learnPrefsStorageKey(sub: string): string {
  return `${LEARN_PREFS_KEY_PREFIX}${sub}`;
}

export function emptyLearnPrefs(): LearnScreenPrefs {
  return { lastPath: '/home', toggles: {} };
}

export function stripQuery(path: string): string {
  return path.split('?')[0].split('#')[0];
}

export function isAllowedLearnPath(path: string): boolean {
  const bare = stripQuery(path);
  if (!bare.startsWith('/') || bare.startsWith('//')) {
    return false;
  }
  return LEARN_ALLOW.some((re) => re.test(bare));
}

export function preferredLearnLanding(rememberedPath: string | null | undefined): string {
  if (!rememberedPath || !isAllowedLearnPath(rememberedPath)) {
    return '/home';
  }
  return stripQuery(rememberedPath);
}

export function parseLearnPrefs(raw: string | null | undefined): LearnScreenPrefs {
  const empty = emptyLearnPrefs();
  if (raw == null || raw === '') {
    return empty;
  }
  try {
    const json = JSON.parse(raw) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return empty;
    }
    const obj = json as Record<string, unknown>;
    const lastPath = typeof obj['lastPath'] === 'string' ? obj['lastPath'] : '/home';
    const toggles = parseToggles(obj['toggles']);
    return { lastPath, toggles };
  } catch {
    return empty;
  }
}

export function serializeLearnPrefs(prefs: LearnScreenPrefs): string {
  return JSON.stringify(prefs);
}

export function rememberLearnPath(prefs: LearnScreenPrefs, path: string): LearnScreenPrefs {
  const bare = stripQuery(path);
  if (!isAllowedLearnPath(bare)) {
    return prefs;
  }
  return { ...prefs, lastPath: bare };
}

export function rememberLearnToggle(
  prefs: LearnScreenPrefs,
  key: string,
  open: boolean,
): LearnScreenPrefs {
  return { ...prefs, toggles: { ...prefs.toggles, [key]: open } };
}

/** Lit le claim `sub` du JWT enfant sans vérifier la signature. */
export function readJwtSub(token: string | null): string | null {
  if (!token) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    return null;
  }
  try {
    const json = JSON.parse(decodeBase64Url(parts[1])) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return null;
    }
    const sub = (json as Record<string, unknown>)['sub'];
    return typeof sub === 'string' && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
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

function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
