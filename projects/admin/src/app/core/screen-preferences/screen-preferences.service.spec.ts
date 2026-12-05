import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { SpaceRoles } from '../auth/space-roles';
import { ScreenPreferencesService } from './screen-preferences.service';
import { screenPrefsStorageKey } from './screen-preferences';

describe('ScreenPreferencesService', () => {
  let auth: AuthService;
  let prefs: ScreenPreferencesService;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    });
    auth = TestBed.inject(AuthService);
    prefs = TestBed.inject(ScreenPreferencesService);
  });

  it('isolates localStorage by sub and restores landing', () => {
    auth.setToken(fakeToken({ sub: 'tony', activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] }));
    prefs.setTeacherSubjectId(42);
    localStorage.setItem(
      screenPrefsStorageKey('tony'),
      JSON.stringify({
        parent: { lastPath: '/parent', toggles: {}, subjectId: null, shape: null, gamification: null },
        teacher: {
          lastPath: '/teacher/questions',
          toggles: { 'q.school-1': true },
          subjectId: 42,
          shape: 'MCQ',
          gamification: null,
        },
      }),
    );

    expect(prefs.landingUrlForSession()).toBe('/teacher/questions');
    expect(prefs.isToggleOpen('teacher', 'q.school-1')).toBeTrue();
    expect(prefs.teacherSubjectId()).toBe(42);

    auth.setToken(fakeToken({ sub: 'test1', activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] }));
    expect(prefs.landingUrlForSession()).toBe('/teacher');
    expect(prefs.teacherSubjectId()).toBeNull();
  });

  it('survives localStorage throws without crashing', () => {
    auth.setToken(fakeToken({ sub: 'tony', activeRole: SpaceRoles.parent, roles: [SpaceRoles.parent] }));
    spyOn(localStorage, 'setItem').and.throwError('quota');
    expect(() => prefs.setToggle('parent', 'x', true)).not.toThrow();
    expect(prefs.landingUrlForSession()).toBe('/parent');
  });

  it('records space home when the active tab is clicked again', () => {
    auth.setToken(fakeToken({ sub: 'tony', activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] }));
    localStorage.setItem(
      screenPrefsStorageKey('tony'),
      JSON.stringify({
        parent: { lastPath: '/parent', toggles: {}, subjectId: null, shape: null, gamification: null },
        teacher: {
          lastPath: '/teacher/questions',
          toggles: {},
          subjectId: null,
          shape: null,
          gamification: null,
        },
      }),
    );
    expect(prefs.rememberSpaceHome(SpaceRoles.teacher)).toBe('/teacher');
    expect(prefs.landingUrlForSession()).toBe('/teacher');
  });

  it('tracks allowlisted navigations', async () => {
    auth.setToken(fakeToken({ sub: 'tony', activeRole: SpaceRoles.teacher, roles: [SpaceRoles.teacher] }));
    const router = TestBed.inject(Router);
    prefs.startTracking(router);
    await router.navigateByUrl('/teacher/matieres');
    expect(prefs.landingUrlForSession()).toBe('/teacher/matieres');
  });
});

function fakeToken(payload: object): string {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const body = btoa(JSON.stringify({ exp, ...payload })).replace(/=+$/, '');
  return `e30.${body}.sig`;
}
