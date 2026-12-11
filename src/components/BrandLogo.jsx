import React from 'react';
import { Link } from 'react-router-dom';
import { assetUrl } from '../lib/api';

export function BrandLogo({ size = 'md', subtitle = 'Sri Lanka Tourism', to = '/' }) {
  const content = (
    <div className="brand-lockup">
      <div className={`brand-logo-frame ${size === 'lg' ? 'lg' : ''}`}>
        <img
          src={assetUrl('/assets/brand-logo.jpg')}
          alt="Tripadvisor 2U Official Logo"
          className="brand-logo-img"
        />
      </div>
      <div className="brand-text-wrap">
        <span className="brand-title">Tripadvisor 2U</span>
        <span className="brand-sub">{subtitle}</span>
      </div>
    </div>
  );

  if (!to) return content;
  return <Link to={to}>{content}</Link>;
}
