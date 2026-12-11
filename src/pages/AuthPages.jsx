import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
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

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>Email or Admin Username</label>
            <input
              type="text"
              className="input"
              placeholder="admin, nilan1616@gmail.com, or you@example.lk"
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
        </form>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 8 }}>
            Seeded Verification Accounts (click to pre-fill):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('customer@trip2u.lk', 'Customer@2026!')}>
              Customer Demo
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('owner@trip2u.lk', 'Owner@2026!')}>
              Business Owner Demo
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin', 'NSE@123nm')}>
              Admin Demo
            </button>
          </div>
        </div>

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          New to Tripadvisor 2U?{' '}
          <Link to="/register" style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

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
  const [error, setError] = useState('');
  const [pendingResult, setPendingResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const data = await register(form);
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
    <div className="container section" style={{ maxWidth: 560 }}>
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
              Account: <strong>{pendingResult.user?.email}</strong> ({pendingResult.user?.role?.replace('_', ' ')})
            </p>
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
              <label>Email Address *</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input
                className="input"
                placeholder="+94 77 123 4567"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
