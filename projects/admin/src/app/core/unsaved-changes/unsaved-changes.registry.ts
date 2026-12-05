import { Injectable, signal } from '@angular/core';

/**
 * Registre des brouillons non enregistrés (ADMIN-96).
 *
 * <p>Les pages éditables déclarent un dirty + libellé de zone. Navigation, logout,
 * role-switch et fermetures locales passent par {@link confirmLeave}.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChangesRegistry {
  readonly dirty = signal(false);
  readonly label = signal<string | null>(null);
  readonly saving = signal(false);
  readonly dialogOpen = signal(false);

  private pending: ((allow: boolean) => void) | null = null;

  markDirty(label: string): void {
    this.dirty.set(true);
    this.label.set(label);
  }

  markClean(): void {
    this.dirty.set(false);
    this.label.set(null);
  }

  setSaving(value: boolean): void {
    this.saving.set(value);
  }

  shouldBlockUnload(): boolean {
    return this.dirty() || this.saving();
  }

  leaveBlockedBySave(): boolean {
    return this.saving();
  }

  confirmLeave(): Promise<boolean> {
    if (!this.shouldBlockUnload()) {
      return Promise.resolve(true);
    }
    if (this.pending) {
      return new Promise((resolve) => {
        const previous = this.pending!;
        this.pending = (allow) => {
          previous(allow);
          resolve(allow);
        };
      });
    }
    this.dialogOpen.set(true);
    return new Promise((resolve) => {
      this.pending = resolve;
    });
  }

  stay(): void {
    this.dialogOpen.set(false);
    const resolve = this.pending;
    this.pending = null;
    resolve?.(false);
  }

  leaveWithoutSaving(): void {
    if (this.saving()) {
      return;
    }
    this.dialogOpen.set(false);
    this.markClean();
    const resolve = this.pending;
    this.pending = null;
    resolve?.(true);
  }
}
