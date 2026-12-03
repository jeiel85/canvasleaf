import type { Language } from '../i18n/translations';
import { safeStorage } from './BoardStorage';

const LANG_KEY = 'canvasleaf_lang';

/**
 * UI preferences kept in localStorage. Browsers that block site storage (for example
 * Chrome with cookies blocked, or a sandboxed iframe) throw on any localStorage access,
 * so every read and write is guarded and the app falls back to Korean for that visit.
 */
export const Preferences = {
  loadLanguage(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Language {
    try {
      return storage?.getItem(LANG_KEY) === 'en' ? 'en' : 'ko';
    } catch {
      return 'ko';
    }
  },

  /** False when the browser refused to store it; the choice still applies until reload. */
  saveLanguage(lang: Language, storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
    try {
      if (!storage) return false;
      storage.setItem(LANG_KEY, lang);
      return true;
    } catch {
      return false;
    }
  },
};
