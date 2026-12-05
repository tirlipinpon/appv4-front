import { SpaceRoles } from '../auth/space-roles';
import type { AdminTokenSession } from '../auth/admin-token';
import { emptyAccountPrefs } from './screen-preferences.model';
import {
  isAllowedAdminPath,
  parseAccountPrefs,
  preferredLandingPath,
  rememberGamification,
  rememberPath,
  rememberShape,
  rememberSubjectId,
  rememberToggle,
  resolveShape,
  resolveSubjectId,
  screenPrefsStorageKey,
  serializeAccountPrefs,
} from './screen-preferences';

describe('screen-preferences (ADMIN-41)', () => {
  it('keys storage by JWT sub so accounts do not share prefs', () => {
    expect(screenPrefsStorageKey('user-1')).toBe('appv4.prefs.user-1');
    expect(screenPrefsStorageKey('user-2')).toBe('appv4.prefs.user-2');
  });

  it('allowlists only durable parent and teacher paths', () => {
    expect(isAllowedAdminPath('/parent/matieres', 'parent')).toBeTrue();
    expect(isAllowedAdminPath('/parent/suivis', 'parent')).toBeFalse();
    expect(isAllowedAdminPath('/teacher/questions', 'teacher')).toBeTrue();
    expect(isAllowedAdminPath('/teacher/eleves/9', 'teacher')).toBeFalse();
    expect(isAllowedAdminPath('https://evil.example/teacher', 'teacher')).toBeFalse();
  });

  it('remembers allowlisted paths per space and ignores the rest', () => {
    let prefs = emptyAccountPrefs();
    prefs = rememberPath(prefs, 'teacher', '/teacher/questions');
    prefs = rememberPath(prefs, 'teacher', '/teacher/eleves/9');
    prefs = rememberPath(prefs, 'parent', '/parent/matieres');

    expect(prefs.teacher.lastPath).toBe('/teacher/questions');
    expect(prefs.parent.lastPath).toBe('/parent/matieres');
  });

  it('restores remembered path after login when allowlisted, else space home', () => {
    const teacherSession: AdminTokenSession = {
      sub: 'tony',
      activeRole: SpaceRoles.teacher,
      roles: [SpaceRoles.teacher],
      pendingTeacher: false,
      admin: false,
    };
    expect(preferredLandingPath(teacherSession, '/teacher/questions')).toBe('/teacher/questions');
    expect(preferredLandingPath(teacherSession, '/teacher/eleves/9')).toBe('/teacher');
    expect(preferredLandingPath(teacherSession, null)).toBe('/teacher');
  });

  it('keeps auth special landings (select-role) over remembered paths', () => {
    const dual: AdminTokenSession = {
      sub: 'tony',
      activeRole: null,
      roles: [SpaceRoles.parent, SpaceRoles.teacher],
      pendingTeacher: false,
      admin: false,
    };
    expect(preferredLandingPath(dual, '/teacher/questions')).toBe('/select-role');
  });

  it('stores toggles without inventing missing keys', () => {
    let prefs = emptyAccountPrefs();
    prefs = rememberToggle(prefs, 'teacher', 'students.school-1', true);
    expect(prefs.teacher.toggles['students.school-1']).toBeTrue();
    expect(prefs.teacher.toggles['students.school-2']).toBeUndefined();
  });

  it('drops stale subject and shape ids against current API lists', () => {
    expect(resolveSubjectId(12, [12, 15])).toBe(12);
    expect(resolveSubjectId(99, [12, 15])).toBeNull();
    expect(resolveShape('MCQ', ['MCQ', 'TRUE_FALSE'])).toBe('MCQ');
    expect(resolveShape('GONE', ['MCQ'])).toBeNull();
  });

  it('round-trips JSON and ignores corrupt payloads', () => {
    let prefs = emptyAccountPrefs();
    prefs = rememberPath(prefs, 'teacher', '/teacher/ecoles');
    prefs = rememberSubjectId(prefs, 7);
    prefs = rememberShape(prefs, 'MCQ');
    prefs = rememberGamification(prefs, {
      maxAttempts: 2,
      difficulty: 'EASY',
      difficultyLabel: 'Facile',
      customizePoints: false,
      gamificationDisabled: false,
      points: [1, 1],
    });

    const raw = serializeAccountPrefs(prefs);
    const back = parseAccountPrefs(raw);
    expect(back.teacher.lastPath).toBe('/teacher/ecoles');
    expect(back.teacher.subjectId).toBe(7);
    expect(back.teacher.shape).toBe('MCQ');
    expect(back.teacher.gamification?.difficulty).toBe('EASY');

    expect(parseAccountPrefs('{not-json').teacher.lastPath).toBe('/teacher');
    expect(parseAccountPrefs(null).parent.lastPath).toBe('/parent');
  });
});
