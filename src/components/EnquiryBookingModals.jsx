import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, MessageCircle, CalendarCheck, Send } from 'lucide-react';
import { apiRequest, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { useLanguage } from '../context/LanguageContext';

export function EnquiryModal({ listing, onClose }) {
  const { user } = useAuth();
  const { t, tProvince, tDistrict } = useLanguage();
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
          <BrandLogo subtitle={t('directEnquiry')} to={null} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label={t('closeModal')}>
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 4px' }}>{listing.name || listing.transport_type || t('listingEnquiryFallback')}</h3>
        {[listing.town, listing.district, listing.province].filter(Boolean).length > 0 && (
          <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {[listing.town, listing.district ? tDistrict(listing.district) : '', listing.province ? tProvince(listing.province) : ''].filter(Boolean).join(', ')}
          </p>
        )}

        {saved ? (
          <div>
            <div className="alert alert-success">
              {t('enquirySavedMsgPrefix')}{saved.id} {t('enquirySavedMsgSuffix')}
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
                  <MessageCircle size={16} /> {t('openWhatsappPrefilled')}
                </a>
              )}
              {user && (
                <Link to="/dashboard/customer" className="btn btn-primary" onClick={onClose}>
                  {t('viewInCustomerDash')}
                </Link>
              )}
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('doneBtn')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-grid">
              <div className="field">
                <label>{t('fullNameRequired')}</label>
                <input
                  className="input"
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>{t('emailOptionalLabel')}</label>
                <input
                  type="email"
                  className="input"
                  placeholder={t('emailOptionalPlaceholder')}
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t('phoneRequiredLabel')}</label>
                <input
                  className="input"
                  placeholder={t('phonePlaceholder')}
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>{t('whatsappLabel')}</label>
                <input
                  className="input"
                  placeholder={t('phonePlaceholder')}
                  value={form.customer_whatsapp}
                  onChange={(e) => setForm({ ...form, customer_whatsapp: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t('preferredDateLabel')}</label>
                <input
                  type="date"
                  className="input"
                  value={form.preferred_date}
                  onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t('guestsLabel')}</label>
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
              <label>{t('messageRequiredLabel')}</label>
              <textarea
                className="textarea"
                placeholder={t('enquiryMsgPlaceholder')}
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
              {t('whatsappConsentEnquiry')}
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Send size={15} /> {submitting ? t('savingBtn') : t('submitEnquiryBtn')}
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
  const { t, tPrice } = useLanguage();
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
            <BrandLogo subtitle={t('bookingSignInSubtitle')} to={null} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label={t('closeModal')}>
              <X size={16} />
            </button>
          </div>
          <h3 style={{ marginTop: 0 }}>{t('bookingSignInTitle')}</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('bookingSignInDesc')}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to={`/login?next=/listing/${listing.id}`} className="btn btn-primary" onClick={onClose}>
              {t('navLogin')}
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
      setError(t('errCheckInRequired'));
      return;
    }
    if (form.check_in_date < todayIso) {
      setError(t('errCheckInPast'));
      return;
    }
    if (form.check_out_date && form.check_out_date < form.check_in_date) {
      setError(t('errCheckOutBeforeIn'));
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
          <BrandLogo subtitle={t('reservationRequest')} to={null} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label={t('closeModal')}>
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 4px' }}>{listing.name || listing.transport_type || t('reservationRequest')}</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--green-bright)', fontWeight: 700 }}>
          {tPrice(listing.price_lkr, listing.price_unit)}
        </p>

        {saved ? (
          <div>
            <div className="alert alert-success">
              {t('bookingConfirmedPrefix')}{saved.id} {t('bookingConfirmedSuffix')} {tPrice(saved.total_price_lkr)}.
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
                  <MessageCircle size={16} /> {t('messagePartnerWhatsapp')}
                </a>
              )}
              <Link to="/dashboard/customer" className="btn btn-primary" onClick={onClose}>
                {t('viewInCustomerDash')}
              </Link>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('closeBtn')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-grid">
              <div className="field">
                <label>{t('checkInRequiredLabel')}</label>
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
                <label>{t('checkOutLabel')}</label>
                <input
                  type="date"
                  className="input"
                  min={form.check_in_date || todayIso}
                  value={form.check_out_date}
                  onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t('guestsRequiredLabel')}</label>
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
                <label>{t('phoneWhatsappRequiredLabel')}</label>
                <input
                  className="input"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value, customer_whatsapp: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label>{t('specialRequestsLabel')}</label>
              <textarea
                className="textarea"
                placeholder={t('bookingNotesPlaceholder')}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {t('estimatedTotalLabel')} ({listing.category === 'hotels' || listing.category === 'transport' ? `${nights} ${t('nightsDaysUnit')}` : `${guestCount} ${t('guestsCountUnit')}`}
                {listing.is_deal && listing.deal_discount_percent > 0 ? ` • ${listing.deal_discount_percent}${t('dealAppliedSuffix')}` : ''})
              </span>
              <strong style={{ color: 'var(--green-bright)', fontSize: '1.05rem' }}>
                {tPrice(estimatedTotal)}
              </strong>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.whatsapp_consent}
                onChange={(e) => setForm({ ...form, whatsapp_consent: e.target.checked })}
              />
              {t('whatsappConsentBooking')}
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <CalendarCheck size={15} /> {submitting ? t('bookingSubmittingBtn') : t('confirmBookingBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
