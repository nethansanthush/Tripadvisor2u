import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function LanguageSwitcher({ variant = 'desktop', onSelect }) {
  const { language, setLanguage, languages, currentLanguageMeta, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  function handleChoose(code) {
    setLanguage(code);
    setOpen(false);
    if (typeof onSelect === 'function') {
      onSelect(code);
    }
  }

  if (variant === 'mobile') {
    return (
      <div className="lang-switcher-mobile" data-testid="mobile-language-switcher">
        <div className="lang-switcher-mobile-label">
          <Globe size={15} />
          <span>{t('navLanguage')}</span>
        </div>
        <div className="lang-switcher-mobile-grid" role="group" aria-label={t('navLanguage')}>
          {languages.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                className={`lang-mobile-chip ${active ? 'active' : ''}`}
                onClick={() => handleChoose(item.code)}
                data-lang-option={item.code}
                aria-pressed={active}
              >
                <span className="lang-mobile-native">{item.nativeLabel}</span>
                {item.code !== 'en' && <span className="lang-mobile-en">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="lang-switcher-wrap" ref={wrapRef} data-testid="desktop-language-switcher">
      <button
        type="button"
        className="lang-switcher-btn"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('navLanguage')}
        data-testid="language-switcher-trigger"
      >
        <Globe size={15} />
        <span className="lang-switcher-current">{currentLanguageMeta.nativeLabel}</span>
        <ChevronDown size={14} className={`lang-switcher-chevron ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <div
          className="lang-switcher-dropdown"
          role="listbox"
          aria-label={t('navLanguage')}
          data-testid="language-switcher-menu"
        >
          {languages.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                className={`lang-switcher-option ${active ? 'active' : ''}`}
                onClick={() => handleChoose(item.code)}
                data-lang-option={item.code}
              >
                <span className="lang-switcher-option-text">
                  <span className="lang-switcher-option-native">{item.nativeLabel}</span>
                  <span className="lang-switcher-option-label">{item.label}</span>
                </span>
                {active && <Check size={15} className="lang-switcher-check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
