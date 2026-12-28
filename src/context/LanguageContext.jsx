import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  UI_LANGUAGES,
  DEFAULT_UI_LANGUAGE,
  TRANSLATIONS,
  getTranslatedCategoryMeta,
  translateLookupValue,
  translateDsDivision,
  translateGsDivision,
  translateCountryName,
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
  tCat: (catKey) => getTranslatedCategoryMeta(catKey, DEFAULT_UI_LANGUAGE),
  tOption: (group, val) => val,
  tProvince: (val) => val,
  tDistrict: (val) => val,
  tDsDivision: (val) => val,
  tGsDivision: (val) => (typeof val === 'string' ? val : val?.name || ''),
  tCountryName: (val) => val || 'Sri Lanka',
  tSubCategory: (val) => val,
  tServiceLang: (val) => val,
  tStatus: (val) => val,
  tProductCategory: (val) => val,
  tAdType: (val) => val,
  tBusinessType: (val) => val,
  tPrice: (amount, unit = '') => (Number(amount || 0) <= 0 ? unit || 'Free Entry' : `LKR ${Number(amount || 0).toLocaleString('en-US')}${unit ? ` / ${unit}` : ''}`),
  tRs: (amount) => `Rs. ${Number(amount || 0).toLocaleString('en-US')}`,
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
    (catKey) => getTranslatedCategoryMeta(catKey, language),
    [language]
  );

  const tOption = useCallback(
    (group, rawValue) => translateLookupValue(group, rawValue, language),
    [language]
  );

  const tProvince = useCallback((val) => translateLookupValue('province', val, language), [language]);
  const tDistrict = useCallback((val) => translateLookupValue('district', val, language), [language]);
  const tDsDivision = useCallback((val) => translateDsDivision(val, language), [language]);
  const tGsDivision = useCallback((val) => translateGsDivision(val, language), [language]);
  const tCountryName = useCallback((val) => translateCountryName(val, language), [language]);
  const tSubCategory = useCallback((val) => translateLookupValue('subCategory', val, language), [language]);
  const tServiceLang = useCallback((val) => translateLookupValue('serviceLang', val, language), [language]);
  const tStatus = useCallback((val) => translateLookupValue('status', val, language), [language]);
  const tProductCategory = useCallback((val) => translateLookupValue('productCategory', val, language), [language]);
  const tAdType = useCallback((val) => translateLookupValue('adType', val, language), [language]);
  const tBusinessType = useCallback((val) => translateLookupValue('businessType', val, language), [language]);

  const tRs = useCallback(
    (amount) => `${t('currencyPrefix')} ${Number(amount || 0).toLocaleString('en-US')}`,
    [t]
  );

  const tPrice = useCallback(
    (amount, unit = '') => {
      const num = Number(amount || 0);
      const unitStr = unit ? translateLookupValue('unit', unit, language) : '';
      if (num <= 0) return unitStr || t('freeEntry');
      const formatted = `${t('currencyLkr')} ${num.toLocaleString('en-US')}`;
      return unitStr ? `${formatted} / ${unitStr}` : formatted;
    },
    [language, t]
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
        tOption,
        tProvince,
        tDistrict,
        tDsDivision,
        tGsDivision,
        tCountryName,
        tSubCategory,
        tServiceLang,
        tStatus,
        tProductCategory,
        tAdType,
        tBusinessType,
        tPrice,
        tRs,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
