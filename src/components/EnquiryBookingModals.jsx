import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, MessageCircle, CalendarCheck, Send } from 'lucide-react';
import { apiRequest, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export function EnquiryModal({ listing, onClose }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
    customer_whatsapp: user?.whatsapp || user?.phone || '',
    whatsapp_consent: true,
    preferred_date: '',
    guests: 2,
    subject: `Enquiry for ${listing.name}`,
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest('/api/enquiries', {
        method: 'POST',
        body: { ...form, listing_id: listing.id },
      });
      setSaved(res.enquiry);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <BrandLogo subtitle="Direct Enquiry" to={null} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 4px' }}>{listing.name || listing.transport_type || 'Listing Enquiry'}</h3>
        {[listing.town, listing.district, listing.province].filter(Boolean).length > 0 && (
          <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {[listing.town, listing.district, listing.province].filter(Boolean).join(', ')}
          </p>
        )}

        {saved ? (
          <div>
            <div className="alert alert-success">
              Enquiry #{saved.id} saved to database! Our team and the partner can review your request,
              and you can track it in your Customer Dashboard.
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {listing.whatsapp_number && (
                <a
                  href={buildWhatsAppUrl(
                    listing.whatsapp_number,
                    `Hello ${listing.name || 'Partner'}, I submitted Enquiry #${saved.id} on A to Z Tour Guide for ${form.preferred_date || 'upcoming dates'}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp"
                >
                  <MessageCircle size={16} /> Open WhatsApp Pre-filled Message
                </a>
              )}
              {user && (
                <Link to="/dashboard/customer" className="btn btn-primary" onClick={onClose}>
                  View in Customer Dashboard
                </Link>
              )}
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-grid">
              <div className="field">
                <label>Full Name *</label>
                <input
                  className="input"
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Email (Optional)</label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.lk (optional)"
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Phone Number *</label>
                <input
                  className="input"
                  placeholder="+94 77 123 4567"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>WhatsApp Number</label>
                <input
                  className="input"
                  placeholder="+94 77 123 4567"
                  value={form.customer_whatsapp}
                  onChange={(e) => setForm({ ...form, customer_whatsapp: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Preferred Date</label>
                <input
                  type="date"
                  className="input"
                  value={form.preferred_date}
                  onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Guests</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="field">
              <label>Message *</label>
              <textarea
                className="textarea"
                placeholder="Ask about availability, airport pickup, custom itinerary, or pricing..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.whatsapp_consent}
                onChange={(e) => setForm({ ...form, whatsapp_consent: e.target.checked })}
              />
              I give permission to contact me via WhatsApp regarding this enquiry.
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Send size={15} /> {submitting ? 'Saving...' : 'Submit Enquiry'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function BookingModal({ listing, onClose }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
    customer_whatsapp: user?.whatsapp || user?.phone || '',
    whatsapp_consent: true,
    check_in_date: '',
    check_out_date: '',
    guests: 2,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  if (!user) {
    return (
      <div className="modal-backdrop" role="dialog" aria-modal="true">
        <div className="modal-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <BrandLogo subtitle="Booking Sign-In" to={null} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <h3 style={{ marginTop: 0 }}>Sign in to save your booking</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Customer accounts persist your bookings in your Customer Dashboard so you never lose reservation details.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to={`/login?next=/listing/${listing.id}`} className="btn btn-primary" onClick={onClose}>
              Login
            </Link>
            <Link to={`/register?next=/listing/${listing.id}`} className="btn btn-secondary" onClick={onClose}>
              Create Customer Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const guestCount = Math.max(1, Number(form.guests || 1));
  let nights = 1;
  if (form.check_in_date && form.check_out_date) {
    const d1 = new Date(`${form.check_in_date}T00:00:00Z`);
    const d2 = new Date(`${form.check_out_date}T00:00:00Z`);
    const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    if (diff > 0) nights = diff;
  }
  const baseUnit = Number(listing.price_lkr || 0);
  const multiplier = listing.category === 'hotels' || listing.category === 'transport' ? nights : guestCount;
  const discountFactor =
    listing.is_deal && listing.deal_discount_percent > 0 ? 1 - listing.deal_discount_percent / 100 : 1;
  const estimatedTotal = Math.round(baseUnit * multiplier * discountFactor);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.check_in_date) {
      setError('Check-in / start date is required.');
      return;
    }
    if (form.check_in_date < todayIso) {
      setError('Check-in / start date cannot be in the past.');
      return;
    }
    if (form.check_out_date && form.check_out_date < form.check_in_date) {
      setError('Check-out / end date cannot be earlier than check-in date.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/bookings', {
        method: 'POST',
        body: { ...form, listing_id: listing.id },
      });
      setSaved(res.booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <BrandLogo subtitle="Reservation Request" to={null} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 4px' }}>{listing.name || listing.transport_type || 'Reservation Request'}</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--green-bright)', fontWeight: 700 }}>
          {formatLkr(listing.price_lkr, listing.price_unit)}
        </p>

        {saved ? (
          <div>
            <div className="alert alert-success">
              Booking #{saved.id} confirmed & saved! Total: {formatLkr(saved.total_price_lkr)}.
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {listing.whatsapp_number && (
                <a
                  href={buildWhatsAppUrl(
                    listing.whatsapp_number,
                    `Hello ${listing.name || 'Partner'}, I confirmed Booking #${saved.id} on A to Z Tour Guide (${saved.check_in_date}${saved.check_out_date ? ` to ${saved.check_out_date}` : ''}, ${saved.guests} guest(s), Total ${formatLkr(saved.total_price_lkr)}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp"
                >
                  <MessageCircle size={16} /> Message Partner on WhatsApp
                </a>
              )}
              <Link to="/dashboard/customer" className="btn btn-primary" onClick={onClose}>
                View in Customer Dashboard
              </Link>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-grid">
              <div className="field">
                <label>Start / Check-in Date *</label>
                <input
                  type="date"
                  className="input"
                  min={todayIso}
                  value={form.check_in_date}
                  onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>End / Check-out Date</label>
                <input
                  type="date"
                  className="input"
                  min={form.check_in_date || todayIso}
                  value={form.check_out_date}
                  onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Guests *</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="field">
                <label>Phone / WhatsApp *</label>
                <input
                  className="input"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value, customer_whatsapp: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label>Special Requests</label>
              <textarea
                className="textarea"
                placeholder="Flight arrival number, dietary preferences, pickup spot..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: '#06140c', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Estimated Total ({listing.category === 'hotels' || listing.category === 'transport' ? `${nights} night(s)/day(s)` : `${guestCount} guest(s)`}
                {listing.is_deal && listing.deal_discount_percent > 0 ? ` • ${listing.deal_discount_percent}% Deal Applied` : ''})
              </span>
              <strong style={{ color: 'var(--green-bright)', fontSize: '1.05rem' }}>
                {formatLkr(estimatedTotal)}
              </strong>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.whatsapp_consent}
                onChange={(e) => setForm({ ...form, whatsapp_consent: e.target.checked })}
              />
              I give permission to contact me via WhatsApp regarding this booking.
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <CalendarCheck size={15} /> {submitting ? 'Booking...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
