import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useLanguage } from '../context/LanguageContext';

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="footer">
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          <div>
            <BrandLogo subtitle={t('footerBrandSubtitle')} />
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: 12 }}>
              {t('footerDesc')}
            </p>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>{t('footerExplore')}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <Link to="/hotels">{t('navHotels')}</Link>
              <Link to="/restaurants">{t('navRestaurants')}</Link>
              <Link to="/things-to-do">{t('navThingsToDo')}</Link>
              <Link to="/attractions">{t('navAttractions')}</Link>
              <Link to="/transport">{t('navTransport')}</Link>
              <Link to="/tours">{t('navTours')}</Link>
              <Link to="/deals">{t('navDeals')}</Link>
              <Link to="/marketplace">{t('navMarketplace')}</Link>
            </div>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>{t('footerPortals')}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <Link to="/search">{t('searchBadge')}</Link>
              <Link to="/login">{t('navLogin')}</Link>
              <Link to="/register">{t('navRegister')}</Link>
              <Link to="/dashboard/customer">{t('navMyTrips')}</Link>
              <Link to="/dashboard/owner">{t('navOwnerHub')}</Link>
              <Link to="/admin">{t('navAdmin')}</Link>
            </div>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>{t('footerSupport')}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <span><strong>Nilanpriya Dissanayaka</strong></span>
              <a href="mailto:atozgroup.lk@gmail.com" style={{ color: 'var(--green-bright)' }}>atozgroup.lk@gmail.com</a>
              <a href="tel:+94712336222">{t('footerCall')}: +94712336222</a>
              <a href="https://wa.me/94775554515" target="_blank" rel="noopener noreferrer" style={{ color: '#15803d', fontWeight: 600 }}>
                {t('whatsapp')}: +94775554515
              </a>
            </div>
          </div>
        </div>
        <div
          style={{
            marginTop: 28,
            paddingTop: 18,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>{t('footerRights')}</span>
          <span>{t('footerHierarchy')}</span>
        </div>
      </div>
    </footer>
  );
}
