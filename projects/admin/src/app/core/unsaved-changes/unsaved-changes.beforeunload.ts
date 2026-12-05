import { DestroyRef, Injectable, inject } from '@angular/core';

import { UnsavedChangesRegistry } from './unsaved-changes.registry';

/**
 * Enregistre le listener beforeunload tant que le space-header est monté.
 * Le navigateur force un message générique ; le détail reste dans le dialogue in-app.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChangesBeforeUnload {
  private readonly registry = inject(UnsavedChangesRegistry);
  private attached = false;

  attach(destroyRef: DestroyRef): void {
    if (this.attached || typeof window === 'undefined') {
      return;
    }
    this.attached = true;
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!this.registry.shouldBlockUnload()) {
        return;
      }
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', onUnload);
    destroyRef.onDestroy(() => {
      window.removeEventListener('beforeunload', onUnload);
      this.attached = false;
    });
  }
}
