import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import type { ChildAnalyseResponse } from '../../../core/api/api-models';
import { environment } from '../../../../environments/environment';

/**
 * Lecture de l'Analyse forces / faiblesses (ADMIN-51).
 * La page affiche les fenêtres et les phrases telles que l'API les envoie.
 */
@Injectable({ providedIn: 'root' })
export class ParentInsightsService {
  private readonly http = inject(HttpClient);

  read(childId: number, window?: string | null): Observable<ChildAnalyseResponse> {
    const params = window ? { window } : undefined;
    return this.http.get<ChildAnalyseResponse>(
      `${environment.apiBaseUrl}/parent/children/${childId}/insights`,
      params ? { params } : {},
    );
  }
}
