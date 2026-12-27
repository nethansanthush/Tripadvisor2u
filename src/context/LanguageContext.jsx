import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  UI_LANGUAGES,
  DEFAULT_UI_LANGUAGE,
  TRANSLATIONS,
  getTranslatedCategoryMeta,
} from '../i18n/translations';

export const UI_LANGUAGE_STORAGE_KEY = 'atoz_ui_language';

const VALID_LANGUAGE_CODES = new Set(UI_LANGUAGES.map((l) => l.code));

function readStoredLanguage() {
  if (typeof window === 'undefined') return DEFAULT_UI_LANGUAGE;
  try {
    const saved = String(window.localStorage.getItem(UI_LANGUAGE_STORAGE_KEY) || '').trim().toLowerCase();
    if (VALID_LANGUAGE_CODES.has(saved)) return saved;
  } catch {
    // Ignore localStorage access errors cleanly.
  }
  return DEFAULT_UI_LANGUAGE;
}

function applyDocumentDirection(langCode) {
  if (typeof document === 'undefined') return;
  const meta = UI_LANGUAGES.find((l) => l.code === langCode) || UI_LANGUAGES[1];
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;
}

const LanguageContext = createContext({
  language: DEFAULT_UI_LANGUAGE,
  setLanguage: () => {},
  languages: UI_LANGUAGES,
  currentLanguageMeta: UI_LANGUAGES[1],
  isRtl: false,
  dir: 'ltr',
  t: (key) => TRANSLATIONS.en[key] || key,
  tCat: (catKey) => getTranslatedCategoryMeta(DEFAULT_UI_LANGUAGE, catKey),
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const initial = readStoredLanguage();
    applyDocumentDirection(initial);
    return initial;
  });

  useEffect(() => {
    applyDocumentDirection(language);
    try {
      window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage quota/privacy mode errors cleanly.
    }
  }, [language]);

  const setLanguage = useCallback((nextCode) => {
    const normalized = String(nextCode || '').trim().toLowerCase();
    if (!VALID_LANGUAGE_CODES.has(normalized)) return;
    applyDocumentDirection(normalized);
    setLanguageState(normalized);
  }, []);

  const currentLanguageMeta = UI_LANGUAGES.find((l) => l.code === language) || UI_LANGUAGES[1];
  const isRtl = currentLanguageMeta.dir === 'rtl';

  const t = useCallback(
    (key) => {
      const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
      if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
      if (Object.prototype.hasOwnProperty.call(TRANSLATIONS.en, key)) return TRANSLATIONS.en[key];
      return key;
    },
    [language]
  );

  const tCat = useCallback(
    (catKey) => getTranslatedCategoryMeta(language, catKey),
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        languages: UI_LANGUAGES,
        currentLanguageMeta,
        isRtl,
        dir: currentLanguageMeta.dir,
        t,
        tCat,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
