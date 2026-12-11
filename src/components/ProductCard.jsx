import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, MessageCircle, Send, Sparkles, Store, Heart, Package } from 'lucide-react';
import { assetUrl, buildWhatsAppUrl, formatLkr } from '../lib/api';

export function ProductCard({ product, onEnquire, isFavorite = false, onToggleFavorite = null }) {
  const thumb = assetUrl(product.images?.[0] || '/seed-images/ad-banner.svg');
  const waPhone = product.whatsapp_number || product.shop_whatsapp;
  const waHref = buildWhatsAppUrl(
    waPhone,
    `Hello ${product.shop_name || 'Seller'}, I saw "${product.name}" (${formatLkr(product.price_lkr, product.price_unit)}) on A to Z Tour Guide Marketplace and would like to enquire.`
  );

  const availBadgeClass =
    product.availability === 'Out of Stock'
      ? 'badge-rose'
      : product.availability === 'Limited Stock'
        ? 'badge-amber'
        : 'badge-green';

  return (
    <article className="listing-card">
      <div className="card-media">
        <img src={thumb} alt={product.name} loading="lazy" />
        <div className="card-badges">
          <span className="badge badge-green">{product.category}</span>
          <span className={`badge ${availBadgeClass}`}>{product.availability}</span>
          {product.is_featured && (
            <span className="badge badge-amber">
              <Sparkles size={12} /> Featured
            </span>
          )}
        </div>
      </div>

      <div className="card-body">
        <div className="card-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Store size={13} color="#34d399" />
            {product.shop_id ? (
              <Link to={`/marketplace/shop/${product.shop_id}`} style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}>
                {product.shop_name || 'Verified Shop'}
              </Link>
            ) : (
              product.shop_name || 'Verified Shop'
            )}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Package size={13} color="#34d399" />
            Qty: {product.quantity ?? 0}
          </span>
        </div>

        <h3 className="card-title">{product.name}</h3>
        {(product.shop_town || product.shop_district) && (
          <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={12} color="#34d399" />
            {[product.shop_town, product.shop_district, product.shop_province].filter(Boolean).join(', ')}
          </p>
        )}
        <p className="card-desc">{product.short_description || product.description}</p>

        <div className="card-price">
          {formatLkr(product.price_lkr, product.price_unit)}
        </div>

        <div className="card-actions">
          <Link to={`/marketplace/product/${product.id}`} className="btn btn-secondary btn-sm">
            View Product
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onEnquire?.(product)}
          >
            <Send size={13} /> Enquire
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-whatsapp btn-sm"
          >
            <MessageCircle size={13} /> WhatsApp
          </a>
          {onToggleFavorite && (
            <button
              type="button"
              className={`btn btn-sm ${isFavorite ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => onToggleFavorite(product.id, isFavorite)}
              aria-label={isFavorite ? 'Remove product from favorites' : 'Save product to favorites'}
            >
              <Heart size={13} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
