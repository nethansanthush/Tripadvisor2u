import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, MessageCircle, Send } from 'lucide-react';
import { apiRequest, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { useLanguage } from '../context/LanguageContext';

export function ProductEnquiryModal({ product, onClose }) {
  const { user } = useAuth();
  const { t, tPrice } = useLanguage();
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_email: user?.email || '',
    customer_phone: user?.phone || '',
    customer_whatsapp: user?.whatsapp || user?.phone || '',
    whatsapp_consent: true,
    quantity_requested: 1,
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  const waPhone = product.whatsapp_number || product.shop_whatsapp;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest('/api/marketplace/enquiries', {
        method: 'POST',
        body: { ...form, product_id: product.id },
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
          <BrandLogo subtitle={t('marketplaceEnquirySub')} to={null} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label={t('closeModal')}>
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 4px' }}>{product.name}</h3>
        <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: 'var(--green-bright)', fontWeight: 700 }}>
          {tPrice(product.price_lkr, product.price_unit)} • {product.shop_name || t('verifiedSellerFallback')}
        </p>

        {saved ? (
          <div>
            <div className="alert alert-success">
              {t('productEnquirySavedPrefix')}{saved.id} {t('productEnquirySavedSuffix')}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href={buildWhatsAppUrl(
                  waPhone,
                  `Hello ${product.shop_name || 'Seller'}, I submitted Enquiry #${saved.id} on A to Z Tour Guide Marketplace for ${form.quantity_requested} x "${product.name}".`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
              >
                <MessageCircle size={16} /> {t('messageSellerWhatsapp')}
              </a>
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
                <label>{t('emailRequiredLabel')}</label>
                <input
                  type="email"
                  className="input"
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                  required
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
                <label>{t('quantityRequestedRequired')}</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={form.quantity_requested}
                  onChange={(e) => setForm({ ...form, quantity_requested: Math.max(1, Number(e.target.value || 1)) })}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label>{t('messageToSellerRequired')}</label>
              <textarea
                className="textarea"
                placeholder={t('productEnquiryMsgPlaceholder')}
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
              {t('whatsappConsentProductEnquiry')}
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Send size={15} /> {submitting ? t('sendingBtn') : t('submitEnquiryBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
