import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import type { AdminParentSuggestionItem } from '../../../../core/api/api-models';
import { environment } from '../../../../../environments/environment';

/**
 * Suggestions de parents pour l'admin (ADMIN-66 / BACK-63).
 * Le back plie casse et accents ; le front n'invente aucune ligne.
 */
@Injectable({ providedIn: 'root' })
export class ParentsSearchService {
  private readonly http = inject(HttpClient);

  suggest(query: string): Observable<AdminParentSuggestionItem[]> {
    return this.http.get<AdminParentSuggestionItem[]>(
      `${environment.apiBaseUrl}/admin/parents/suggestions`,
      { params: { query } },
    );
  }
}
