/** Titres déjà affichés par les écrans d'arrivée, une seule fois. */
export interface ArrivalStep {
  readonly path: string;
  readonly title: string;
}

export const ARRIVAL = {
  login: { path: '/login', title: 'Connexion' },
  signup: { path: '/signup', title: 'Créer un compte' },
  forgot: { path: '/forgot-password', title: 'Mot de passe oublié' },
  reset: { path: '/reset-password', title: 'Réinitialiser le mot de passe' },
  recovery: { path: '/account-recovery', title: 'Je ne me souviens plus de mon email' },
  roles: { path: '/complete-roles', title: 'Qui es-tu ?' },
  space: { path: '/select-role', title: 'Choisis ton espace' },
  contact: { path: '/recovery-prompt', title: 'Ton téléphone et ton mail de contact' },
} as const satisfies Record<string, ArrivalStep>;

const BY_PATH = new Map<string, ArrivalStep>(Object.values(ARRIVAL).map((step) => [step.path, step]));

export function arrivalStep(path: string): ArrivalStep | null {
  return BY_PATH.get(path) ?? null;
}
