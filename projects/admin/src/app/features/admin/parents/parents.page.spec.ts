import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { ParentsPage } from './parents.page';

describe('ParentsPage', () => {
  let fixture: ComponentFixture<ParentsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimationsAsync(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentsPage);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    flushShell();
  });

  afterEach(() => http.verify());

  it('n’appelle pas l’API tant que le champ est vide ou ne contient que des espaces', fakeAsync(() => {
    typeIn('   ');
    tick(250);
    fixture.detectChanges();
    http.expectNone((req) => req.url.includes('/admin/parents/suggestions'));
    expect(fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche"]')).toBeNull();
  }));

  it('affiche les suggestions renvoyées par l’API puis remplit la fiche au choix', fakeAsync(() => {
    typeIn('Müll');
    tick(250);
    fixture.detectChanges();

    const req = http.expectOne(
      (call) =>
        call.method === 'GET' &&
        call.url.includes('/admin/parents/suggestions') &&
        call.params.get('query') === 'Müll',
    );
    req.flush([{ parentUserId: 10, displayName: 'Alice Müller', email: 'alice@example.test' }]);
    fixture.detectChanges();

    const list = fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]');
    expect(list?.textContent).toContain('Alice Müller');
    expect(list?.textContent).toContain('alice@example.test');

    fixture.nativeElement.querySelector('[data-testid="parents-suggestion-10"]').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche-name"]')?.textContent).toContain(
      'Alice Müller',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche-email"]')?.textContent).toContain(
      'alice@example.test',
    );
    expect(searchInput().value).toBe('Alice Müller');
  }));

  it('efface le champ, ferme les propositions et retire la fiche au reset', fakeAsync(() => {
    typeIn('a');
    tick(250);
    http
      .expectOne((call) => call.url.includes('/admin/parents/suggestions'))
      .flush([{ parentUserId: 10, displayName: 'Alice', email: 'a@example.test' }]);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="parents-suggestion-10"]').click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="parents-search-reset"]').click();
    tick(250);
    fixture.detectChanges();

    http.expectNone((req) => req.url.includes('/admin/parents/suggestions'));
    expect(searchInput().value).toBe('');
    expect(fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche"]')).toBeNull();
  }));

  it('retire la fiche et rouvre la recherche dès qu’on modifie le champ après un choix', fakeAsync(() => {
    typeIn('a');
    tick(250);
    http
      .expectOne((call) => call.url.includes('/admin/parents/suggestions'))
      .flush([{ parentUserId: 10, displayName: 'Alice', email: 'a@example.test' }]);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="parents-suggestion-10"]').click();
    fixture.detectChanges();

    typeIn('Al');
    tick(250);
    http
      .expectOne(
        (call) =>
          call.url.includes('/admin/parents/suggestions') && call.params.get('query') === 'Al',
      )
      .flush([{ parentUserId: 10, displayName: 'Alice', email: 'a@example.test' }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]')).not.toBeNull();
  }));

  it('affiche l’erreur API sans inventer de parent', fakeAsync(() => {
    typeIn('x');
    tick(250);
    http
      .expectOne((call) => call.url.includes('/admin/parents/suggestions'))
      .flush({ message: 'Réservé à l\'admin.' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parents-error"]')?.textContent).toContain(
      "Réservé à l'admin.",
    );
    expect(fixture.nativeElement.querySelector('[data-testid="parents-suggestions"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parents-fiche"]')).toBeNull();
  }));

  function flushShell(): void {
    http.expectOne('http://localhost:8080/api/int/auth/me').flush({ displayName: 'Admin' });
    http
      .expectOne('http://localhost:8080/api/int/auth/spaces')
      .flush({ roles: [], teacherRequest: 'none' });
    fixture.detectChanges();
  }

  function searchInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('[data-testid="parents-search"]');
  }

  function typeIn(value: string): void {
    const input = searchInput();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
});
