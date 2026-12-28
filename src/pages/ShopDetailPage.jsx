import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Store, MapPin, Phone, Mail, Globe, MessageCircle } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, PRODUCT_CATEGORIES } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { ProductCard } from '../components/ProductCard';
import { ProductEnquiryModal } from '../components/ProductEnquiryModal';
import { useLanguage } from '../context/LanguageContext';

export function ShopDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, tProductCategory, tStatus, tProvince, tDistrict } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [favoriteProductIds, setFavoriteProductIds] = useState([]);
  const [enquiryProduct, setEnquiryProduct] = useState(null);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/marketplace/shops/${id}`)
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (data?.shop?.name) {
      document.title = `${data.shop.name} — Shop | A to Z Tour Guide`;
    }
  }, [data?.shop?.name]);

  useEffect(() => {
    if (!user) {
      setFavoriteProductIds([]);
      return;
    }
    apiRequest('/api/customer/favorites')
      .then((d) => setFavoriteProductIds(d.productIds || []))
      .catch(() => {});
  }, [user]);

  const handleToggleFavorite = async (productId, currentlyFav) => {
    if (!user) return;
    try {
      await apiRequest(`/api/customer/favorites/product/${productId}`, {
        method: currentlyFav ? 'DELETE' : 'POST',
      });
      setFavoriteProductIds((prev) =>
        currentlyFav ? prev.filter((pid) => pid !== productId) : [...prev, productId]
      );
    } catch {}
  };

  if (loading) return <div className="container section"><div className="panel">{t('loadingShopStorefront')}</div></div>;
  if (error || !data?.shop) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{t('shopUnavailableTitle')}</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {error || t('shopUnavailableDesc')}
          </p>
          <Link to="/marketplace" className="btn btn-primary btn-sm">{t('backToMarketplace')}</Link>
        </div>
      </div>
    );
  }

  const { shop, products = [] } = data;
  const filteredProducts = products
    .filter((p) => (category === 'all' ? true : p.category === category))
    .filter((p) => {
      if (!q.trim()) return true;
      const needle = q.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(needle) ||
        (p.description || '').toLowerCase().includes(needle) ||
        (p.category || '').toLowerCase().includes(needle)
      );
    })
    .map((p) => ({
      ...p,
      shop_name: shop.name,
      shop_town: shop.town,
      shop_district: shop.district,
      shop_province: shop.province,
      shop_whatsapp: shop.whatsapp_number,
    }));

  const waHref = buildWhatsAppUrl(
    shop.whatsapp_number,
    `Hello ${shop.name}, I am visiting your shop storefront on A to Z Tour Guide Marketplace.`
  );

  return (
    <div className="container section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <Link to="/marketplace" className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} /> {t('backToMarketplace')}
        </Link>
        <BrandLogo subtitle={t('verifiedShopStorefront')} to={null} />
      </div>

      {shop.status !== 'APPROVED' && (
        <div className="alert alert-error">
          {t('listingNotPublicNotice')} <strong>{tStatus(shop.status)}</strong>
        </div>
      )}

      <div className="panel" style={{ marginBottom: 24 }}>
        {shop.banner_image && (
          <div style={{ borderRadius: 12, overflow: 'hidden', maxHeight: 220, marginBottom: 16, background: 'var(--media-bg)' }}>
            <img src={assetUrl(shop.banner_image)} alt={shop.name} style={{ width: '100%', height: 220, objectFit: 'cover' }} />
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            {shop.logo_image && (
              <img
                src={assetUrl(shop.logo_image)}
                alt={shop.name}
                style={{ width: 72, height: 72, borderRadius: 14, objectFit: 'cover', border: '1px solid var(--border-strong)' }}
              />
            )}
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className="badge badge-green"><Store size={12} /> {tProductCategory(shop.category)}</span>
                {shop.is_featured && <span className="badge badge-amber">{t('featuredShopBadge')}</span>}
              </div>
              <h1 style={{ margin: 0, fontSize: '1.8rem' }}>{shop.name}</h1>
              {shop.tagline && <p style={{ margin: '4px 0 0', color: 'var(--green-bright)', fontWeight: 600 }}>{shop.tagline}</p>}
            </div>
          </div>

          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
            <MessageCircle size={16} /> {t('whatsappShopBtn')} ({shop.whatsapp_number})
          </a>
        </div>

        <p style={{ margin: '14px 0', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{shop.description}</p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          {(shop.town || shop.district || shop.province) && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={14} color="#34d399" />
              {[shop.address, shop.town, shop.district ? tDistrict(shop.district) : '', shop.province ? tProvince(shop.province) : ''].filter(Boolean).join(', ')}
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
              <Globe size={14} /> {shop.website_url}
            </a>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 20 }}>
        <div className="form-grid">
          <div className="field field-wide">
            <label>{t('searchProductsInPrefix')} {shop.name}</label>
            <input
              className="input"
              placeholder={t('searchProductsShopPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="field">
            <label>{t('marketCategoryLabel')}</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">{t('allCategories')}</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{tProductCategory(c)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="panel">
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>{t('noShopProductsMatch')}</p>
        </div>
      ) : (
        <div className="grid-cards">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onEnquire={setEnquiryProduct}
              isFavorite={favoriteProductIds.includes(product.id)}
              onToggleFavorite={user ? handleToggleFavorite : null}
            />
          ))}
        </div>
      )}

      {enquiryProduct && (
        <ProductEnquiryModal product={enquiryProduct} onClose={() => setEnquiryProduct(null)} />
      )}
    </div>
  );
}
