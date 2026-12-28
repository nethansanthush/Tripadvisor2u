import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, Search, User, LogOut, ShieldCheck, Building2, Bell, Check, CheckCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PwaInstallButton } from './PwaInstallControl';
import LanguageSwitcher from './LanguageSwitcher';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../lib/api';

const NAV_ITEMS = [
  { to: '/', labelKey: 'navHome' },
  { to: '/hotels', labelKey: 'navHotels' },
  { to: '/restaurants', labelKey: 'navRestaurants' },
  { to: '/things-to-do', labelKey: 'navThingsToDo' },
  { to: '/attractions', labelKey: 'navAttractions' },
  { to: '/transport', labelKey: 'navTransport' },
  { to: '/tours', labelKey: 'navTours' },
  { to: '/deals', labelKey: 'navDeals' },
  { to: '/marketplace', labelKey: 'navMarketplace' },
  { to: '/search', labelKey: 'navSearch' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifWrapRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'business_owner'
        ? '/dashboard/owner'
        : '/dashboard/customer';

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiRequest('/api/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    } catch {
      // Non-fatal background poll
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    if (!user) return undefined;
    const onFocus = () => loadNotifications();
    window.addEventListener('focus', onFocus);
    const timer = setInterval(loadNotifications, 30000);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(timer);
    };
  }, [user, loadNotifications]);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handleClickOutside = (e) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifOpen]);

  const markRead = async (id) => {
    try {
      const res = await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount(Number(res.unreadCount ?? 0));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {}
  };

  const handleNotificationClick = async (n) => {
    if (!n.is_read) {
      await markRead(n.id);
    }
    setNotifOpen(false);
    setOpen(false);
    navigate(n.link || dashboardPath);
  };

  const handleLogout = async () => {
    await logout();
    setNotifOpen(false);
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <BrandLogo />

        <nav className="nav-links" aria-label={t('navMainAria')}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>

        <div className="header-right-controls">
          <LanguageSwitcher variant="desktop" />
          <div className="header-actions desktop-only">
            <PwaInstallButton />
            <Link to="/search" className="btn btn-secondary btn-sm" aria-label={t('navQuickSearch')}>
              <Search size={15} />
            </Link>
            {user ? (
              <>
                <Link to={dashboardPath} className="btn btn-primary btn-sm">
                  {user.role === 'admin' ? <ShieldCheck size={15} /> : user.role === 'business_owner' ? <Building2 size={15} /> : <User size={15} />}
                  <span>
                    {user.role === 'admin'
                      ? t('navAdmin')
                      : user.role === 'business_owner'
                        ? t('navOwnerHub')
                        : t('navMyTrips')}
                  </span>
                </Link>
                <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                  <LogOut size={15} />
                  <span>{t('navLogout')}</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  {t('navLogin')}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  {t('navRegister')}
                </Link>
              </>
            )}
          </div>

          {user && (
            <div className="notif-wrap" ref={notifWrapRef}>
              <button
                type="button"
                className="btn btn-secondary btn-sm notif-bell-btn"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) loadNotifications();
                }}
                aria-label={`${t('navNotificationsAria')} (${unreadCount} ${t('navUnread')})`}
                aria-expanded={notifOpen}
              >
                <Bell size={16} />
                {unreadCount > 0 && <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="notif-dropdown" role="region" aria-label={t('navNotificationsAria')}>
                  <div className="notif-head">
                    <strong>{t('navNotifications')} {unreadCount > 0 ? `(${unreadCount})` : ''}</strong>
                    {unreadCount > 0 && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
                        <CheckCheck size={13} /> {t('navMarkAllRead')}
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="notif-empty">{t('navNotificationsEmpty')}</div>
                  ) : (
                    <div className="notif-list">
                      {notifications.map((n) => (
                        <div key={n.id} className={`notif-item ${n.is_read ? '' : 'unread'}`}>
                          <button
                            type="button"
                            className="notif-item-body"
                            onClick={() => handleNotificationClick(n)}
                          >
                            <div className="notif-item-title">
                              {!n.is_read && <span className="notif-dot" aria-hidden="true" />}
                              <span>{n.title}</span>
                            </div>
                            <div className="notif-item-msg">{n.message}</div>
                            <div className="notif-item-meta">{n.created_at}</div>
                          </button>
                          {!n.is_read && (
                            <button
                              type="button"
                              className="notif-mark-btn"
                              title={t('navMarkAsRead')}
                              aria-label={t('navMarkAsRead')}
                              onClick={(e) => {
                                e.stopPropagation();
                                markRead(n.id);
                              }}
                            >
                              <Check size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setOpen((v) => !v)}
            aria-label={t('navToggleMenu')}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
            <span>{t('navMenu')}</span>
          </button>
        </div>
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
            {t(item.labelKey)}
          </NavLink>
        ))}
        <LanguageSwitcher variant="mobile" onSelect={() => setOpen(false)} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <PwaInstallButton onInstalled={() => setOpen(false)} />
          {user ? (
            <>
              <Link to={dashboardPath} onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                {user.role === 'admin' ? t('navAdmin') : user.role === 'business_owner' ? t('navOwnerHub') : t('navMyTrips')}
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                {t('navLogout')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">
                {t('navLogin')}
              </Link>
              <Link to="/register" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
                {t('navRegister')}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
