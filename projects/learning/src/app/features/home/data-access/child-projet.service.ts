import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import type { ProjetReponseRequest, ProjetResponse } from '../../../core/api/api-models';
import { ChildAuthService } from '../../../core/auth/child-auth.service';
import { environment } from '../../../../environments/environment';

/**
 * Fil Projet de l'accueil (LEARN-73).
 * Offre, ouvert, clos et erreurs viennent de GET/POST /api/ext/projet.
 * L'écran n'invente ni âge, ni quota, ni badge.
 */
@Injectable({ providedIn: 'root' })
export class ChildProjetService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(ChildAuthService);

  readonly projet = signal<ProjetResponse | null>(null);

  load(): Observable<ProjetResponse> {
    return this.http
      .get<ProjetResponse>(`${environment.apiBaseUrl}/projet`, {
        headers: this.headers(),
      })
      .pipe(tap((response) => this.projet.set(response)));
  }

  create(): Observable<ProjetResponse> {
    return this.http
      .post<ProjetResponse>(`${environment.apiBaseUrl}/projet`, null, {
        headers: this.headers(),
      })
      .pipe(tap((response) => this.projet.set(response)));
  }

  answer(body: ProjetReponseRequest): Observable<ProjetResponse> {
    return this.http
      .post<ProjetResponse>(`${environment.apiBaseUrl}/projet/reponse`, body, {
        headers: this.headers(),
      })
      .pipe(tap((response) => this.projet.set(response)));
  }

  clear(): void {
    this.projet.set(null);
  }

  private headers(): { Authorization: string } {
    return { Authorization: `Bearer ${this.auth.getToken() ?? ''}` };
  }
}
