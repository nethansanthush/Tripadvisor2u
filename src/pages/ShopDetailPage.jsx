import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Store, MapPin, Phone, Mail, Globe, MessageCircle } from 'lucide-react';
import { apiRequest, assetUrl, buildWhatsAppUrl, PRODUCT_CATEGORIES } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { ProductCard } from '../components/ProductCard';
import { ProductEnquiryModal } from '../components/ProductEnquiryModal';

export function ShopDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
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

  if (loading) return <div className="container section"><div className="panel">Loading shop storefront...</div></div>;
  if (error || !data?.shop) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Shop Unavailable</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {error || 'This shop could not be found or is awaiting Admin approval.'}
          </p>
          <Link to="/marketplace" className="btn btn-primary btn-sm">Back to Marketplace</Link>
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
          <ArrowLeft size={14} /> Back to Marketplace
        </Link>
        <BrandLogo subtitle="Verified Shop Storefront" to={null} />
      </div>

      {shop.status !== 'APPROVED' && (
        <div className="alert alert-error">
          Notice: This shop is currently <strong>{shop.status}</strong> and is NOT visible to the public.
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
                <span className="badge badge-green"><Store size={12} /> {shop.category}</span>
                {shop.is_featured && <span className="badge badge-amber">Featured Shop</span>}
              </div>
              <h1 style={{ margin: 0, fontSize: '1.8rem' }}>{shop.name}</h1>
              {shop.tagline && <p style={{ margin: '4px 0 0', color: 'var(--green-bright)', fontWeight: 600 }}>{shop.tagline}</p>}
            </div>
          </div>

          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
            <MessageCircle size={16} /> WhatsApp Shop ({shop.whatsapp_number})
          </a>
        </div>

        <p style={{ margin: '14px 0', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{shop.description}</p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          {(shop.town || shop.district || shop.province) && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={14} color="#34d399" />
              {[shop.address, shop.town, shop.district, shop.province].filter(Boolean).join(', ')}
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
            <label>Search Products in {shop.name}</label>
            <input
              className="input"
              placeholder="Search products in this shop..."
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
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="panel">
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>No approved products match that filter in this shop.</p>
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
