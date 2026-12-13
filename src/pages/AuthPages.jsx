import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { LogIn, UserPlus, KeyRound, MailCheck, Building2, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, assetUrl } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [infoMsg] = useState(
    location.state?.resetSuccessMessage ||
      (searchParams.get('reset') === 'success'
        ? 'Password reset successful. Please log in with your new password.'
        : '')
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectByRole = (user) => {
    const next = searchParams.get('next');
    if (next) return navigate(next);
    if (user.role === 'admin') return navigate('/admin');
    if (user.role === 'business_owner') return navigate('/dashboard/owner');
    return navigate('/dashboard/customer');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const user = await login(email, password);
      redirectByRole(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: 520 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <BrandLogo size="lg" subtitle="Secure Account Login" to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>Welcome Back</h1>
        <p style={{ margin: '0 0 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Sign in to your Customer, Business Owner, or Admin account.
        </p>

        {infoMsg && <div className="alert alert-success">{infoMsg}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Email Address, Phone Number, or Admin Username</label>
            <input
              type="text"
              className="input"
              placeholder="you@example.lk, +94 77 123 4567, or admin"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <LogIn size={16} /> {submitting ? 'Signing In...' : 'Login'}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <Link to="/forgot-password" className="btn btn-secondary btn-sm">
              <KeyRound size={13} /> Forgot Password?
            </Link>
            <Link to="/reset-password" className="btn btn-secondary btn-sm">
              Have a Reset Code?
            </Link>
          </div>
        </form>

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          New to A to Z Tour Guide?{' '}
          <Link to="/register" style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setInfoMsg('');
    try {
      const res = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setInfoMsg(
        res.message ||
          'If an approved account matches that email, a verification code has been sent to your email address.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: 520 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <BrandLogo size="lg" subtitle="Password Recovery" to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>Forgot Password</h1>
        <p style={{ margin: '0 0 14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Enter your registered email address to receive a password reset verification code.
        </p>

        <div className="alert alert-info" style={{ fontSize: '0.83rem', marginBottom: 14 }}>
          <strong>Registered without an email (phone only)?</strong> Email password reset is unavailable without an email address. Please contact Platform Admin (<strong>Nilanpriya Dissanayaka</strong>) for an Admin-issued one-time reset token, then enter your phone number and token on{' '}
          <Link to="/reset-password" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>Reset Password</Link>.
        </div>

        {infoMsg && (
          <div className="alert alert-success">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <MailCheck size={17} /> <strong>Verification Email Requested</strong>
            </div>
            <div>{infoMsg}</div>
            <div style={{ marginTop: 12 }}>
              <Link
                to={`/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                className="btn btn-primary btn-sm"
              >
                Continue to Reset Password
              </Link>
            </div>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Registered Email Address *</label>
            <input
              type="email"
              className="input"
              placeholder="you@example.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <KeyRound size={15} /> {submitting ? 'Sending Verification Code...' : 'Send Verification Code'}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/login" className="btn btn-secondary btn-sm">
              Back to Login
            </Link>
            <Link
              to={`/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
              className="btn btn-secondary btn-sm"
            >
              Already have a code?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { email, token, newPassword, confirmPassword },
      });
      navigate('/login?reset=success', {
        state: {
          email,
          resetSuccessMessage: 'Password reset successful. Please log in with your new password.',
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: 520 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <BrandLogo size="lg" subtitle="Reset Password" to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>Reset Your Password</h1>
        <p style={{ margin: '0 0 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Enter your registered email or phone number, verification code/token, and your new password.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Registered Email Address or Phone Number *</label>
            <input
              type="text"
              className="input"
              placeholder="you@example.lk or +94 77 123 4567"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Verification Code / Token *</label>
            <input
              type="text"
              className="input"
              placeholder="Enter 6-digit code or reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>New Password (min 6 characters) *</label>
            <input
              type="password"
              minLength={6}
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Confirm New Password *</label>
            <input
              type="password"
              minLength={6}
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <KeyRound size={15} /> {submitting ? 'Updating Password...' : 'Reset Password'}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/forgot-password" className="btn btn-secondary btn-sm">
              Request New Code
            </Link>
            <Link to="/login" className="btn btn-secondary btn-sm">
              Back to Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

const BUSINESS_TYPE_OPTIONS = [
  'Hotel & Accommodation',
  'Restaurant & Dining',
  'Transport & Vehicle Rental',
  'Tour Operator & Travel Guide',
  'Attraction / Activity Provider',
  'Marketplace Shop / Artisan',
  'Other Tourism Business',
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'customer',
    phone: '',
    whatsapp: '',
  });
  const [businessForm, setBusinessForm] = useState({
    business_name: '',
    business_type: BUSINESS_TYPE_OPTIONS[0],
    registration_number: '',
    business_description: '',
    address: '',
  });
  const [businessLoc, setBusinessLoc] = useState({
    province: '',
    district: '',
    ds_division: '',
    town: '',
  });
  const [error, setError] = useState('');
  const [pendingResult, setPendingResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [profilePhotos, setProfilePhotos] = useState({
    1: { file: null, preview: '' },
    2: { file: null, preview: '' },
    3: { file: null, preview: '' },
  });

  useEffect(() => {
    return () => {
      [1, 2, 3].forEach((slot) => {
        if (profilePhotos[slot]?.preview) {
          try {
            URL.revokeObjectURL(profilePhotos[slot].preview);
          } catch {}
        }
      });
    };
  }, []);

  const handleProfilePhotoChange = (slot, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(String(file.type || '').toLowerCase())) {
      setError(`Photo ${slot}: Only JPG, JPEG, PNG, and WEBP images are allowed.`);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`Photo ${slot}: Image size must be 5 MB or less.`);
      e.target.value = '';
      return;
    }
    const nextPreview = URL.createObjectURL(file);
    setProfilePhotos((prev) => {
      if (prev[slot]?.preview) {
        try {
          URL.revokeObjectURL(prev[slot].preview);
        } catch {}
      }
      return { ...prev, [slot]: { file, preview: nextPreview } };
    });
  };

  const clearProfilePhoto = (slot) => {
    setProfilePhotos((prev) => {
      if (prev[slot]?.preview) {
        try {
          URL.revokeObjectURL(prev[slot].preview);
        } catch {}
      }
      return { ...prev, [slot]: { file: null, preview: '' } };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const hasProfilePhotoFiles =
        form.role === 'business_owner' &&
        [1, 2, 3].some((slot) => Boolean(profilePhotos[slot]?.file));

      let payload;
      if (form.role === 'business_owner' && hasProfilePhotoFiles) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
        Object.entries(businessForm).forEach(([k, v]) => fd.append(k, v ?? ''));
        Object.entries(businessLoc).forEach(([k, v]) => fd.append(k, v ?? ''));
        [1, 2, 3].forEach((slot) => {
          if (profilePhotos[slot]?.file) {
            fd.append(`profile_photo_${slot}`, profilePhotos[slot].file);
          }
        });
        payload = fd;
      } else {
        payload =
          form.role === 'business_owner'
            ? {
                ...form,
                ...businessForm,
                ...businessLoc,
              }
            : form;
      }
      const data = await register(payload);
      if (data.pendingApproval) {
        setPendingResult(data);
        return;
      }
      const next = searchParams.get('next');
      if (next) return navigate(next);
      navigate(data.user.role === 'business_owner' ? '/dashboard/owner' : '/dashboard/customer');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: form.role === 'business_owner' ? 760 : 560 }}>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <BrandLogo size="lg" subtitle="Join Sri Lanka's Tourism Network" to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>Create Your Account</h1>
        <p style={{ margin: '0 0 14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Register as a Traveler / Customer or as a Sri Lankan Business Owner.
        </p>

        <div className="alert alert-info" style={{ fontSize: '0.84rem' }}>
          <strong>Mandatory Admin Approval:</strong> All new registrations require approval by{' '}
          <strong>Admin Nilanpriya Dissanayaka</strong> before you can log in.
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {pendingResult ? (
          <div>
            <div className="alert alert-success">
              <strong>Registration Submitted — Status: {pendingResult.user?.status || 'PENDING'}</strong>
              <p style={{ margin: '6px 0 0' }}>{pendingResult.message}</p>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Account: <strong>{pendingResult.user?.email || pendingResult.user?.phone}</strong> ({pendingResult.user?.role?.replace('_', ' ')})
            </p>
            {pendingResult.ownerProfile && (
              <div style={{ padding: 12, borderRadius: 10, background: '#06140c', border: '1px solid var(--border-subtle)', fontSize: '0.84rem', marginBottom: 12 }}>
                <div><strong>Business:</strong> {pendingResult.ownerProfile.business_name} ({pendingResult.ownerProfile.business_type})</div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                  {pendingResult.ownerProfile.town}, {pendingResult.ownerProfile.ds_division}, {pendingResult.ownerProfile.district}, {pendingResult.ownerProfile.province}
                </div>
                {[1, 2, 3].some((s) => pendingResult.ownerProfile[`profile_photo_${s}`]) && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                      Submitted Business Profile Photos (hidden until Admin review):
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {[1, 2, 3].map((slot) => {
                        const url = pendingResult.ownerProfile[`profile_photo_${slot}`];
                        if (!url) return null;
                        return (
                          <img
                            key={slot}
                            src={assetUrl(url)}
                            alt={`Business Profile Photo ${slot}`}
                            style={{ width: 72, height: 52, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
              <Link to="/login" className="btn btn-primary btn-sm">Go to Login</Link>
              <Link to="/" className="btn btn-secondary btn-sm">Back to Homepage</Link>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Account Type</label>
            <div className="pill-tabs">
              <button
                type="button"
                className={`pill-tab ${form.role === 'customer' ? 'active' : ''}`}
                onClick={() => setForm({ ...form, role: 'customer' })}
              >
                Traveler / Customer
              </button>
              <button
                type="button"
                className={`pill-tab ${form.role === 'business_owner' ? 'active' : ''}`}
                onClick={() => setForm({ ...form, role: 'business_owner' })}
              >
                Business Owner / Partner
              </button>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Full Name / Business Contact *</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Email Address (Optional)</label>
              <input
                type="email"
                className="input"
                placeholder="you@example.lk (optional)"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Phone Number *</label>
              <input
                type="tel"
                className="input"
                placeholder="+94 77 123 4567 or 077 123 4567"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>WhatsApp Number</label>
              <input
                className="input"
                placeholder="+94 77 123 4567"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Password (min 6 characters) *</label>
            <input
              type="password"
              className="input"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          {form.role === 'business_owner' && (
            <div
              style={{
                marginTop: 6,
                padding: 16,
                borderRadius: 12,
                background: '#06140c',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--green-bright)', fontWeight: 700, fontSize: '0.96rem' }}>
                <Building2 size={16} /> Business Profile Details
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Business Name *</label>
                  <input
                    className="input"
                    placeholder="e.g., Serendib Tours & Fleet"
                    value={businessForm.business_name}
                    onChange={(e) => setBusinessForm({ ...businessForm, business_name: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Business Type *</label>
                  <select
                    className="select"
                    value={businessForm.business_type}
                    onChange={(e) => setBusinessForm({ ...businessForm, business_type: e.target.value })}
                    required
                  >
                    {BUSINESS_TYPE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Business Registration Number (Optional)</label>
                  <input
                    className="input"
                    placeholder="SLTDA / BR Registration No."
                    value={businessForm.registration_number}
                    onChange={(e) => setBusinessForm({ ...businessForm, registration_number: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Business Address *</label>
                  <input
                    className="input"
                    placeholder="Street address & landmark"
                    value={businessForm.address}
                    onChange={(e) => setBusinessForm({ ...businessForm, address: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label style={{ marginBottom: 4 }}>Business Location (Sri Lanka) *</label>
                <LocationCascader
                  value={businessLoc}
                  onChange={setBusinessLoc}
                  includeSpecificPlace={false}
                  compact
                  required
                />
              </div>

              <div className="field">
                <label>Business Description (Optional)</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Briefly describe your hospitality, vehicle rental, tour, or marketplace business..."
                  value={businessForm.business_description}
                  onChange={(e) => setBusinessForm({ ...businessForm, business_description: e.target.value })}
                />
              </div>

              <div
                style={{
                  marginTop: 4,
                  padding: 12,
                  borderRadius: 10,
                  background: '#040d08',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--green-bright)', fontWeight: 700, fontSize: '0.9rem' }}>
                    <Camera size={15} /> Business Profile Photos (Optional — up to 3 photos)
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    JPG, JPEG, PNG, WEBP • Max 5 MB each • Reviewed by Admin before public display
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 10 }}>
                  {[1, 2, 3].map((slot) => {
                    const slotState = profilePhotos[slot];
                    return (
                      <div
                        key={slot}
                        style={{
                          padding: 10,
                          borderRadius: 10,
                          background: '#06140c',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>Photo {slot}</div>
                        <div
                          style={{
                            height: 100,
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: '#020805',
                            border: '1px dashed var(--border-subtle)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {slotState?.preview ? (
                            <img
                              src={slotState.preview}
                              alt={`Business Profile Photo ${slot} Preview`}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>No photo selected</span>
                          )}
                        </div>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="input"
                          style={{ fontSize: '0.76rem', padding: 6 }}
                          aria-label={`Business Profile Photo ${slot}`}
                          onChange={(e) => handleProfilePhotoChange(slot, e)}
                        />
                        {slotState?.preview && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => clearProfilePhoto(slot)}
                          >
                            Remove Photo {slot}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <UserPlus size={16} /> {submitting ? 'Submitting Registration...' : 'Submit Registration for Admin Approval'}
          </button>
        </form>
        )}

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}
