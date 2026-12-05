import { TestBed } from '@angular/core/testing';

import { unsavedChangesGuard } from './unsaved-changes.guard';
import { UnsavedChangesRegistry } from './unsaved-changes.registry';

describe('unsavedChangesGuard', () => {
  let registry: UnsavedChangesRegistry;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    registry = TestBed.inject(UnsavedChangesRegistry);
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() => unsavedChangesGuard(null!, null!, null!, null!));
  }

  it('autorise la désactivation quand le registre est propre', async () => {
    await expectAsync(Promise.resolve(runGuard())).toBeResolvedTo(true);
  });

  it('délègue au confirmLeave du registre', async () => {
    registry.markDirty('Profil');
    const result = Promise.resolve(runGuard());
    registry.leaveWithoutSaving();
    await expectAsync(result).toBeResolvedTo(true);
  });
});
