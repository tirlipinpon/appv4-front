import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

import type { SchoolAddressMatchResponse, SchoolOption } from '../../core/api/api-models';
import { SchoolAddressQuery, SchoolPickerComponent } from './school-picker.component';

const nouvelle: SchoolOption = {
  id: 1,
  name: 'Ecole Nouvelle',
  country: 'Belgique',
  street: "Rue de l'Hôtel des Monnaies 128B",
  postalCode: '1060',
  city: 'Saint-Gilles',
  grades: ['1re primaire'],
};
const hamaide: SchoolOption = {
  id: 2,
  name: 'Ecole Amélie Hamaide',
  country: 'Belgique',
  street: 'Avenue Hamoir 31',
  postalCode: '1180',
  city: 'Uccle',
  grades: ['1re primaire'],
};

describe('SchoolPickerComponent', () => {
  let fixture: ComponentFixture<SchoolPickerComponent>;
  let picker: SchoolPickerComponent;
  let root: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SchoolPickerComponent],
      providers: [provideAnimationsAsync()],
    }).compileComponents();
    fixture = TestBed.createComponent(SchoolPickerComponent);
    picker = fixture.componentInstance;
    root = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('countries', ['Belgique', 'France']);
    fixture.detectChanges();
  });

  it('ne cherche rien tant que le pays n’est pas choisi, puis émet le pays de l’annuaire', () => {
    const countries: (string | null)[] = [];
    picker.countryChange.subscribe((value) => countries.push(value));

    expect(nameInput().disabled).toBeTrue();
    const select = byTestId<HTMLSelectElement>('school-picker-country');
    expect([...select.options].map((option) => option.textContent?.trim())).toEqual(['Choisir…', 'Belgique', 'France']);

    select.value = 'Belgique';
    select.dispatchEvent(new Event('change'));
    expect(countries).toEqual(['Belgique']);

    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    expect(nameInput().disabled).toBeFalse();
  });

  it('suit le pays de la fiche et se bloque si l’annuaire n’a pas ce pays', () => {
    fixture.componentRef.setInput('countries', ['Belgique']);
    fixture.componentRef.setInput('countryEditable', false);
    fixture.componentRef.setInput('country', 'France');
    fixture.detectChanges();

    expect(root.querySelector('[data-testid="school-picker-country"]')).toBeNull();
    expect(nameInput().disabled).toBeTrue();
    expect(root.textContent).toContain("Aucune école de l'annuaire pour ce pays.");

    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    expect(nameInput().disabled).toBeFalse();
  });

  it('attend deux lettres et la pause avant de demander les écoles par nom', fakeAsync(() => {
    const queries: string[] = [];
    picker.nameSearch.subscribe((query) => queries.push(query));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();

    type('n');
    tick(400);
    expect(queries).toEqual([]);
    expect(root.textContent).toContain('Tape au moins deux lettres du nom.');

    type('no');
    tick(299);
    expect(queries).toEqual([]);
    type('nou ');
    tick(299);
    expect(queries).toEqual([]);
    tick(1);
    expect(queries).toEqual(['nou']);
  }));

  it('montre les cartes renvoyées et émet l’école choisie', fakeAsync(() => {
    const picked: SchoolOption[] = [];
    picker.picked.subscribe((school) => picked.push(school));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    type('nouvelle');
    tick(300);
    fixture.componentRef.setInput('nameResults', [nouvelle, hamaide]);
    fixture.detectChanges();

    const card = byTestId<HTMLButtonElement>('school-picker-result-1');
    expect(card.textContent).toContain('Ecole Nouvelle');
    expect(card.textContent).toContain("Rue de l'Hôtel des Monnaies 128B");
    expect(card.textContent).toContain('1060 Saint-Gilles');
    card.click();
    expect(picked).toEqual([nouvelle]);

    fixture.componentRef.setInput('selected', nouvelle);
    fixture.detectChanges();
    expect(byTestId('school-picker-result-1').getAttribute('aria-pressed')).toBe('true');
    expect(byTestId('school-picker-result-2').getAttribute('aria-pressed')).toBe('false');
  }));

  it('montre la suite du nom en gris et Tab l’ajoute sans choisir l’école', fakeAsync(() => {
    const picked: SchoolOption[] = [];
    const queries: string[] = [];
    picker.picked.subscribe((school) => picked.push(school));
    picker.nameSearch.subscribe((query) => queries.push(query));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();

    type('ecole');
    tick(300);
    fixture.componentRef.setInput('nameResults', [
      { ...hamaide, name: 'Ecole fondamentale' },
      nouvelle,
    ]);
    fixture.detectChanges();

    const ghost = byTestId('school-picker-name-ghost');
    expect(ghost.textContent).toBe(' fondamentale');
    expect(nameInput().value).toBe('ecole');

    nameInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(nameInput().value).toBe('ecole fondamentale');
    expect(picked).toEqual([]);
    tick(300);
    expect(queries.at(-1)).toBe('ecole fondamentale');
  }));

  it('complète fondam → entale en gris, sans parenthèses', fakeAsync(() => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    type('fondam');
    tick(300);
    fixture.componentRef.setInput('nameResults', [
      { ...hamaide, name: 'Ecole nouvelle fondamentale libre' },
    ]);
    fixture.detectChanges();
    expect(byTestId('school-picker-name-ghost').textContent).toBe('entale');
    expect(nameInput().value).toBe('fondam');
  }));

  it('n’affiche aucune carte quand l’API ne renvoie rien', fakeAsync(() => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    type('zz');
    tick(300);
    fixture.componentRef.setInput('nameResults', []);
    fixture.detectChanges();
    expect(root.querySelectorAll('[data-testid^="school-picker-result-"]').length).toBe(0);
  }));

  it('cache les cartes quand le nom repasse sous deux lettres', fakeAsync(() => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.componentRef.setInput('nameResults', [nouvelle]);
    fixture.detectChanges();
    type('no');
    tick(300);
    expect(root.querySelectorAll('[data-testid^="school-picker-result-"]').length).toBe(1);
    type('n');
    expect(root.querySelectorAll('[data-testid^="school-picker-result-"]').length).toBe(0);
  }));

  it('résume l’école choisie avec les champs de l’API et propose Sans école', () => {
    const cleared: void[] = [];
    picker.cleared.subscribe(() => cleared.push(undefined));
    expect(byTestId<HTMLButtonElement>('school-picker-clear').disabled).toBeTrue();

    fixture.componentRef.setInput('country', 'Belgique');
    fixture.componentRef.setInput('selected', nouvelle);
    fixture.detectChanges();
    const summary = byTestId('school-picker-selected');
    expect(summary.textContent).toContain('Ecole Nouvelle');
    expect(summary.textContent).toContain("Rue de l'Hôtel des Monnaies 128B");
    expect(summary.textContent).toContain('1060 Saint-Gilles');
    expect(summary.textContent).toContain('Belgique');

    byTestId<HTMLButtonElement>('school-picker-clear').click();
    expect(cleared.length).toBe(1);
  });

  it('cache Sans école quand l’hôte gère lui-même le retrait', () => {
    fixture.componentRef.setInput('clearable', false);
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="school-picker-clear"]')).toBeNull();
  });

  it('valide l’adresse, demande la confirmation, puis montre les écoles qui correspondent', () => {
    const queries: SchoolAddressQuery[] = [];
    const picked: SchoolOption[] = [];
    picker.addressSearch.subscribe((query) => queries.push(query));
    picker.picked.subscribe((school) => picked.push(school));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();

    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    const validate = byTestId<HTMLButtonElement>('school-picker-validate');
    expect(validate.disabled).toBeTrue();
    typeAddress("Rue de l'Hôtel des Monnaies\n\n 1060 Saint-Gilles ");
    expect(validate.disabled).toBeFalse();
    validate.click();
    expect(queries).toEqual([
      { lines: ["Rue de l'Hôtel des Monnaies", '1060 Saint-Gilles'], confirmed: false },
    ]);

    fixture.componentRef.setInput('addressResult', match('NEEDS_CONFIRMATION', []));
    fixture.detectChanges();
    expect(root.textContent).toContain("Rue de l'Hôtel des Monnaies, 1060 Saint-Gilles, Belgique");
    byTestId<HTMLButtonElement>('school-picker-confirm').click();
    expect(queries[1]).toEqual({ lines: ["Rue de l'Hôtel des Monnaies", '1060 Saint-Gilles'], confirmed: true });

    fixture.componentRef.setInput('addressResult', match('RESOLVED', [nouvelle]));
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="school-picker-confirm"]')).toBeNull();
    byTestId<HTMLButtonElement>('school-picker-result-1').click();
    expect(picked).toEqual([nouvelle]);
  });

  it('dit qu’aucune école ne correspond, sans en inventer', () => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    typeAddress('Rue inconnue 1, 1000 Bruxelles');
    byTestId<HTMLButtonElement>('school-picker-validate').click();
    fixture.componentRef.setInput('addressResult', match('RESOLVED', []));
    fixture.detectChanges();

    expect(root.textContent).toContain("Aucune école de l'annuaire ne correspond à cette adresse.");
    expect(root.querySelectorAll('[data-testid^="school-picker-result-"]').length).toBe(0);
  });

  it('signale la validation indisponible et laisse la recherche par nom', fakeAsync(() => {
    const queries: string[] = [];
    picker.nameSearch.subscribe((query) => queries.push(query));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    typeAddress('Avenue Hamoir 31');
    byTestId<HTMLButtonElement>('school-picker-validate').click();
    fixture.componentRef.setInput('addressResult', { status: 'UNAVAILABLE', schools: [] });
    fixture.detectChanges();
    expect(root.textContent).toContain("Validation d'adresse indisponible. La recherche par nom reste possible.");

    byTestId<HTMLButtonElement>('school-picker-mode-name').click();
    fixture.detectChanges();
    expect(nameInput().disabled).toBeFalse();
    type('hamaide');
    tick(300);
    expect(queries).toEqual(['hamaide']);
  }));

  it('signale une adresse incomplète', () => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    typeAddress('Uccle');
    byTestId<HTMLButtonElement>('school-picker-validate').click();
    fixture.componentRef.setInput('addressResult', match('INCOMPLETE', []));
    fixture.detectChanges();
    expect(root.textContent).toContain('Adresse incomplète : il manque le code postal ou la commune.');
  });

  it('oublie le résultat d’adresse quand le texte change', () => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    typeAddress('Avenue Hamoir 31');
    byTestId<HTMLButtonElement>('school-picker-validate').click();
    fixture.componentRef.setInput('addressResult', match('NEEDS_CONFIRMATION', []));
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="school-picker-confirm"]')).not.toBeNull();

    typeAddress('Avenue Hamoir 33');
    expect(root.querySelector('[data-testid="school-picker-confirm"]')).toBeNull();
  });

  it('vide le nom et l’adresse en cours quand le pays change', fakeAsync(() => {
    const queries: string[] = [];
    picker.nameSearch.subscribe((query) => queries.push(query));
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.detectChanges();
    type('nouv');
    fixture.componentRef.setInput('country', 'France');
    fixture.detectChanges();
    tick(300);

    expect(nameInput().value).toBe('');
    expect(queries).toEqual([]);
    byTestId<HTMLButtonElement>('school-picker-mode-address').click();
    fixture.detectChanges();
    expect(byTestId<HTMLTextAreaElement>('school-picker-address').value).toBe('');
  }));

  it('bloque tout pendant un enregistrement', () => {
    fixture.componentRef.setInput('country', 'Belgique');
    fixture.componentRef.setInput('selected', nouvelle);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(byTestId<HTMLSelectElement>('school-picker-country').disabled).toBeTrue();
    expect(nameInput().disabled).toBeTrue();
    expect(byTestId<HTMLButtonElement>('school-picker-clear').disabled).toBeTrue();
  });

  function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = root.querySelector(`[data-testid="${id}"]`);
    if (!element) {
      throw new Error(`Élément ${id} absent`);
    }
    return element as T;
  }

  function nameInput(): HTMLInputElement {
    return byTestId<HTMLInputElement>('school-picker-name');
  }

  function type(value: string): void {
    const input = nameInput();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function typeAddress(value: string): void {
    const area = byTestId<HTMLTextAreaElement>('school-picker-address');
    area.value = value;
    area.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
});

function match(status: SchoolAddressMatchResponse['status'], schools: SchoolOption[]): SchoolAddressMatchResponse {
  return {
    status,
    address: {
      formattedAddress: "Rue de l'Hôtel des Monnaies, 1060 Saint-Gilles, Belgique",
      street: "Rue de l'Hôtel des Monnaies",
      postalCode: '1060',
      city: 'Saint-Gilles',
      regionCode: 'BE',
    },
    schools,
  };
}
