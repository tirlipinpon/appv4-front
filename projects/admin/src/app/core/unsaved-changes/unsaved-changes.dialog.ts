import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { UnsavedChangesRegistry } from './unsaved-changes.registry';

/**
 * Dialogue modal « modifications non enregistrées » (ADMIN-96).
 * Monté une fois via le space-header des espaces connectés.
 */
@Component({
  selector: 'app-unsaved-changes-dialog',
  imports: [MatButtonModule],
  templateUrl: './unsaved-changes.dialog.html',
  styleUrl: './unsaved-changes.dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnsavedChangesDialog {
  readonly registry = inject(UnsavedChangesRegistry);
}
