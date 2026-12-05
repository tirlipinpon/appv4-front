import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

import { UnsavedChangesRegistry } from './unsaved-changes.registry';

/** Bloque le changement de route tant que confirmLeave n’a pas autorisé. */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = () =>
  inject(UnsavedChangesRegistry).confirmLeave();
