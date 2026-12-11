import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle, XCircle, AlertTriangle, MessageCircle, Server } from 'lucide-react';
import { apiRequest, buildWhatsAppUrl, formatLkr } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [tab, setTab] = useState('pending-listings');
  const [selectedListing, setSelectedListing] = useState(null);
  const [notesById, setNotesById] = useState({});
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadAdmin = useCallback(async () => {
    try {
      const [overview, sys] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/system/integrations'),
      ]);
      setData(overview);
      setIntegrations(sys);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdmin();
    }
  }, [user, loadAdmin]);

  if (authLoading) return <div className="container section"><div className="panel">Verifying admin credentials...</div></div>;

  if (!user || user.role !== 'admin') {
    return (
      <div className="container section" style={{ maxWidth: 620 }}>
        <div className="panel" style={{ borderColor: 'rgba(244, 63, 94, 0.45)' }}>
          <BrandLogo subtitle="Protected Admin Route" to="/" />
          <h1 style={{ marginTop: 16, color: '#fda4af' }}>403 — Admin Access Restricted</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            {user
              ? `Signed in as "${user.email}" with role "${user.role}". Only Admin accounts can access Admin approvals, customer WhatsApp enquiries, and platform controls.`
              : 'You must be logged in as an Administrator to access /admin.'}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login?next=/admin" className="btn btn-primary btn-sm">Admin Login</Link>
            <Link to="/" className="btn btn-secondary btn-sm">Return Home</Link>
          </div>
        </div>
      </div>
    );
  }

  const updateListingStatus = async (id, status) => {
    setFeedback('');
    try {
      await apiRequest(`/api/admin/listings/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`l_${id}`] || '' },
      });
      setFeedback(`Listing #${id} updated to ${status}.`);
      setSelectedListing(null);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateAdStatus = async (id, status) => {
    setFeedback('');
    try {
      await apiRequest(`/api/admin/advertisements/${id}/status`, {
        method: 'PATCH',
        body: { status, admin_notes: notesById[`a_${id}`] || '' },
      });
      setFeedback(`Advertisement #${id} updated to ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateEnquiryStatus = async (id, status) => {
    try {
      await apiRequest(`/api/admin/enquiries/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateUserStatus = async (id, status) => {
    setFeedback('');
    try {
      const res = await apiRequest(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: { status, approval_notes: notesById[`u_${id}`] || '' },
      });
      setFeedback(`Account "${res.user.email}" updated to ${status} by ${user.name}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingListings = (data?.listings || []).filter((l) => l.status === 'PENDING' || l.status === 'CHANGES_REQUESTED');
  const pendingAds = (data?.advertisements || []).filter((a) => a.status === 'PENDING' || a.status === 'CHANGES_REQUESTED');
  const pendingUsers = (data?.users || []).filter((u) => u.status === 'PENDING');

  return (
    <div className="container section">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <BrandLogo subtitle="Admin Verification Portal" to={null} />
          <div>
            <h1 className="section-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={22} color="#34d399" /> Platform Admin Dashboard
            </h1>
            <p className="section-sub">
              Admin: <strong>{user.name}</strong> ({user.email}) • Call: {user.phone || '+942336222'} • WhatsApp: {user.whatsapp || '+94775554515'}
            </p>
          </div>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12, marginBottom: 20 }}>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Registrations</div>
            <strong style={{ fontSize: '1.5rem', color: '#fcd34d' }}>{pendingUsers.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Listings</div>
            <strong style={{ fontSize: '1.5rem', color: '#fcd34d' }}>{pendingListings.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Ads</div>
            <strong style={{ fontSize: '1.5rem', color: '#fcd34d' }}>{pendingAds.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Customer Enquiries</div>
            <strong style={{ fontSize: '1.5rem', color: '#34d399' }}>{data.enquiries.length}</strong>
          </div>
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Saved Bookings</div>
            <strong style={{ fontSize: '1.5rem', color: '#34d399' }}>{data.bookings.length}</strong>
          </div>
        </div>
      )}

      <div className="pill-tabs" style={{ marginBottom: 20 }}>
        <button type="button" className={`pill-tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          User Registrations ({pendingUsers.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'pending-listings' ? 'active' : ''}`} onClick={() => setTab('pending-listings')}>
          Pending Approvals ({pendingListings.length})
        </button>
        <button type="button" className={`pill-tab ${tab === 'ads' ? 'active' : ''}`} onClick={() => setTab('ads')}>
          Advertisement Approvals ({pendingAds.length} pending)
        </button>
        <button type="button" className={`pill-tab ${tab === 'enquiries' ? 'active' : ''}`} onClick={() => setTab('enquiries')}>
          Customer Enquiries & WhatsApp ({data?.enquiries?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'all-listings' ? 'active' : ''}`} onClick={() => setTab('all-listings')}>
          All Listings ({data?.listings?.length || 0})
        </button>
        <button type="button" className={`pill-tab ${tab === 'integrations' ? 'active' : ''}`} onClick={() => setTab('integrations')}>
          <Server size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> API & Integrations
        </button>
      </div>

      {tab === 'users' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Mandatory Registration Approvals (Admin: {user.name})</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Every new Customer and Business Owner registration remains PENDING and cannot log in until approved here.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(data?.users || []).map((u) => (
              <div key={u.id} style={{ padding: 14, borderRadius: 12, background: '#06140c', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <span className={`badge ${u.status === 'APPROVED' ? 'badge-green' : u.status === 'REJECTED' ? 'badge-rose' : 'badge-amber'}`}>
                      {u.status}
                    </span>{' '}
                    <span className="badge badge-green">{u.role.replace('_', ' ')}</span>
                    <h3 style={{ margin: '8px 0 4px' }}>{u.name}</h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {u.email} • Phone: {u.phone || '—'} • WhatsApp: {u.whatsapp || '—'}
                    </p>
                    {u.approved_by && (
                      <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Reviewed by: {u.approved_by} {u.approval_notes ? `• Note: ${u.approval_notes}` : ''}
                      </p>
                    )}
                  </div>
                </div>
                {u.role !== 'admin' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 280 }}
                      placeholder="Approval / rejection note (optional)..."
                      value={notesById[`u_${u.id}`] || ''}
                      onChange={(e) => setNotesById({ ...notesById, [`u_${u.id}`]: e.target.value })}
                    />
                    {u.status !== 'APPROVED' && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => updateUserStatus(u.id, 'APPROVED')}>
                        <CheckCircle size={14} /> Approve Account
                      </button>
                    )}
                    {u.status !== 'REJECTED' && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => updateUserStatus(u.id, 'REJECTED')}>
                        <XCircle size={14} /> Reject Account
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pending-listings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Pending Business Submissions</h2>
          {pendingListings.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>All business listings have been reviewed.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {pendingListings.map((l) => (
                <div key={l.id} style={{ padding: 16, borderRadius: 14, background: '#06140c', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <span className="badge badge-amber">{l.status}</span>{' '}
                      <span className="badge badge-green">{l.transport_type || l.category}</span>
                      <h3 style={{ margin: '8px 0 4px' }}>{l.name}</h3>
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Submitted by: {l.owner_name} ({l.owner_email}) • {l.town}, {l.ds_division}, {l.district}, {l.province}
                      </p>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedListing(selectedListing?.id === l.id ? null : l)}>
                      {selectedListing?.id === l.id ? 'Hide Full Details' : 'Inspect Submission'}
                    </button>
                  </div>

                  {selectedListing?.id === l.id && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                      <p style={{ margin: '0 0 8px' }}>{l.description}</p>
                      <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                        Price: {formatLkr(l.price_lkr, l.price_unit)} • Phone: {l.contact_phone} • WhatsApp: {l.whatsapp_number}
                        {l.website_url ? (
                          <>
                            {' • Website: '}
                            <a href={l.website_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>
                              {l.website_url}
                            </a>
                          </>
                        ) : null}
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                        {(l.images || []).map((img) => (
                          <img key={img} src={img} alt={l.name} style={{ width: 120, height: 76, objectFit: 'cover', borderRadius: 8 }} />
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                    <input
                      className="input"
                      style={{ maxWidth: 320 }}
                      placeholder="Admin review notes (optional)..."
                      value={notesById[`l_${l.id}`] || ''}
                      onChange={(e) => setNotesById({ ...notesById, [`l_${l.id}`]: e.target.value })}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => updateListingStatus(l.id, 'APPROVED')}>
                      <CheckCircle size={14} /> Approve (Publish)
                    </button>
                    <button type="button" className="btn btn-amber btn-sm" onClick={() => updateListingStatus(l.id, 'CHANGES_REQUESTED')}>
                      <AlertTriangle size={14} /> Request Changes
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateListingStatus(l.id, 'REJECTED')}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'ads' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Advertisement & Promotion Queue</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(data?.advertisements || []).map((a) => (
              <div key={a.id} style={{ padding: 16, borderRadius: 14, background: '#06140c', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <span className={`badge ${a.status === 'APPROVED' ? 'badge-green' : a.status === 'REJECTED' ? 'badge-rose' : 'badge-amber'}`}>
                      {a.status}
                    </span>{' '}
                    <span className="badge badge-green">{a.ad_type}</span>
                    {a.discount_text && <span className="badge badge-amber" style={{ marginLeft: 6 }}>{a.discount_text}</span>}
                    <h3 style={{ margin: '8px 0 4px' }}>{a.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{a.description}</p>
                    <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Owner: {a.owner_name} • Target: {a.target_province || 'All'} {a.target_category ? `• ${a.target_category}` : ''}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <input
                    className="input"
                    style={{ maxWidth: 280 }}
                    placeholder="Admin notes..."
                    value={notesById[`a_${a.id}`] || ''}
                    onChange={(e) => setNotesById({ ...notesById, [`a_${a.id}`]: e.target.value })}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => updateAdStatus(a.id, 'APPROVED')}>
                    <CheckCircle size={14} /> Approve Ad
                  </button>
                  <button type="button" className="btn btn-amber btn-sm" onClick={() => updateAdStatus(a.id, 'CHANGES_REQUESTED')}>
                    Request Changes
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => updateAdStatus(a.id, 'REJECTED')}>
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Customer Enquiries & WhatsApp Outreach</h2>
          <div className="alert alert-info">
            Clicking <strong>"Contact Customer on WhatsApp"</strong> opens WhatsApp with a pre-filled message for the Admin to review and send manually. Messages are never auto-sent.
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Listing</th>
                  <th>Message</th>
                  <th>WhatsApp Permission</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data?.enquiries || []).map((e) => {
                  const waUrl = buildWhatsAppUrl(
                    e.customer_whatsapp || e.customer_phone,
                    `Hello ${e.customer_name}, this is the Tripadvisor 2U concierge team following up on your enquiry #${e.id} regarding "${e.listing_name}".`
                  );
                  return (
                    <tr key={e.id}>
                      <td>
                        <strong>{e.customer_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{e.customer_email}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{e.customer_whatsapp || e.customer_phone}</div>
                      </td>
                      <td>
                        <Link to={`/listing/${e.listing_id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                          {e.listing_name}
                        </Link>
                      </td>
                      <td style={{ maxWidth: 280 }}>{e.message}</td>
                      <td>
                        <span className={`badge ${e.whatsapp_consent ? 'badge-green' : 'badge-rose'}`}>
                          {e.whatsapp_consent ? 'Consent Granted' : 'No WhatsApp Consent'}
                        </span>
                      </td>
                      <td><span className="badge badge-amber">{e.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {e.whatsapp_consent ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-whatsapp btn-sm"
                            >
                              <MessageCircle size={13} /> Contact Customer on WhatsApp
                            </a>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Use email/phone only</span>
                          )}
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateEnquiryStatus(e.id, 'CONTACTED')}>
                              Mark Contacted
                            </button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateEnquiryStatus(e.id, 'RESOLVED')}>
                              Resolve
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'all-listings' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>All Platform Listings</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {(data?.listings || []).map((l) => (
                  <tr key={l.id}>
                    <td>#{l.id}</td>
                    <td>
                      <Link to={`/listing/${l.id}`} style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
                        {l.name}
                      </Link>
                    </td>
                    <td>{l.transport_type || l.category}</td>
                    <td>{l.town}, {l.district}</td>
                    <td>
                      <span className={`badge ${l.status === 'APPROVED' ? 'badge-green' : l.status === 'REJECTED' ? 'badge-rose' : 'badge-amber'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td>
                      {l.status !== 'APPROVED' ? (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => updateListingStatus(l.id, 'APPROVED')}>
                          Approve
                        </button>
                      ) : (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateListingStatus(l.id, 'PENDING')}>
                          Move to Pending
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'integrations' && integrations && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Live Backend, Database & External Integration Status</h2>
          <pre
            style={{
              background: '#040c08',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 16,
              overflowX: 'auto',
              fontSize: '0.84rem',
              color: '#a7f3d0',
            }}
          >
            {JSON.stringify(integrations, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
