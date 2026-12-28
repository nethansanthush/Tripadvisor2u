import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Store, MapPin, Phone, Mail, Globe, MessageCircle, Send, Package, Heart, Truck } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { ProductCard } from '../components/ProductCard';
import { ProductEnquiryModal } from '../components/ProductEnquiryModal';
import { useLanguage } from '../context/LanguageContext';

export function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, tProductCategory, tStatus, tProvince, tDistrict, tPrice } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [enquiryProduct, setEnquiryProduct] = useState(null);

  const loadProduct = useCallback(() => {
    setLoading(true);
    apiRequest(`/api/marketplace/products/${id}`)
      .then((res) => {
        setData(res);
        setActiveImage(0);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    if (data?.product?.name) {
      document.title = `${data.product.name} — Marketplace | A to Z Tour Guide`;
    }
  }, [data?.product?.name]);

  useEffect(() => {
    if (!user) {
      setIsFavorite(false);
      return;
    }
    apiRequest('/api/customer/favorites')
      .then((d) => setIsFavorite((d.productIds || []).includes(Number(id))))
      .catch(() => {});
  }, [user, id]);

  const toggleFavorite = async () => {
    if (!user) return;
    try {
      await apiRequest(`/api/customer/favorites/product/${id}`, {
        method: isFavorite ? 'DELETE' : 'POST',
      });
      setIsFavorite((v) => !v);
    } catch {}
  };

  if (loading) return <div className="container section"><div className="panel">{t('loadingProductDetails')}</div></div>;
  if (error || !data?.product) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('productUnavailableTitle')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {error || t('productUnavailableDesc')}
          </p>
          <Link to="/marketplace" className="btn btn-primary btn-sm">{t('backToMarketplace')}</Link>
        </div>
      </div>
    );
  }

  const { product, shop, relatedProducts = [] } = data;
  const rawImages = product.images?.length ? product.images : ['/seed-images/ad-banner.svg'];
  const images = rawImages.map(assetUrl);
  const waPhone = product.whatsapp_number || shop?.whatsapp_number;
  const waHref = buildWhatsAppUrl(
    waPhone,
    `Hello ${shop?.name || 'Seller'}, I am interested in "${product.name}" (Product #${product.id}, ${formatLkr(product.price_lkr, product.price_unit)}) on A to Z Tour Guide Marketplace.`
  );

  return (
    <div className="container section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <Link to="/marketplace" className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} /> {t('backToMarketplace')}
        </Link>
        <BrandLogo subtitle={t('marketplaceProductSub')} to={null} />
      </div>

      {(product.status !== 'APPROVED' || shop?.status !== 'APPROVED') && (
        <div className="alert alert-error">
          {t('listingNotPublicNotice')} <strong>{tStatus(product.status)}</strong> / <strong>{tStatus(shop?.status)}</strong>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20, marginBottom: 24 }}>
        <div className="panel" style={{ padding: 14 }}>
          <div style={{ borderRadius: 14, overflow: 'hidden', height: 320, background: 'var(--media-bg)' }}>
            <img
              src={images[activeImage] || images[0]}
              alt={product.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          {images.length > 1 && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10, overflowX: 'auto' }}>
              {images.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  style={{
                    width: 84,
                    height: 56,
                    padding: 0,
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: activeImage === idx ? '2px solid var(--green-bright)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    background: 'var(--media-bg)',
                    flexShrink: 0,
                  }}
                >
                  <img src={img} alt={`${product.name} ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-green">{tProductCategory(product.category)}</span>
            <span className={`badge ${product.availability === 'Out of Stock' ? 'badge-rose' : product.availability === 'Limited Stock' ? 'badge-amber' : 'badge-green'}`}>
              {tStatus(product.availability)}
            </span>
            {product.is_featured && <span className="badge badge-amber">{t('featuredBadge')}</span>}
          </div>

          <h1 style={{ margin: 0, fontSize: '1.8rem', lineHeight: 1.15 }}>{product.name}</h1>

          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.65 }}>
            {product.description}
          </p>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{t('priceAndStock')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--green-bright)', marginTop: 2 }}>
              {tPrice(product.price_lkr, product.price_unit)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 6, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Package size={14} color="#059669" /> {t('quantityAvailable')}: <strong>{product.quantity}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Truck size={14} color="#059669" /> {product.pickup_or_delivery || t('defaultDeliveryText')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 'auto' }}>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
              <MessageCircle size={16} /> {t('contactSellerWhatsapp')} ({waPhone})
            </a>
            <button type="button" className="btn btn-primary" onClick={() => setEnquiryProduct(product)}>
              <Send size={16} /> {t('sendProductEnquiryBtn')}
            </button>
            {user && (
              <button
                type="button"
                className={`btn ${isFavorite ? 'btn-primary' : 'btn-secondary'}`}
                onClick={toggleFavorite}
              >
                <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
                {isFavorite ? t('savedPlace') : t('saveShort')}
              </button>
            )}
          </div>
        </div>
      </div>

      {shop && (
        <div className="panel" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              {shop.logo_image && (
                <img
                  src={assetUrl(shop.logo_image)}
                  alt={shop.name}
                  style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--border-strong)' }}
                />
              )}
              <div>
                <span className="badge badge-green" style={{ marginBottom: 4 }}>
                  <Store size={12} /> {t('sellerShopProfile')}
                </span>
                <h2 style={{ margin: '2px 0' }}>{shop.name}</h2>
                {shop.tagline && <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--green-bright)' }}>{shop.tagline}</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 6, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {(shop.town || shop.district || shop.province) && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={14} color="#34d399" />
                      {[shop.town, shop.district ? tDistrict(shop.district) : '', shop.province ? tProvince(shop.province) : ''].filter(Boolean).join(', ')}
                    </span>
                  )}
                  {shop.contact_phone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Phone size={14} color="#34d399" /> {shop.contact_phone}
                    </span>
                  )}
                  {shop.contact_email && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Mail size={14} color="#34d399" /> {shop.contact_email}
                    </span>
                  )}
                  {shop.website_url && (
                    <a
                      href={shop.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--green-bright)', textDecoration: 'underline' }}
                    >
                      <Globe size={14} /> {t('websiteLabel')}
                    </a>
                  )}
                </div>
              </div>
            </div>
            <Link to={`/marketplace/shop/${shop.id}`} className="btn btn-secondary">
              {t('visitShopStorefront')}
            </Link>
          </div>
        </div>
      )}

      {relatedProducts.length > 0 && (
        <section>
          <h2 className="section-title" style={{ marginBottom: 14 }}>{t('moreFromPrefix')} {shop?.name}</h2>
          <div className="grid-cards">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} onEnquire={setEnquiryProduct} />
            ))}
          </div>
        </section>
      )}

      {enquiryProduct && (
        <ProductEnquiryModal product={enquiryProduct} onClose={() => setEnquiryProduct(null)} />
      )}
    </div>
  );
}
