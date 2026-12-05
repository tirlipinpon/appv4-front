import {
  emptyLearnPrefs,
  isAllowedLearnPath,
  learnPrefsStorageKey,
  parseLearnPrefs,
  preferredLearnLanding,
  readJwtSub,
  rememberLearnPath,
  rememberLearnToggle,
  serializeLearnPrefs,
} from './screen-preferences';

describe('learn screen-preferences (LEARN-80)', () => {
  it('keys storage by JWT sub under learn prefix (not admin)', () => {
    expect(learnPrefsStorageKey('child-9')).toBe('appv4.learn.prefs.child-9');
  });

  it('allowlists child routes including play question', () => {
    expect(isAllowedLearnPath('/home')).toBeTrue();
    expect(isAllowedLearnPath('/learn/12/play/99')).toBeTrue();
    expect(isAllowedLearnPath('/login')).toBeFalse();
    expect(isAllowedLearnPath('https://evil/home')).toBeFalse();
  });

  it('remembers allowlisted paths and drops others', () => {
    let prefs = emptyLearnPrefs();
    prefs = rememberLearnPath(prefs, '/learn/3/play/7');
    prefs = rememberLearnPath(prefs, '/login');
    expect(prefs.lastPath).toBe('/learn/3/play/7');
  });

  it('restores play URL and falls back to home', () => {
    expect(preferredLearnLanding('/learn/3/play/7')).toBe('/learn/3/play/7');
    expect(preferredLearnLanding('/admin')).toBe('/home');
    expect(preferredLearnLanding(null)).toBe('/home');
  });

  it('stores toggles and survives corrupt JSON', () => {
    let prefs = emptyLearnPrefs();
    prefs = rememberLearnToggle(prefs, 'profile.styles', true);
    expect(prefs.toggles['profile.styles']).toBeTrue();
    expect(parseLearnPrefs(serializeLearnPrefs(prefs)).toggles['profile.styles']).toBeTrue();
    expect(parseLearnPrefs('{bad').lastPath).toBe('/home');
  });

  it('reads JWT sub without inventing an id', () => {
    const body = btoa(JSON.stringify({ sub: 'akira-1', exp: 9_999_999_999 })).replace(/=+$/, '');
    expect(readJwtSub(`e30.${body}.sig`)).toBe('akira-1');
    expect(readJwtSub('not-a-jwt')).toBeNull();
  });
});
