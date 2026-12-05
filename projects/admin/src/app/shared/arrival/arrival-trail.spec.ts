import { ARRIVAL } from './arrival-steps';
import { ArrivalTrail } from './arrival-trail';

describe('ArrivalTrail', () => {
  let trail: ArrivalTrail;

  beforeEach(() => {
    sessionStorage.clear();
    trail = new ArrivalTrail();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('ouvre la connexion sur un seul nœud', () => {
    trail.enter(ARRIVAL.login);

    expect(trail.steps().map((step) => step.title)).toEqual(['Connexion']);
  });

  it('allonge le fil avec la page ouverte ensuite', () => {
    trail.enter(ARRIVAL.login);
    trail.enter(ARRIVAL.forgot);
    trail.enter(ARRIVAL.recovery);

    expect(trail.steps().map((step) => step.title)).toEqual([
      'Connexion',
      'Mot de passe oublié',
      'Je ne me souviens plus de mon email',
    ]);
  });

  it('raccourcit le fil quand on rouvre une étape déjà prise', () => {
    trail.enter(ARRIVAL.login);
    trail.enter(ARRIVAL.forgot);
    trail.enter(ARRIVAL.recovery);
    trail.enter(ARRIVAL.forgot);

    expect(trail.steps().map((step) => step.path)).toEqual(['/login', '/forgot-password']);
  });

  it('repart de la connexion', () => {
    trail.enter(ARRIVAL.forgot);
    trail.enter(ARRIVAL.login);

    expect(trail.steps().map((step) => step.title)).toEqual(['Connexion']);
  });

  it('garde le jeton seulement pour le nouveau mot de passe', () => {
    trail.enter(ARRIVAL.reset, { token: 'abc' });

    expect(trail.steps()[0]?.queryParams).toEqual({ token: 'abc' });

    const restored = new ArrivalTrail();
    expect(restored.steps()[0]?.queryParams).toEqual({ token: 'abc' });
  });
});
