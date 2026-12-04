import { Routes } from '@angular/router';

import { adminModerationGuard } from '../../../core/auth/space.guard';
import { ParentsPage } from './parents.page';

/** Recherche parent admin (ADMIN-66). */
export const PARENTS_ROUTES: Routes = [
  { path: '', component: ParentsPage, canActivate: [adminModerationGuard] },
];
