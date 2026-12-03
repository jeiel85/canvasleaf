import { describe, expect, it } from 'vitest';
import { Preferences } from './Preferences';

const blocked = {
  getItem: () => {
    throw new DOMException('Access is denied for this document.', 'SecurityError');
  },
  setItem: () => {
    throw new DOMException('Access is denied for this document.', 'SecurityError');
  },
};

describe('Preferences', () => {
  it('falls back to Korean instead of throwing when the browser blocks storage', () => {
    expect(Preferences.loadLanguage(blocked)).toBe('ko');
    expect(Preferences.loadLanguage(null)).toBe('ko');
  });

  it('reports a refused save instead of throwing', () => {
    expect(Preferences.saveLanguage('en', blocked)).toBe(false);
    expect(Preferences.saveLanguage('en', null)).toBe(false);
  });

  it('round-trips the saved language', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    expect(Preferences.loadLanguage(storage)).toBe('ko');
    expect(Preferences.saveLanguage('en', storage)).toBe(true);
    expect(Preferences.loadLanguage(storage)).toBe('en');
  });

  it('ignores unknown stored values', () => {
    expect(Preferences.loadLanguage({ getItem: () => 'fr' })).toBe('ko');
  });
});
