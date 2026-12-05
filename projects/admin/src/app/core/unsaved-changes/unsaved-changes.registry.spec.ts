import { TestBed } from '@angular/core/testing';

import { UnsavedChangesRegistry } from './unsaved-changes.registry';

describe('UnsavedChangesRegistry', () => {
  let registry: UnsavedChangesRegistry;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    registry = TestBed.inject(UnsavedChangesRegistry);
  });

  it('laisse quitter sans dialogue quand rien n’est sale', async () => {
    await expectAsync(registry.confirmLeave()).toBeResolvedTo(true);
    expect(registry.dialogOpen()).toBeFalse();
  });

  it('ouvre le dialogue avec le libellé de zone et bloque jusqu’à Rester ou Quitter', async () => {
    registry.markDirty('Profil');
    expect(registry.dirty()).toBeTrue();
    expect(registry.label()).toBe('Profil');

    const pending = registry.confirmLeave();
    expect(registry.dialogOpen()).toBeTrue();

    registry.stay();
    await expectAsync(pending).toBeResolvedTo(false);
    expect(registry.dialogOpen()).toBeFalse();
    expect(registry.dirty()).toBeTrue();
  });

  it('Quitter sans sauvegarder nettoie le brouillon et autorise la sortie', async () => {
    registry.markDirty('Écoles');
    const pending = registry.confirmLeave();
    registry.leaveWithoutSaving();
    await expectAsync(pending).toBeResolvedTo(true);
    expect(registry.dirty()).toBeFalse();
    expect(registry.label()).toBeNull();
    expect(registry.dialogOpen()).toBeFalse();
  });

  it('pendant un save, refuse de quitter même via Quitter sans sauvegarder', async () => {
    registry.markDirty('Horaires');
    registry.setSaving(true);
    expect(registry.shouldBlockUnload()).toBeTrue();

    const pending = registry.confirmLeave();
    expect(registry.dialogOpen()).toBeTrue();
    expect(registry.leaveBlockedBySave()).toBeTrue();

    registry.leaveWithoutSaving();
    expect(registry.dialogOpen()).toBeTrue();

    registry.stay();
    await expectAsync(pending).toBeResolvedTo(false);
    expect(registry.dirty()).toBeTrue();
  });

  it('bloque le beforeunload seulement si dirty ou saving', () => {
    expect(registry.shouldBlockUnload()).toBeFalse();
    registry.markDirty('IA');
    expect(registry.shouldBlockUnload()).toBeTrue();
    registry.markClean();
    expect(registry.shouldBlockUnload()).toBeFalse();
    registry.setSaving(true);
    expect(registry.shouldBlockUnload()).toBeTrue();
  });
});
