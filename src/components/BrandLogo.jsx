import React from 'react';
import { Link } from 'react-router-dom';
import { assetUrl } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

export function BrandLogo({ size = 'md', subtitle, to = '/' }) {
  const { t } = useLanguage();
  const resolvedSubtitle = subtitle || t('brandSubtitle');
  const content = (
    <div className="brand-lockup">
      <div className={`brand-logo-frame ${size === 'lg' ? 'lg' : ''}`}>
        <img
          src={assetUrl('/assets/atoz-tour-guide-logo.jpg')}
          alt="A to Z Tour Guide Official Logo"
          className="brand-logo-img"
        />
      </div>
      <div className="brand-text-wrap">
        <span className="brand-title">A to Z Tour Guide</span>
        <span className="brand-sub">{resolvedSubtitle}</span>
      </div>
    </div>
  );

  if (!to) return content;
  return <Link to={to}>{content}</Link>;
}
