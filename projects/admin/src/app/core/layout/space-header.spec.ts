import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ActiveRoleService } from '../auth/active-role.service';
import { AuthService } from '../auth/auth.service';
import { SpaceRoles, type SpaceRole } from '../auth/space-roles';
import { SpaceHeader } from './space-header';
import { SpaceTrailNames } from './space-trail';

@Component({ template: '', standalone: true })
class BlankPage {}

const spacesUrl = 'http://localhost:8080/api/int/auth/spaces';
const accountUrl = 'http://localhost:8080/api/int/auth/me';

describe('SpaceHeader', () => {
  let fixture: ComponentFixture<SpaceHeader>;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SpaceHeader],
      providers: [
        provideRouter([
          { path: '', component: BlankPage },
          { path: 'login', component: BlankPage },
          { path: 'parent', component: BlankPage },
          { path: 'parent/enfants', component: BlankPage },
          { path: 'parent/profil', component: BlankPage },
          { path: 'parent/matieres', component: BlankPage },
          { path: 'parent/humeur', component: BlankPage },
          { path: 'parent/temps', component: BlankPage },
          { path: 'teacher', component: BlankPage },
          { path: 'teacher/profil', component: BlankPage },
          { path: 'teacher/eleves', component: BlankPage },
          { path: 'teacher/eleves/:childId', component: BlankPage },
          { path: 'teacher/questions', component: BlankPage },
          { path: 'teacher-pending', component: BlankPage },
          { path: 'admin/teacher-requests', component: BlankPage },
          { path: 'admin/humeurs', component: BlankPage },
          { path: 'admin/horaires', component: BlankPage },
          { path: 'admin/ia', component: BlankPage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(SpaceTrailNames).studentName.set(null);
    TestBed.inject(SpaceTrailNames).subjectName.set(null);
    sessionStorage.clear();
  });

  it('affiche le nom du parent ou du professeur connecté', async () => {
    await show({
      url: '/teacher/profil',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] },
    });

    const title: HTMLElement = fixture.nativeElement.querySelector('.who');
    expect(title.textContent?.trim()).toBe('Camille');
  });

  it('déconnecte et revient à la page de connexion', async () => {
    await show({ url: '/admin/teacher-requests', showSpaceActions: false });

    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    spyOn(auth, 'logout');
    spyOn(router, 'navigateByUrl');

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.logout');
    button.click();
    await Promise.resolve();

    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('laisse la file admin sans onglets parent ou professeur', async () => {
    await show({
      url: '/admin/teacher-requests',
      showSpaceActions: false,
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent, SpaceRoles.teacher, 'admin'] },
    });

    const text = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelector('app-role-switch')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-space-access')).toBeNull();
    expect(fixture.nativeElement.querySelector('.subnav')).toBeNull();
    expect(text).toContain('Déconnexion');
    expect(text).not.toContain('Parent');
    expect(text).not.toContain('Professeur');
    expect(text).not.toContain('Administration');
  });

  it('montre Demandes professeur, Parents, Humeurs, IA et Horaires au parent qui est admin', async () => {
    await show({
      url: '/parent',
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent, 'admin'] },
    });

    const adminLinks = Array.from(
      fixture.nativeElement.querySelectorAll('app-admin-section-nav a'),
    ) as HTMLAnchorElement[];
    expect(adminLinks.map((link) => link.textContent?.trim())).toEqual([
      'Demandes professeur',
      'Parents',
      'Humeurs',
      'IA',
      'Horaires',
    ]);
    expect(adminLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/admin/teacher-requests',
      '/admin/parents',
      '/admin/humeurs',
      '/admin/ia',
      '/admin/horaires',
    ]);
  });

  it('marque l’onglet et la page professeur, sans entrée Administration', async () => {
    await show({
      url: '/teacher/profil',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.parent, SpaceRoles.teacher] },
    });

    const name: HTMLElement = fixture.nativeElement.querySelector('.who');
    const switcher: HTMLElement = fixture.nativeElement.querySelector('.identity app-role-switch');
    expect(switcher).not.toBeNull();
    expect(name.compareDocumentPosition(switcher) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(getComputedStyle(fixture.nativeElement.querySelector('.spaces')).display).toBe('none');

    const tabs = tabButtons();
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Parent', 'Professeur']);
    expect(tabs[0].getAttribute('aria-current')).toBeNull();
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
    expect(tabs[1].classList).toContain('is-current');

    const links = menuLinks();
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Accueil',
      'Profil',
      'Écoles',
      'Élèves',
      'Matières',
      'Questions',
    ]);
    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBe('page');
    expect(fixture.nativeElement.textContent).not.toContain('Administration');
    expect(fixture.nativeElement.textContent).not.toContain('Passer en');
    expect(fixture.nativeElement.textContent).not.toContain('Espace professeur');
  });

  it('ouvre l’accueil de l’onglet déjà choisi sans changer d’espace', async () => {
    await show({
      url: '/teacher/profil',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.parent, SpaceRoles.teacher] },
    });
    const roles = TestBed.inject(ActiveRoleService);
    spyOn(roles, 'switchTo');

    tabButtons()[1].click();
    await fixture.whenStable();

    expect(roles.switchTo).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/teacher');
  });

  it('change d’espace au clic de l’autre onglet puis ouvre son accueil', async () => {
    await show({
      url: '/teacher/profil',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.parent, SpaceRoles.teacher] },
    });
    const auth = TestBed.inject(AuthService);
    const roles = TestBed.inject(ActiveRoleService);
    spyOn(roles, 'switchTo').and.callFake((role: SpaceRole) => {
      auth.setToken(
        fakeToken({ activeRole: role, roles: [SpaceRoles.parent, SpaceRoles.teacher] }),
      );
      return of(undefined);
    });

    tabButtons()[0].click();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(roles.switchTo).toHaveBeenCalledOnceWith(SpaceRoles.parent);
    expect(TestBed.inject(Router).url).toBe('/parent');
    expect(menuLinks().map((link) => link.textContent?.trim())).toEqual([
      'Accueil',
      'Enfants',
      'Profil',
      'Matières',
      'Humeur',
      'Temps',
      'Suivi',
    ]);
    expect(menuLinks()[0].getAttribute('aria-current')).toBe('page');
  });

  it('ne montre que l’onglet du seul rôle accordé', async () => {
    await show({
      url: '/parent',
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent] },
      spaces: { roles: [SpaceRoles.parent], teacherRequest: 'none' },
    });

    expect(tabButtons().map((tab) => tab.textContent?.trim())).toEqual(['Parent']);
    expect(menuLinks().map((link) => link.textContent?.trim())).toEqual([
      'Accueil',
      'Enfants',
      'Profil',
      'Matières',
      'Humeur',
      'Temps',
      'Suivi',
    ]);
    const action: HTMLButtonElement = fixture.nativeElement.querySelector('.space-action');
    expect(action.textContent?.trim()).toBe("Demander l'espace professeur");
    expect(action.closest('.subnav')).toBeNull();
    expect(getComputedStyle(action.closest('.spaces') as HTMLElement).display).not.toBe('none');
    expect(fixture.nativeElement.textContent).not.toContain('Professeur');
    expect(fixture.nativeElement.textContent).not.toContain('Passer en');
  });

  it('montre Parent puis Temps, et seul Parent est un lien', async () => {
    await show({
      url: '/parent/temps',
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent] },
    });

    const crumbs = trailCrumbs();
    expect(crumbs.map((crumb) => crumb.text)).toEqual(['Parent', 'Temps']);
    expect(crumbs[0].href).toBe('/parent');
    expect(crumbs[1].href).toBeNull();
  });

  it('montre Professeur puis Élèves puis le nom déjà connu', async () => {
    await show({
      url: '/teacher/eleves/1',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] },
      studentName: 'Léa Martin',
    });

    const crumbs = trailCrumbs();
    expect(crumbs.map((crumb) => crumb.text)).toEqual(['Professeur', 'Élèves', 'Léa Martin']);
    expect(crumbs[0].href).toBe('/teacher');
    expect(crumbs[1].href).toBe('/teacher/eleves');
    expect(crumbs[2].href).toBeNull();
  });

  it('montre la matière ouverte après Questions', async () => {
    await show({
      url: '/teacher/questions',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] },
      subjectName: 'Mathématiques',
    });

    const crumbs = trailCrumbs();
    expect(crumbs.map((crumb) => crumb.text)).toEqual(['Professeur', 'Questions', 'Mathématiques']);
    expect(crumbs[0].href).toBe('/teacher');
    expect(crumbs[1].href).toBe('/teacher/questions');
    expect(crumbs[2].href).toBeNull();
  });

  it('omet le nom de l’élève tant qu’il n’est pas là', async () => {
    await show({
      url: '/teacher/eleves/1',
      token: { activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] },
    });

    const crumbs = trailCrumbs();
    expect(crumbs.map((crumb) => crumb.text)).toEqual(['Professeur', 'Élèves']);
    expect(crumbs[0].href).toBe('/teacher');
    expect(crumbs[1].href).toBe('/teacher/eleves');
  });

  it('garde le menu parent et la rangée admin sur Humeurs, sans fil', async () => {
    await show({
      url: '/admin/humeurs',
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent, 'admin'] },
    });

    const spaceLinks = Array.from(
      fixture.nativeElement.querySelectorAll('[data-testid="space-nav"] a'),
    ) as HTMLAnchorElement[];
    expect(spaceLinks.map((link) => link.textContent?.trim())).toEqual([
      'Accueil',
      'Enfants',
      'Profil',
      'Matières',
      'Humeur',
      'Temps',
      'Suivi',
    ]);
    const adminLinks = Array.from(
      fixture.nativeElement.querySelectorAll('app-admin-section-nav a'),
    ) as HTMLAnchorElement[];
    expect(adminLinks.map((link) => link.textContent?.trim())).toEqual([
      'Demandes professeur',
      'Parents',
      'Humeurs',
      'IA',
      'Horaires',
    ]);
    expect(trailCrumbs()).toEqual([]);
  });

  it('ne marque aucune page du sous-menu hors des adresses parent et professeur', async () => {
    await show({
      url: '/',
      token: { activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent] },
      spaces: { roles: [SpaceRoles.parent], teacherRequest: 'none' },
    });

    expect(tabButtons()[0].getAttribute('aria-current')).toBe('page');
    expect(menuLinks().every((link) => link.getAttribute('aria-current') === null)).toBeTrue();
  });

  async function show(options: {
    url: string;
    token?: object;
    showSpaceActions?: boolean;
    spaces?: object;
    studentName?: string;
    subjectName?: string;
  }): Promise<void> {
    const auth = TestBed.inject(AuthService);
    auth.logout();
    if (options.token) {
      auth.setToken(fakeToken(options.token));
    }
    await TestBed.inject(Router).navigateByUrl(options.url);
    if (options.studentName != null) {
      TestBed.inject(SpaceTrailNames).studentName.set(options.studentName);
    }
    if (options.subjectName != null) {
      TestBed.inject(SpaceTrailNames).subjectName.set(options.subjectName);
    }
    fixture = TestBed.createComponent(SpaceHeader);
    if (options.showSpaceActions === false) {
      fixture.componentRef.setInput('showSpaceActions', false);
    }
    fixture.detectChanges();
    http.expectOne(accountUrl).flush({ displayName: 'Camille' });
    if (options.showSpaceActions === false) {
      fixture.detectChanges();
      return;
    }
    const roles =
      options.spaces ??
      ({
        roles: rolesOf(options.token),
        teacherRequest: 'none',
      } as object);
    http.expectOne(spacesUrl).flush(roles);
    fixture.detectChanges();
  }

  function tabButtons(): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.tab'));
  }

  function menuLinks(): HTMLAnchorElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.subnav a'));
  }

  function trailCrumbs(): { text: string; href: string | null }[] {
    const trail: HTMLElement | null = fixture.nativeElement.querySelector('[data-testid="trail"]');
    if (trail == null) {
      return [];
    }
    return Array.from(trail.querySelectorAll('a, span[data-testid^="trail-"]')).map((node) => ({
      text: node.textContent?.trim() ?? '',
      href: node instanceof HTMLAnchorElement ? node.getAttribute('href') : null,
    }));
  }
});

function rolesOf(token: object | undefined): string[] {
  if (!token || !('roles' in token) || !Array.isArray(token.roles)) {
    return [];
  }
  return token.roles.filter((role) => role === SpaceRoles.parent || role === SpaceRoles.teacher);
}

function fakeToken(payload: object): string {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const body = btoa(JSON.stringify({ exp, ...payload })).replace(/=+$/, '');
  return `e30.${body}.sig`;
}
