import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UnsavedChangesDialog } from './unsaved-changes.dialog';
import { UnsavedChangesRegistry } from './unsaved-changes.registry';

describe('UnsavedChangesDialog', () => {
  let fixture: ComponentFixture<UnsavedChangesDialog>;
  let registry: UnsavedChangesRegistry;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnsavedChangesDialog],
    }).compileComponents();
    registry = TestBed.inject(UnsavedChangesRegistry);
    fixture = TestBed.createComponent(UnsavedChangesDialog);
    fixture.detectChanges();
  });

  it('affiche la zone et Rester / Quitter quand le dialogue est ouvert', () => {
    registry.markDirty('Profil');
    void registry.confirmLeave();
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[data-testid="unsaved-dialog"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="unsaved-zone"]')?.textContent?.trim()).toBe('Profil');
    expect(root.querySelector('[data-testid="unsaved-label"]')?.textContent).toContain(
      'changements de cette zone seront perdus',
    );
    expect(root.querySelector('[data-testid="unsaved-stay"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="unsaved-leave"]')).not.toBeNull();
  });

  it('désactive Quitter pendant un enregistrement', () => {
    registry.markDirty('Horaires');
    registry.setSaving(true);
    void registry.confirmLeave();
    fixture.detectChanges();

    const leave = rootLeave(fixture);
    expect(leave.disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('[data-testid="unsaved-label"]')?.textContent).toContain(
      'Enregistrement en cours',
    );
  });
});

function rootLeave(fixture: ComponentFixture<UnsavedChangesDialog>): HTMLButtonElement {
  return fixture.nativeElement.querySelector('[data-testid="unsaved-leave"]');
}
