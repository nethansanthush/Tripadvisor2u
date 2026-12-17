import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export function Footer() {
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
            <BrandLogo subtitle="Official Island Discovery Platform" />
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: 12 }}>
              Discover verified Sri Lankan hotels, regional restaurants, UNESCO heritage places,
              islandwide transport, and curated tours across all 9 provinces.
            </p>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>Explore Categories</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <Link to="/hotels">Hotels & Retreats</Link>
              <Link to="/restaurants">Restaurants</Link>
              <Link to="/things-to-do">Things to Do</Link>
              <Link to="/attractions">Attractions / Places</Link>
              <Link to="/transport">Transport & Fleet</Link>
              <Link to="/tours">Curated Tours</Link>
              <Link to="/deals">Special Deals</Link>
              <Link to="/marketplace">Marketplace & Shops</Link>
            </div>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>Portals & Partners</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <Link to="/search">Global Sri Lanka Search</Link>
              <Link to="/login">Customer & Partner Login</Link>
              <Link to="/register">Register Account</Link>
              <Link to="/dashboard/customer">Customer Dashboard</Link>
              <Link to="/dashboard/owner">Business Owner Dashboard</Link>
              <Link to="/admin">Admin Verification Portal</Link>
            </div>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>Admin & Support</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              <span><strong>Nilanpriya Dissanayaka</strong></span>
              <a href="mailto:nilan1616@gmail.com" style={{ color: 'var(--green-bright)' }}>nilan1616@gmail.com</a>
              <a href="tel:+94712336222">Call: +94712336222</a>
              <a href="https://wa.me/94775554515" target="_blank" rel="noopener noreferrer" style={{ color: '#15803d', fontWeight: 600 }}>
                WhatsApp: +94775554515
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
          <span>© 2026 A to Z Tour Guide • Sri Lankan Tourism Platform • atoztourguide.com</span>
          <span>Province → District → DS Division → Town/Area → Place Filtering</span>
        </div>
      </div>
    </footer>
  );
}
