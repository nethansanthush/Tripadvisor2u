import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Search, Car, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function MobileBottomNav() {
  const { user } = useAuth();
  const accountPath = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'business_owner'
        ? '/dashboard/owner'
        : '/dashboard/customer'
    : '/login';

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      <NavLink to="/" end className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}>
        <Home size={19} />
        <span>Home</span>
      </NavLink>
      <NavLink to="/search" className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}>
        <Search size={19} />
        <span>Search</span>
      </NavLink>
      <NavLink to="/transport" className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}>
        <Car size={19} />
        <span>Transport</span>
      </NavLink>
      <NavLink to="/deals" className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}>
        <Sparkles size={19} />
        <span>Deals</span>
      </NavLink>
      <NavLink to={accountPath} className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}>
        <User size={19} />
        <span>{user ? 'Account' : 'Login'}</span>
      </NavLink>
    </nav>
  );
}
