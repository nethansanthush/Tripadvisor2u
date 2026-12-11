import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Send, MessageCircle } from 'lucide-react';
import { apiRequest, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export function CustomerDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [activity, setActivity] = useState({ bookings: [], enquiries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    apiRequest('/api/customer/activity')
      .then((data) => setActivity(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) return <div className="container section"><div className="panel">Checking session...</div></div>;
  if (!user) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Login Required</h2>
          <p style={{ color: 'var(--text-muted)' }}>Please sign in to access your Customer Dashboard.</p>
          <Link to="/login?next=/dashboard/customer" className="btn btn-primary btn-sm">Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle="Customer Dashboard" to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0 }}>Welcome, {user.name}</h1>
            <p className="section-sub">{user.email} • Saved Bookings & Enquiries (SQLite Persisted)</p>
          </div>
        </div>
        <Link to="/search" className="btn btn-primary btn-sm">Browse Sri Lanka</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="panel">Loading your activity...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="panel">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarCheck size={19} color="#34d399" /> My Bookings ({activity.bookings.length})
            </h2>
            {activity.bookings.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No bookings yet. Explore Hotels, Transport, or Tours to book.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Listing</th>
                      <th>Location</th>
                      <th>Dates</th>
                      <th>Guests</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.bookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <Link to={`/listing/${b.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                            {b.listing_name}
                          </Link>
                        </td>
                        <td>{b.town}, {b.district}</td>
                        <td>{b.check_in_date}{b.check_out_date ? ` → ${b.check_out_date}` : ''}</td>
                        <td>{b.guests}</td>
                        <td>{formatLkr(b.total_price_lkr)}</td>
                        <td><span className="badge badge-green">{b.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Send size={19} color="#34d399" /> My Enquiries ({activity.enquiries.length})
            </h2>
            {activity.enquiries.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No enquiries submitted yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Listing</th>
                      <th>Message</th>
                      <th>Preferred Date</th>
                      <th>WhatsApp Consent</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.enquiries.map((e) => (
                      <tr key={e.id}>
                        <td>
                          <Link to={`/listing/${e.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                            {e.listing_name}
                          </Link>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{e.town}, {e.district}</div>
                        </td>
                        <td style={{ maxWidth: 300 }}>{e.message}</td>
                        <td>{e.preferred_date || 'Flexible'}</td>
                        <td>{e.whatsapp_consent ? 'Yes' : 'No'}</td>
                        <td><span className="badge badge-green">{e.status}</span></td>
                        <td>
                          <a
                            href={buildWhatsAppUrl(e.whatsapp_number, `Hi ${e.listing_name}, following up on Enquiry #${e.id}.`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-whatsapp btn-sm"
                          >
                            <MessageCircle size={13} /> WhatsApp
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
