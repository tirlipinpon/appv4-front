import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ChildAuthService } from '../../core/auth/child-auth.service';
import { LearnPage } from './learn.page';

const math = {
  subjectId: 4,
  name: 'Mathématiques',
  grade: 'CE1',
  questionCount: 3,
  iconCode: 'math',
};

const ecole = {
  subjectId: 8,
  name: 'École',
  grade: 'CE2',
  questionCount: 1,
  iconCode: 'school',
};

function mount(): { fixture: ComponentFixture<LearnPage>; http: HttpTestingController } {
  TestBed.configureTestingModule({
    imports: [LearnPage],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      {
        provide: ChildAuthService,
        useValue: {
          getToken: () => 'child-token',
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(LearnPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, http };
}

function type(fixture: ComponentFixture<LearnPage>, value: string): void {
  const input = fixture.nativeElement.querySelector('[data-testid="learn-search"]') as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function flush(
  http: HttpTestingController,
  fixture: ComponentFixture<LearnPage>,
  subjects: unknown[],
): void {
  const request = http.expectOne('http://localhost:8080/api/ext/subjects');
  expect(request.request.headers.get('Authorization')).toBe('Bearer child-token');
  request.flush({ subjects });
  fixture.detectChanges();
}

describe('LearnPage', () => {
  it('affiche les matières renvoyées par /api/ext/subjects', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math]);

    const card = fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]');
    expect(card.textContent).toContain('Mathématiques');
    expect(card.textContent).toContain('CE1');
    expect(card.textContent).toContain('3 questions');
    http.verify();
  });

  it('met le champ à la place de All subjects et retire Learn Library', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math, ecole]);

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Learn Library');
    expect(text).not.toContain('All subjects');
    expect(text).not.toContain('Explore');
    const field = fixture.nativeElement.querySelector('[data-testid="learn-search"]') as HTMLInputElement;
    expect(field.placeholder).toBe('Chercher une matière');
    expect(field.getAttribute('aria-label')).toBe('Chercher une matière');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-search-loupe"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-search-reset"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-total"]').textContent).toContain(
      '2 sur 2',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"]')).not.toBeNull();
    http.verify();
  });

  it('remplace les cartes par les noms qui commencent par les lettres', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math, ecole]);
    type(fixture, 'math');

    const row = fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]');
    expect(row.querySelector('.ink').textContent).toBe('Math');
    expect(row.querySelector('.rest').textContent).toBe('ématiques');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-grid"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-total"]').textContent).toContain(
      '1 sur 2',
    );
    http.verify();
  });

  it('plie les accents et les majuscules sur le début du nom', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math, ecole]);
    type(fixture, 'eco');

    const row = fixture.nativeElement.querySelector('[data-testid="learn-subject-8"]');
    expect(row.querySelector('.ink').textContent).toBe('Éco');
    expect(row.querySelector('.rest').textContent).toBe('le');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).toBeNull();

    type(fixture, 'ÉCOLE');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"] .ink').textContent).toBe('École');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"] .rest').textContent).toBe('');
    http.verify();
  });

  it('laisse la grille vide sans la phrase de bibliothèque vide', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math]);
    type(fixture, 'zzz');

    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-empty"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-total"]').textContent).toContain(
      '0 sur 1',
    );
    http.verify();
  });

  it('garde la phrase quand la lecture ne renvoie aucune matière', () => {
    const { fixture, http } = mount();
    flush(http, fixture, []);
    type(fixture, 'math');

    expect(fixture.nativeElement.querySelector('[data-testid="learn-empty"]').textContent).toContain(
      'Aucune matière',
    );
    http.verify();
  });

  it('ne relance pas la lecture pendant la frappe', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math]);
    type(fixture, 'm');
    http.verify();
  });

  it('ignore l année et le nombre de questions', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math]);
    type(fixture, 'CE1');

    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-total"]').textContent).toContain(
      '0 sur 1',
    );
    http.verify();
  });

  it('n affiche pas d icône quand la carte n en a pas', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [{ subjectId: 9, name: 'Calcul', grade: 'CE1', questionCount: 2, iconCode: null }]);
    type(fixture, 'cal');

    const row = fixture.nativeElement.querySelector('[data-testid="learn-subject-9"]');
    expect(row.querySelector('.learn-search-icon')).toBeNull();
    expect(row.querySelector('.ink').textContent).toBe('Cal');
    http.verify();
  });

  it('écrit le nom complet avec Entrée', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math, ecole]);
    type(fixture, 'math');
    const input = fixture.nativeElement.querySelector('[data-testid="learn-search"]') as HTMLInputElement;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(input.value).toBe('Mathématiques');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"]')).toBeNull();
    http.verify();
  });

  it('efface la recherche avec la croix à gauche du compteur', () => {
    const { fixture, http } = mount();
    flush(http, fixture, [math, ecole]);
    type(fixture, 'math');

    const reset = fixture.nativeElement.querySelector('[data-testid="learn-search-reset"]') as HTMLButtonElement;
    expect(reset.getAttribute('aria-label')).toBe('Effacer la recherche');
    reset.click();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('[data-testid="learn-search"]') as HTMLInputElement;
    expect(input.value).toBe('');
    expect(fixture.nativeElement.querySelector('[data-testid="learn-search-reset"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-grid"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-4"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-8"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="learn-subject-total"]').textContent).toContain(
      '2 sur 2',
    );
    http.verify();
  });
});
