import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ParentProjetComponent } from './parent-projet.component';

@Component({
  selector: 'app-host',
  imports: [ParentProjetComponent],
  template: `<app-parent-projet [childId]="childId" [referent]="referent" />`,
})
class HostComponent {
  childId = 12;
  referent = true;
}

describe('ParentProjetComponent', () => {
  function setup(referent = true) {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.referent = referent;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    return { fixture, http };
  }

  it('n’affiche rien sous visible false', () => {
    const { fixture, http } = setup();
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet').flush({ visible: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet"]')).toBeNull();
    http.verify();
  });

  it('autorise l’offre quand le référent le demande', () => {
    const { fixture, http } = setup(true);
    http
      .expectOne('http://localhost:8080/api/int/parent/children/12/projet')
      .flush({ visible: true, offer: false });
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="parent-projet-allow"]').click();
    const allow = http.expectOne('http://localhost:8080/api/int/parent/children/12/projet/autorisation');
    expect(allow.request.body).toEqual({ allowed: true });
    allow.flush({ visible: true, offer: true });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-offer"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-withdraw"]')).toBeTruthy();
    http.verify();
  });

  it('arrête et montre la phrase API', () => {
    const { fixture, http } = setup(true);
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet').flush({
      visible: true,
      offer: false,
      open: { id: 4, step: 'idee', question: 'Quelle idée ?', attendu: 'libre' },
    });
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="parent-projet-stop"]').click();
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet/arret').flush({
      visible: true,
      offer: false,
      closed: [{ id: 4, state: 'arrete', stopPhrase: 'Arrêté par Test.' }],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-stop-phrase"]').textContent).toContain(
      'Arrêté par Test.',
    );
    http.verify();
  });

  it('valide un fini et refuse d’afficher Valider pour un lassé', () => {
    const { fixture, http } = setup(true);
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet').flush({
      visible: true,
      offer: false,
      closed: [
        { id: 4, state: 'fini', validated: false, pack: { resume: 'Un jeu' } },
        { id: 5, state: 'lasse', validated: false },
      ],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[data-testid="parent-projet-validate"]').length).toBe(1);
    fixture.nativeElement.querySelector('[data-testid="parent-projet-validate"]').click();
    const validation = http.expectOne(
      'http://localhost:8080/api/int/parent/children/12/projet/4/validation',
    );
    validation.flush({
      visible: true,
      offer: false,
      closed: [
        { id: 4, state: 'fini', validated: true, pack: { resume: 'Un jeu' } },
        { id: 5, state: 'lasse', validated: false },
      ],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-validated"]')).toBeTruthy();
    http.verify();
  });

  it('liste chaque projet dans un toggle et retire le bouton une fois qu’un projet a existé', () => {
    const { fixture, http } = setup(true);
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet').flush({
      visible: true,
      offer: true,
      open: {
        id: 8,
        step: 'idee',
        stepLabel: 'Idée',
        stateLabel: 'Ouvert',
        question: 'Quelle idée ?',
        attendu: 'libre',
        attenduLabel: 'Texte libre',
        createdAt: '2026-12-02T07:30:00Z',
        idea: 'Un jardin',
      },
      closed: [
        {
          id: 4,
          state: 'fini',
          stateLabel: 'Fini',
          createdAt: '2026-12-01T08:15:00Z',
          idea: 'Un jeu',
          validated: true,
          pack: { resume: 'Un jeu de cartes', idea: 'Un jeu' },
        },
      ],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-withdraw"]')).toBeNull();
    const bars = fixture.nativeElement.querySelectorAll('.parent-projet-bar');
    expect(bars.length).toBe(2);
    expect(bars[0].textContent).toContain('Ouvert');
    expect(bars[0].textContent).toContain('Un jardin');
    expect(bars[0].textContent).toContain('2026');
    expect(bars[0].textContent).not.toContain('Quelle idée');
    expect(bars[1].textContent).toContain('Fini');
    expect(bars[1].textContent).toContain('Un jeu');
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-resume"]').textContent).toContain(
      'Un jeu de cartes',
    );
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-validated"]').textContent).toContain(
      'Validé',
    );
    http.verify();
  });

  it('en partage, lit sans boutons de décision', () => {
    const { fixture, http } = setup(false);
    http.expectOne('http://localhost:8080/api/int/parent/children/12/projet').flush({
      visible: true,
      offer: true,
      open: { id: 4, step: 'idee', question: 'Quelle idée ?', attendu: 'libre' },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-allow"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-stop"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="parent-projet-question"]').textContent).toContain(
      'Quelle idée',
    );
    http.verify();
  });
});
