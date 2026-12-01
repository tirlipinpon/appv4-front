import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ChildAuthService } from '../../../core/auth/child-auth.service';
import { ChildProjetService } from './child-projet.service';

describe('ChildProjetService', () => {
  let service: ChildProjetService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ChildAuthService,
          useValue: { getToken: () => 'child-token' },
        },
      ],
    });
    service = TestBed.inject(ChildProjetService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('charge la vue projet et la garde telle quelle', () => {
    let seen = false;
    service.load().subscribe((response) => {
      seen = true;
      expect(response).toEqual({ visible: true, offer: true });
      expect(service.projet()).toEqual({ visible: true, offer: true });
    });

    const request = http.expectOne('http://localhost:8080/api/ext/projet');
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer child-token');
    request.flush({ visible: true, offer: true });
    expect(seen).toBe(true);
  });

  it('crée un projet et met à jour la vue', () => {
    service.create().subscribe((response) => {
      expect(response.open?.question).toContain('projet');
      expect(service.projet()?.open?.id).toBe(3);
    });

    const request = http.expectOne('http://localhost:8080/api/ext/projet');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush({
      visible: true,
      offer: false,
      open: {
        id: 3,
        step: 'idee',
        question: 'Quel projet aimerais-tu réaliser ?',
        attendu: 'libre',
      },
    });
  });

  it('envoie la réponse texte et remplace la vue', () => {
    service.answer({ text: 'oui' }).subscribe((response) => {
      expect(response.open?.step).toBe('preciser');
      expect(service.projet()?.open?.step).toBe('preciser');
    });

    const request = http.expectOne('http://localhost:8080/api/ext/projet/reponse');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ text: 'oui' });
    request.flush({
      visible: true,
      offer: false,
      open: { id: 3, step: 'preciser', question: 'Où ?', attendu: 'libre' },
    });
  });
});
