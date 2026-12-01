import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ParentProjetService } from './parent-projet.service';

describe('ParentProjetService', () => {
  let service: ParentProjetService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ParentProjetService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lit le projet de l’enfant', () => {
    service.read(12).subscribe((response) => {
      expect(response).toEqual({ visible: true, offer: false });
    });
    const request = http.expectOne('http://localhost:8080/api/int/parent/children/12/projet');
    expect(request.request.method).toBe('GET');
    request.flush({ visible: true, offer: false });
  });

  it('autorise ou retire l’offre', () => {
    service.allow(12, true).subscribe((response) => {
      expect(response.offer).toBe(true);
    });
    const request = http.expectOne('http://localhost:8080/api/int/parent/children/12/projet/autorisation');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ allowed: true });
    request.flush({ visible: true, offer: true });
  });

  it('arrête le projet ouvert', () => {
    service.stop(12).subscribe((response) => {
      expect(response.closed?.[0]?.stopPhrase).toContain('Arrêté');
    });
    const request = http.expectOne('http://localhost:8080/api/int/parent/children/12/projet/arret');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush({
      visible: true,
      offer: false,
      closed: [{ id: 4, state: 'arrete', stopPhrase: 'Arrêté par Test.' }],
    });
  });

  it('valide un projet fini', () => {
    service.validate(12, 4).subscribe((response) => {
      expect(response.closed?.[0]?.validated).toBe(true);
    });
    const request = http.expectOne(
      'http://localhost:8080/api/int/parent/children/12/projet/4/validation',
    );
    expect(request.request.method).toBe('POST');
    request.flush({
      visible: true,
      offer: false,
      closed: [{ id: 4, state: 'fini', validated: true }],
    });
  });
});
