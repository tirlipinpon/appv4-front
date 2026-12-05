import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  SchoolAddressMatchRequest,
  SchoolAddressMatchResponse,
  SchoolCountries,
  SchoolPage,
} from './api-models';

/** Le sélecteur École montre au plus huit écoles à la fois. */
export const SCHOOL_PICKER_LIMIT = 8;

/**
 * Annuaire des Écoles, partagé par la fiche enfant (parent) et /teacher/ecoles.
 * L'adresse est validée par le back : le navigateur n'appelle jamais Google.
 */
@Injectable({ providedIn: 'root' })
export class SchoolCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/schools`;

  countries(): Observable<SchoolCountries> {
    return this.http.get<SchoolCountries>(`${this.baseUrl}/countries`);
  }

  search(country: string, query: string, afterId = 0, limit = SCHOOL_PICKER_LIMIT): Observable<SchoolPage> {
    return this.http.get<SchoolPage>(this.baseUrl, {
      params: { country, query, afterId, limit },
    });
  }

  matchAddress(body: SchoolAddressMatchRequest): Observable<SchoolAddressMatchResponse> {
    return this.http.post<SchoolAddressMatchResponse>(`${this.baseUrl}/address-matches`, body);
  }
}
