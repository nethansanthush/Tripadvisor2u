import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Search, User, LogOut, ShieldCheck, Building2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/hotels', label: 'Hotels' },
  { to: '/restaurants', label: 'Restaurants' },
  { to: '/things-to-do', label: 'Things to Do' },
  { to: '/attractions', label: 'Attractions / Places' },
  { to: '/transport', label: 'Transport' },
  { to: '/tours', label: 'Tours' },
  { to: '/deals', label: 'Deals' },
  { to: '/search', label: 'Search' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'business_owner'
        ? '/dashboard/owner'
        : '/dashboard/customer';

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <BrandLogo />

        <nav className="nav-links" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions desktop-only">
          <Link to="/search" className="btn btn-secondary btn-sm" aria-label="Quick search">
            <Search size={15} />
          </Link>
          {user ? (
            <>
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                {user.role === 'admin' ? <ShieldCheck size={15} /> : user.role === 'business_owner' ? <Building2 size={15} /> : <User size={15} />}
                <span>
                  {user.role === 'admin'
                    ? 'Admin'
                    : user.role === 'business_owner'
                      ? 'Owner Hub'
                      : 'My Trips'}
                </span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle mobile menu"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
          <span>Menu</span>
        </button>
      </div>

      <div className={`mobile-drawer ${open ? 'open' : ''}`}>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          {user ? (
            <>
              <Link to={dashboardPath} onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                Dashboard ({user.role.replace('_', ' ')})
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">
                Login
              </Link>
              <Link to="/register" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
