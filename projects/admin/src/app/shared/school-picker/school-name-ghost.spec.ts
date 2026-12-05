import { bestSchoolNameGhost, foldSchoolText, schoolNameGhostSuffix } from './school-name-ghost';

describe('school-name-ghost', () => {
  it('plie les accents comme le catalogue', () => {
    expect(foldSchoolText('École')).toBe('ecole');
    expect(foldSchoolText('HOTEL')).toBe('hotel');
  });

  it('après un mot complet, propose le reste du nom en gris', () => {
    expect(schoolNameGhostSuffix('ecole', 'Ecole fondamentale')).toBe(' fondamentale');
    expect(schoolNameGhostSuffix('Ecole', 'Ecole fondamentale')).toBe(' fondamentale');
  });

  it('au milieu d’un mot, ne propose que la fin de ce mot', () => {
    expect(schoolNameGhostSuffix('fondam', 'Ecole nouvelle fondamentale libre')).toBe('entale');
  });

  it('ignore les accents pour coller « ecole » à « École »', () => {
    expect(schoolNameGhostSuffix('ecole', 'École Nouvelle')).toBe(' Nouvelle');
  });

  it('ne propose rien sans correspondance', () => {
    expect(schoolNameGhostSuffix('zzz', 'Ecole Nouvelle')).toBe('');
    expect(schoolNameGhostSuffix('', 'Ecole Nouvelle')).toBe('');
  });

  it('prend la première école qui a une suite à afficher', () => {
    expect(
      bestSchoolNameGhost('fondam', [
        { name: 'Ecole Nouvelle' },
        { name: 'Ecole nouvelle fondamentale libre' },
      ]),
    ).toBe('entale');
  });

  it('préfère le préfixe du nom entier à un mot plus loin', () => {
    expect(schoolNameGhostSuffix('ecole', 'Ecole nouvelle fondamentale')).toBe(' nouvelle fondamentale');
  });

  it('fait avancer la suite grise à chaque mot déjà tapé, sans le répéter', () => {
    const name = 'Ecole nouvelle fondamentale libre non confessionnelle Amélie Hamaide';
    expect(schoolNameGhostSuffix('ecole', name)).toBe(
      ' nouvelle fondamentale libre non confessionnelle Amélie Hamaide',
    );
    expect(schoolNameGhostSuffix('ecole nouvelle', name)).toBe(
      ' fondamentale libre non confessionnelle Amélie Hamaide',
    );
    expect(schoolNameGhostSuffix('ecole nouvelle fondam', name)).toBe('entale');
  });
});
