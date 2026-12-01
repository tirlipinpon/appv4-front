import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import type { ProjetResponse } from '../../../core/api/api-models';
import { environment } from '../../../../environments/environment';

/**
 * Projet enfant côté parent (ADMIN-69).
 * Lecture, autorisation, arrêt et validation viennent des routes parent.
 * La page n'invente ni phrase d'arrêt ni badge.
 */
@Injectable({ providedIn: 'root' })
export class ParentProjetService {
  private readonly http = inject(HttpClient);

  read(childId: number): Observable<ProjetResponse> {
    return this.http.get<ProjetResponse>(`${environment.apiBaseUrl}/parent/children/${childId}/projet`);
  }

  allow(childId: number, allowed: boolean): Observable<ProjetResponse> {
    return this.http.post<ProjetResponse>(
      `${environment.apiBaseUrl}/parent/children/${childId}/projet/autorisation`,
      { allowed },
    );
  }

  stop(childId: number): Observable<ProjetResponse> {
    return this.http.post<ProjetResponse>(
      `${environment.apiBaseUrl}/parent/children/${childId}/projet/arret`,
      null,
    );
  }

  validate(childId: number, projectId: number): Observable<ProjetResponse> {
    return this.http.post<ProjetResponse>(
      `${environment.apiBaseUrl}/parent/children/${childId}/projet/${projectId}/validation`,
      null,
    );
  }
}
