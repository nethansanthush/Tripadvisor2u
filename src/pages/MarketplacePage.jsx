import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Store, ShoppingBag, Search, MapPin, MessageCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, PRODUCT_CATEGORIES, PRODUCT_AVAILABILITY } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import { ProductCard } from '../components/ProductCard';
import { ProductEnquiryModal } from '../components/ProductEnquiryModal';

export function MarketplacePage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [loc, setLoc] = useState({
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
    if (loc.province) prodParams.set('province', loc.province);
    if (loc.district) prodParams.set('district', loc.district);
    if (sort) prodParams.set('sort', sort);

    setSearchParams(prodParams, { replace: true });

    const shopParams = new URLSearchParams();
    if (q.trim()) shopParams.set('q', q.trim());
    if (loc.province) shopParams.set('province', loc.province);
    if (loc.district) shopParams.set('district', loc.district);

    Promise.all([
      apiRequest(`/api/marketplace/products?${prodParams.toString()}`),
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
            <BrandLogo size="lg" subtitle="Sri Lankan Marketplace & Shops" to={null} />
            <span className="badge badge-green">
              <ShieldCheck size={14} /> Admin-Approved Shops & Products Only
            </span>
          </div>

          <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(1.55rem, 3.2vw, 2.3rem)', lineHeight: 1.15 }}>
            A to Z Tour Guide Sri Lanka Marketplace
          </h1>
          <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', maxWidth: 760 }}>
            Browse authentic Ceylon teas, spices, handicrafts, travel essentials, wellness products, and artisan goods directly from verified Sri Lankan shops via WhatsApp or direct enquiry.
          </p>

          <div className="panel" style={{ padding: 16, background: '#ffffff', borderColor: '#e2e8f0' }}>
            <div className="form-grid" style={{ marginBottom: 12 }}>
              <div className="field field-wide">
                <label>Search Products, Shops, Categories or Towns</label>
                <input
                  className="input"
                  placeholder="Try: Silver Tips Tea, Batik, Spice Box, Kandy, Galle..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Availability</label>
                <select className="select" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                  <option value="all">Any Availability</option>
                  {PRODUCT_AVAILABILITY.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Sort By</label>
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="featured">Featured First</option>
                  <option value="newest">Newest Added</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            <LocationCascader value={loc} onChange={setLoc} includeSpecificPlace={false} showDsAndTown={false} compact />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Seller?{' '}
                <Link to="/dashboard/owner?tab=shop" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                  Create your Shop & submit products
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
                  setLoc({ province: '', district: '', ds_division: '', town: '' });
                }}
              >
                Reset Marketplace Filters
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="pill-tabs" style={{ marginBottom: 22 }}>
        <button type="button" className={`pill-tab ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>
          All Products
        </button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className={`pill-tab ${category === c ? 'active' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Store size={20} color="#34d399" /> Verified Sri Lankan Shops ({shops.length})
            </h2>
            <p className="section-sub">Approved local storefronts you can visit or message directly on WhatsApp</p>
          </div>
        </div>

        {loading ? (
          <div className="panel">Loading verified shops...</div>
        ) : shops.length === 0 ? (
          <div className="panel">
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              No approved shops match those filters yet.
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
                      <span className="badge badge-green">{shop.category}</span>
                      {shop.is_featured && <span className="badge badge-amber">Featured Shop</span>}
                    </div>
                  </div>
                  <div className="card-body">
                    <h3 className="card-title">{shop.name}</h3>
                    {shop.tagline && <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--green-bright)' }}>{shop.tagline}</p>}
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={12} color="#34d399" />
                      {[shop.town, shop.district, shop.province].filter(Boolean).join(', ') || 'Sri Lanka'}
                    </p>
                    <p className="card-desc">{shop.description}</p>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {shop.approved_product_count || 0} approved product(s)
                    </div>
                    <div className="card-actions">
                      <Link to={`/marketplace/shop/${shop.id}`} className="btn btn-primary btn-sm">
                        Visit Shop <ArrowRight size={13} />
                      </Link>
                      <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                        <MessageCircle size={13} /> WhatsApp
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
              <ShoppingBag size={20} color="#34d399" /> Approved Marketplace Products ({products.length})
            </h2>
            <p className="section-sub">Only approved products from approved Sri Lankan shops are displayed here</p>
          </div>
          <span className="badge badge-green">
            <Search size={13} /> {products.length} item(s)
          </span>
        </div>

        {loading ? (
          <div className="panel">Loading marketplace products...</div>
        ) : products.length === 0 ? (
          <div className="panel">
            <h3 style={{ marginTop: 0 }}>No approved products match your filters yet.</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
              Try clearing a search filter or check back once new seller submissions are approved by an Admin.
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
