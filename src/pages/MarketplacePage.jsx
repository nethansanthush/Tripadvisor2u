import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Store, ShoppingBag, Search, MapPin, MessageCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, PRODUCT_CATEGORIES, PRODUCT_AVAILABILITY } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import { ProductCard } from '../components/ProductCard';
import { ProductEnquiryModal } from '../components/ProductEnquiryModal';
import { useLanguage } from '../context/LanguageContext';

export function MarketplacePage() {
  const { t, tProductCategory, tStatus, tProvince, tDistrict } = useLanguage();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [loc, setLoc] = useState({
    country: searchParams.get('country') || 'Sri Lanka',
    province: searchParams.get('province') || '',
    district: searchParams.get('district') || '',
    ds_division: '',
    town: '',
  });

  const [products, setProducts] = useState([]);
  const [shops, setShops] = useState([]);
  const [favoriteProductIds, setFavoriteProductIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enquiryProduct, setEnquiryProduct] = useState(null);

  const loadFavorites = useCallback(() => {
    if (!user) {
      setFavoriteProductIds([]);
      return;
    }
    apiRequest('/api/customer/favorites')
      .then((d) => setFavoriteProductIds(d.productIds || []))
      .catch(() => setFavoriteProductIds([]));
  }, [user]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  useEffect(() => {
    setLoading(true);
    setError('');
    const prodParams = new URLSearchParams();
    if (q.trim()) prodParams.set('q', q.trim());
    if (category && category !== 'all') prodParams.set('category', category);
    if (availability && availability !== 'all') prodParams.set('availability', availability);
    if (loc.country && loc.country !== 'Sri Lanka') prodParams.set('country', loc.country);
    if (loc.province) prodParams.set('province', loc.province);
    if (loc.district) prodParams.set('district', loc.district);
    if (sort) prodParams.set('sort', sort);

    setSearchParams(prodParams, { replace: true });

    const shopParams = new URLSearchParams();
    if (q.trim()) shopParams.set('q', q.trim());
    shopParams.set('country', loc.country || 'Sri Lanka');
    if (loc.province) shopParams.set('province', loc.province);
    if (loc.district) shopParams.set('district', loc.district);

    const apiProdParams = new URLSearchParams(prodParams);
    apiProdParams.set('country', loc.country || 'Sri Lanka');

    Promise.all([
      apiRequest(`/api/marketplace/products?${apiProdParams.toString()}`),
      apiRequest(`/api/marketplace/shops?${shopParams.toString()}`),
    ])
      .then(([pData, sData]) => {
        setProducts(pData.products || []);
        setShops(sData.shops || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [q, category, availability, sort, loc, setSearchParams]);

  const handleToggleFavorite = async (productId, currentlyFav) => {
    if (!user) return;
    try {
      await apiRequest(`/api/customer/favorites/product/${productId}`, {
        method: currentlyFav ? 'DELETE' : 'POST',
      });
      setFavoriteProductIds((prev) =>
        currentlyFav ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
    } catch {}
  };

  return (
    <div className="container section">
      <section className="hero" style={{ paddingTop: 0 }}>
        <div className="hero-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
            <BrandLogo size="lg" subtitle={t('navMarketplace')} to={null} />
            <span className="badge badge-green">
              <ShieldCheck size={14} /> {t('marketBadge')}
            </span>
          </div>

          <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(1.55rem, 3.2vw, 2.3rem)', lineHeight: 1.15 }}>
            {t('marketTitle')}
          </h1>
          <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', maxWidth: 760 }}>
            {t('marketSub')}
          </p>

          <div className="panel" style={{ padding: 16, background: '#ffffff', borderColor: '#e2e8f0' }}>
            <div className="form-grid" style={{ marginBottom: 12 }}>
              <div className="field field-wide">
                <label>{t('marketSearchLabel')}</label>
                <input
                  className="input"
                  placeholder={t('marketSearchPlaceholder')}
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
              <div className="field">
                <label>{t('availability')}</label>
                <select className="select" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                  <option value="all">{t('marketAnyAvailability')}</option>
                  {PRODUCT_AVAILABILITY.map((a) => (
                    <option key={a} value={a}>{tStatus(a)}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>{t('sortBy')}</label>
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="featured">{t('sortFeaturedFirst')}</option>
                  <option value="newest">{t('sortNewest')}</option>
                  <option value="price_asc">{t('sortPriceAsc')}</option>
                  <option value="price_desc">{t('sortPriceDesc')}</option>
                </select>
              </div>
            </div>

            <LocationCascader value={loc} onChange={setLoc} includeSpecificPlace={false} showDsAndTown={false} compact />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {t('marketSellerPrompt')}{' '}
                <Link to="/dashboard/owner?tab=shop" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                  {t('marketSellerLinkText')}
                </Link>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setQ('');
                  setCategory('all');
                  setAvailability('all');
                  setSort('featured');
                  setLoc({ country: 'Sri Lanka', province: '', district: '', ds_division: '', town: '' });
                }}
              >
                {t('resetFilters')}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="pill-tabs" style={{ marginBottom: 22 }}>
        <button type="button" className={`pill-tab ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>
          {t('marketAllProductsTab')}
        </button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className={`pill-tab ${category === c ? 'active' : ''}`}
            onClick={() => setCategory(c)}
          >
            {tProductCategory(c)}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Store size={20} color="#34d399" /> {t('marketApprovedShops')} ({shops.length})
            </h2>
            <p className="section-sub">{t('marketShopsSub')}</p>
          </div>
        </div>

        {loading ? (
          <div className="panel">{t('loadingShops')}</div>
        ) : shops.length === 0 ? (
          <div className="panel">
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              {t('noShopsMatch')}
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {shops.map((shop) => {
              const waHref = buildWhatsAppUrl(
                shop.whatsapp_number,
                `Hello ${shop.name}, I found your verified shop on A to Z Tour Guide Marketplace.`
              );
              return (
                <article key={shop.id} className="listing-card">
                  <div className="card-media" style={{ height: 150 }}>
                    <img
                      src={assetUrl(shop.banner_image || shop.logo_image || '/seed-images/ad-banner.svg')}
                      alt={shop.name}
                      loading="lazy"
                    />
                    <div className="card-badges">
                      <span className="badge badge-green">{tProductCategory(shop.category)}</span>
                      {shop.is_featured && <span className="badge badge-amber">{t('featuredShopBadge')}</span>}
                    </div>
                  </div>
                  <div className="card-body">
                    <h3 className="card-title">{shop.name}</h3>
                    {shop.tagline && <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--green-bright)' }}>{shop.tagline}</p>}
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={12} color="#34d399" />
                      {[shop.town, shop.district ? tDistrict(shop.district) : '', shop.province ? tProvince(shop.province) : ''].filter(Boolean).join(', ') || t('sriLanka')}
                    </p>
                    <p className="card-desc">{shop.description}</p>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {shop.approved_product_count || 0} {t('approvedProductsCountLabel')}
                    </div>
                    <div className="card-actions">
                      <Link to={`/marketplace/shop/${shop.id}`} className="btn btn-primary btn-sm">
                        {t('visitShopBtn')} <ArrowRight size={13} />
                      </Link>
                      <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                        <MessageCircle size={13} /> {t('whatsapp')}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShoppingBag size={20} color="#34d399" /> {t('marketProductsTitle')} ({products.length})
            </h2>
            <p className="section-sub">{t('marketProductsSub')}</p>
          </div>
          <span className="badge badge-green">
            <Search size={13} /> {products.length} {t('itemCountUnit')}
          </span>
        </div>

        {loading ? (
          <div className="panel">{t('loadingMarketplace')}</div>
        ) : products.length === 0 ? (
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>{t('noProductsMatchTitle')}</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
              {t('noProductsMatchSub')}
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {products.map((product) => (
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
      </section>

      {enquiryProduct && (
        <ProductEnquiryModal product={enquiryProduct} onClose={() => setEnquiryProduct(null)} />
      )}
    </div>
  );
}
