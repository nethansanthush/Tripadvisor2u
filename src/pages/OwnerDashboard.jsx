import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Megaphone, UploadCloud, Building2 } from 'lucide-react';
import { apiRequest, ADVERTISEMENT_TYPES, TRANSPORT_TYPES, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';

export function OwnerDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [tab, setTab] = useState('listings');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [loc, setLoc] = useState({ province: '', district: '', ds_division: '', town: '' });
  const [listingForm, setListingForm] = useState({
    name: '',
    category: 'hotels',
    transport_type: TRANSPORT_TYPES[0],
    short_description: '',
    description: '',
    address: '',
    facilities: 'Wi-Fi, Parking, A/C',
    price_lkr: 15000,
    price_unit: 'per night',
    bookable: true,
    availability: 'Available Daily',
    contact_phone: '',
    contact_email: '',
    whatsapp_number: '',
    website_url: '',
    images: [],
  });

  const [adForm, setAdForm] = useState({
    listing_id: '',
    ad_type: ADVERTISEMENT_TYPES[0],
    title: '',
    description: '',
    target_province: 'Western Province',
    target_district: 'Colombo',
    target_category: 'hotels',
    discount_text: '',
    start_date: '',
    end_date: '',
  });

  const loadOwnerData = useCallback(async () => {
    try {
      const [lRes, aRes] = await Promise.all([
        apiRequest('/api/owner/listings'),
        apiRequest('/api/owner/advertisements'),
      ]);
      setListings(lRes.listings || []);
      setAds(aRes.advertisements || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'business_owner' || user.role === 'admin')) {
      loadOwnerData();
      setListingForm((prev) => ({
        ...prev,
        contact_phone: prev.contact_phone || user.phone || '+94 77 000 0000',
        contact_email: prev.contact_email || user.email || '',
        whatsapp_number: prev.whatsapp_number || user.whatsapp || user.phone || '+94770000000',
      }));
    }
  }, [user, loadOwnerData]);

  if (authLoading) return <div className="container section"><div className="panel">Checking session...</div></div>;
  if (!user || (user.role !== 'business_owner' && user.role !== 'admin')) {
    return (
      <div className="container section">
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Business Owner Access Required</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Please login or register with a Business Owner account to submit listings and promotions.
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login?next=/dashboard/owner" className="btn btn-primary btn-sm">Login</Link>
            <Link to="/register" className="btn btn-secondary btn-sm">Register Business Account</Link>
          </div>
        </div>
      </div>
    );
  }

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError('');
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    try {
      const res = await apiRequest('/api/upload', { method: 'POST', body: fd });
      setListingForm((prev) => ({ ...prev, images: [...prev.images, ...(res.urls || [])] }));
      setMessage(`${res.urls.length} photo(s) uploaded to server.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload = {
        ...listingForm,
        ...loc,
        transport_type: listingForm.category === 'transport' ? listingForm.transport_type : null,
      };
      const res = await apiRequest('/api/owner/listings', { method: 'POST', body: payload });
      setMessage(
        `Listing "${res.listing.name}" submitted with status ${res.listing.status}. It will remain hidden from public search until approved by an Admin.`
      );
      setListingForm((prev) => ({
        ...prev,
        name: '',
        short_description: '',
        description: '',
        address: '',
        website_url: '',
        images: [],
      }));
      setLoc({ province: '', district: '', ds_division: '', town: '' });
      await loadOwnerData();
      setTab('listings');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateAd = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest('/api/owner/advertisements', {
        method: 'POST',
        body: adForm,
      });
      setMessage(
        `Advertisement "${res.advertisement.title}" (${res.advertisement.ad_type}) submitted as PENDING for Admin approval.`
      );
      setAdForm((prev) => ({ ...prev, title: '', description: '', discount_text: '' }));
      await loadOwnerData();
      setTab('ads');
    } catch (err) {
      setError(err.message);
    }
  };

  const statusBadge = (status) => {
    if (status === 'APPROVED') return 'badge-green';
    if (status === 'REJECTED') return 'badge-rose';
    return 'badge-amber';
  };

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle="Business Owner Hub" to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0 }}>
              <Building2 size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {user.name}
            </h1>
            <p className="section-sub">Submit Sri Lankan listings & promotions — Admin approval required before going live</p>
          </div>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="pill-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`pill-tab ${tab === 'listings' ? 'active' : ''}`} onClick={() => setTab('listings')}>
          My Submitted Listings ({listings.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'add-listing' ? 'active' : ''}`} onClick={() => setTab('add-listing')}>
          <PlusCircle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Add New Business
        </button>
        <button type="button" className={`pill-tab ${tab === 'ads' ? 'active' : ''}`} onClick={() => setTab('ads')}>
          My Advertisements ({ads.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'request-ad' ? 'active' : ''}`} onClick={() => setTab('request-ad')}>
          <Megaphone size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Request Advertisement
        </button>
      </div>

      {tab === 'listings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Submitted Business Listings</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Business Name</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Website</th>
                  <th>Price</th>
                  <th>Approval Status</th>
                  <th>Admin Notes</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link to={`/listing/${l.id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                        {l.name}
                      </Link>
                    </td>
                    <td>{l.transport_type || l.category}</td>
                    <td>{l.town}, {l.ds_division}, {l.district}</td>
                    <td>
                      {l.website_url ? (
                        <a href={l.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                          {l.website_url}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{formatLkr(l.price_lkr, l.price_unit)}</td>
                    <td><span className={`badge ${statusBadge(l.status)}`}>{l.status}</span></td>
                    <td>{l.admin_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'add-listing' && (
        <form onSubmit={handleCreateListing} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0 }}>Submit New Sri Lankan Business / Service</h2>
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            Every new submission starts as <strong>PENDING</strong> and will not appear on public search or category pages until an Admin approves it.
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Business / Service Name *</label>
              <input
                className="input"
                value={listingForm.name}
                onChange={(e) => setListingForm({ ...listingForm, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Category *</label>
              <select
                className="select"
                value={listingForm.category}
                onChange={(e) => setListingForm({ ...listingForm, category: e.target.value })}
              >
                <option value="hotels">Hotels</option>
                <option value="restaurants">Restaurants</option>
                <option value="things-to-do">Things to Do</option>
                <option value="attractions">Attractions / Places</option>
                <option value="transport">Transport</option>
                <option value="tours">Tours</option>
              </select>
            </div>
            {listingForm.category === 'transport' && (
              <div className="field">
                <label>Transport Sub-Category *</label>
                <select
                  className="select"
                  value={listingForm.transport_type}
                  onChange={(e) => setListingForm({ ...listingForm, transport_type: e.target.value })}
                >
                  {TRANSPORT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Price (LKR)</label>
              <input
                type="number"
                min={0}
                className="input"
                value={listingForm.price_lkr}
                onChange={(e) => setListingForm({ ...listingForm, price_lkr: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Price Unit</label>
              <input
                className="input"
                placeholder="per night / per day / per person"
                value={listingForm.price_unit}
                onChange={(e) => setListingForm({ ...listingForm, price_unit: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Availability</label>
              <input
                className="input"
                value={listingForm.availability}
                onChange={(e) => setListingForm({ ...listingForm, availability: e.target.value })}
              />
            </div>
          </div>

          <h3 style={{ margin: '4px 0 0', fontSize: '1rem' }}>Cascading Sri Lanka Location *</h3>
          <LocationCascader value={loc} onChange={setLoc} includeSpecificPlace={false} required />

          <div className="form-grid">
            <div className="field">
              <label>Street Address</label>
              <input
                className="input"
                value={listingForm.address}
                onChange={(e) => setListingForm({ ...listingForm, address: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Facilities (comma-separated)</label>
              <input
                className="input"
                value={listingForm.facilities}
                onChange={(e) => setListingForm({ ...listingForm, facilities: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Short Description *</label>
            <input
              className="input"
              value={listingForm.short_description}
              onChange={(e) => setListingForm({ ...listingForm, short_description: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label>Full Description *</label>
            <textarea
              className="textarea"
              value={listingForm.description}
              onChange={(e) => setListingForm({ ...listingForm, description: e.target.value })}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Contact Phone *</label>
              <input
                className="input"
                value={listingForm.contact_phone}
                onChange={(e) => setListingForm({ ...listingForm, contact_phone: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Contact Email</label>
              <input
                type="email"
                className="input"
                value={listingForm.contact_email}
                onChange={(e) => setListingForm({ ...listingForm, contact_email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>WhatsApp Number *</label>
              <input
                className="input"
                value={listingForm.whatsapp_number}
                onChange={(e) => setListingForm({ ...listingForm, whatsapp_number: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Official Website Link (URL)</label>
              <input
                className="input"
                placeholder="https://www.yourbusiness.lk"
                value={listingForm.website_url}
                onChange={(e) => setListingForm({ ...listingForm, website_url: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <UploadCloud size={15} /> Upload Business Photos (stored in /uploads)
            </label>
            <input type="file" multiple accept="image/*" className="input" onChange={handlePhotoUpload} />
            {listingForm.images.length > 0 && (
              <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                {listingForm.images.map((u) => (
                  <img key={u} src={u} alt="Uploaded" style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-strong)' }} />
                ))}
              </div>
            )}
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={listingForm.bookable}
              onChange={(e) => setListingForm({ ...listingForm, bookable: e.target.checked })}
            />
            Allow direct online booking requests (in addition to enquiries & WhatsApp)
          </label>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Submit Listing for Admin Review
          </button>
        </form>
      )}

      {tab === 'ads' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>My Advertisement & Promotion Requests</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Title</th>
                  <th>Linked Listing</th>
                  <th>Target</th>
                  <th>Status</th>
                  <th>Admin Notes</th>
                </tr>
              </thead>
              <tbody>
                {ads.map((a) => (
                  <tr key={a.id}>
                    <td><span className="badge badge-green">{a.ad_type}</span></td>
                    <td><strong>{a.title}</strong></td>
                    <td>{a.listing_name || 'General Campaign'}</td>
                    <td>{a.target_province || 'All'} {a.target_category ? `• ${a.target_category}` : ''}</td>
                    <td><span className={`badge ${statusBadge(a.status)}`}>{a.status}</span></td>
                    <td>{a.admin_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'request-ad' && (
        <form onSubmit={handleCreateAd} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>Request Advertisement / Promotion</h2>
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            All advertisements and promotions remain <strong>PENDING</strong> until reviewed and approved by an Admin.
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Advertisement / Promotion Type *</label>
              <select
                className="select"
                value={adForm.ad_type}
                onChange={(e) => setAdForm({ ...adForm, ad_type: e.target.value })}
              >
                {ADVERTISEMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Linked Business Listing (optional)</label>
              <select
                className="select"
                value={adForm.listing_id}
                onChange={(e) => setAdForm({ ...adForm, listing_id: e.target.value })}
              >
                <option value="">General Brand Campaign</option>
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.status})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Target Province</label>
              <input
                className="input"
                value={adForm.target_province}
                onChange={(e) => setAdForm({ ...adForm, target_province: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Target Category</label>
              <select
                className="select"
                value={adForm.target_category}
                onChange={(e) => setAdForm({ ...adForm, target_category: e.target.value })}
              >
                <option value="hotels">Hotels</option>
                <option value="restaurants">Restaurants</option>
                <option value="things-to-do">Things to Do</option>
                <option value="attractions">Attractions / Places</option>
                <option value="transport">Transport</option>
                <option value="tours">Tours</option>
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Campaign Title *</label>
              <input
                className="input"
                value={adForm.title}
                onChange={(e) => setAdForm({ ...adForm, title: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Discount / Offer Badge Text</label>
              <input
                className="input"
                placeholder="e.g., 20% OFF Early Bird"
                value={adForm.discount_text}
                onChange={(e) => setAdForm({ ...adForm, discount_text: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Start Date</label>
              <input
                type="date"
                className="input"
                value={adForm.start_date}
                onChange={(e) => setAdForm({ ...adForm, start_date: e.target.value })}
              />
            </div>
            <div className="field">
              <label>End Date</label>
              <input
                type="date"
                className="input"
                value={adForm.end_date}
                onChange={(e) => setAdForm({ ...adForm, end_date: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Promotion Description *</label>
            <textarea
              className="textarea"
              value={adForm.description}
              onChange={(e) => setAdForm({ ...adForm, description: e.target.value })}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Submit Advertisement for Approval
          </button>
        </form>
      )}
    </div>
  );
}
