import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { LogIn, UserPlus, KeyRound, MailCheck, Building2, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, assetUrl } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { LocationCascader } from '../components/LocationCascader';
import { BusinessMapLocationPicker } from '../components/BusinessMapLocationPicker';
import { useLanguage } from '../context/LanguageContext';
import { parseGoogleMapsUrl, parseMapCoordinates, buildGoogleMapsPlaceUrl } from '../../shared/mapsLocation';

export function LoginPage() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [infoMsg] = useState(
    location.state?.resetSuccessMessage ||
      (searchParams.get('reset') === 'success'
        ? t('authPasswordResetSuccessMsg')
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
          <BrandLogo size="lg" subtitle={t('authLoginSubtitle')} to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>{t('authWelcomeBack')}</h1>
        <p style={{ margin: '0 0 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {t('authLoginDesc')}
        </p>

        {infoMsg && <div className="alert alert-success">{infoMsg}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>{t('authIdentifierLabel')}</label>
            <input
              type="text"
              className="input"
              placeholder={t('authIdentifierPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>{t('authPasswordLabel')}</label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <LogIn size={16} /> {submitting ? t('authSigningIn') : t('navLogin')}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <Link to="/forgot-password" className="btn btn-secondary btn-sm">
              <KeyRound size={13} /> {t('authForgotPassword')}
            </Link>
            <Link to="/reset-password" className="btn btn-secondary btn-sm">
              {t('authHaveResetCode')}
            </Link>
          </div>
        </form>

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          {t('authNewUserPrompt')}{' '}
          <Link to="/register" style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
            {t('authCreateAccountLink')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { t } = useLanguage();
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
          t('authEmailRequestedFallback')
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
          <BrandLogo size="lg" subtitle={t('authForgotSubtitle')} to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>{t('authForgotTitle')}</h1>
        <p style={{ margin: '0 0 14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {t('authForgotDesc')}
        </p>

        <div className="alert alert-info" style={{ fontSize: '0.83rem', marginBottom: 14 }}>
          <strong>{t('authPhoneOnlyResetNotePrefix')}</strong> {t('authPhoneOnlyResetNoteBody')}{' '}
          <Link to="/reset-password" style={{ color: 'var(--green-bright)', textDecoration: 'underline' }}>{t('authResetPasswordLink')}</Link>.
        </div>

        {infoMsg && (
          <div className="alert alert-success">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <MailCheck size={17} /> <strong>{t('authEmailRequestedTitle')}</strong>
            </div>
            <div>{infoMsg}</div>
            <div style={{ marginTop: 12 }}>
              <Link
                to={`/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                className="btn btn-primary btn-sm"
              >
                {t('authContinueToReset')}
              </Link>
            </div>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>{t('authRegisteredEmailRequired')}</label>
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
            <KeyRound size={15} /> {submitting ? t('authSendingCode') : t('authSendCode')}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/login" className="btn btn-secondary btn-sm">
              {t('authBackToLogin')}
            </Link>
            <Link
              to={`/reset-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
              className="btn btn-secondary btn-sm"
            >
              {t('authAlreadyHaveCode')}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { t } = useLanguage();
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
      setError(t('authPasswordsMismatch'));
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
          resetSuccessMessage: t('authPasswordResetSuccessMsg'),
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
          <BrandLogo size="lg" subtitle={t('authResetSubtitle')} to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>{t('authResetTitle')}</h1>
        <p style={{ margin: '0 0 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {t('authResetDesc')}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>{t('authEmailOrPhoneRequired')}</label>
            <input
              type="text"
              className="input"
              placeholder={t('authEmailOrPhonePlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>{t('authTokenRequired')}</label>
            <input
              type="text"
              className="input"
              placeholder={t('authTokenPlaceholder')}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>{t('authNewPasswordRequired')}</label>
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
            <label>{t('authConfirmPasswordRequired')}</label>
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
            <KeyRound size={15} /> {submitting ? t('authUpdatingPassword') : t('authResetPasswordLink')}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/forgot-password" className="btn btn-secondary btn-sm">
              {t('authSendCode')}
            </Link>
            <Link to="/login" className="btn btn-secondary btn-sm">
              {t('authBackToLogin')}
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
  const { t, tBusinessType, tStatus, tProvince, tDistrict, tDsDivision, tGsDivision } = useLanguage();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'business_owner',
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
    country: 'Sri Lanka',
    province: '',
    district: '',
    ds_division: '',
    gn_division_id: '',
    town: '',
  });
  const [businessMapLoc, setBusinessMapLoc] = useState({
    latitude: '',
    longitude: '',
    google_maps_url: '',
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
      setError(`${t('photoLabelPrefix')} ${slot}: ${t('authPhotoInvalidType')}`);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`${t('photoLabelPrefix')} ${slot}: ${t('authPhotoTooLarge')}`);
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
      const urlCheck = parseGoogleMapsUrl(businessMapLoc.google_maps_url);
      if (!urlCheck.valid) {
        setError(urlCheck.error);
        setSubmitting(false);
        return;
      }
      const coordCheck = parseMapCoordinates(businessMapLoc.latitude, businessMapLoc.longitude);
      if (!coordCheck.valid) {
        setError(coordCheck.error);
        setSubmitting(false);
        return;
      }
      const mapPayload = {
        latitude: !coordCheck.empty ? coordCheck.latitude : (urlCheck.coords ? urlCheck.coords.latitude : ''),
        longitude: !coordCheck.empty ? coordCheck.longitude : (urlCheck.coords ? urlCheck.coords.longitude : ''),
        google_maps_url: urlCheck.url || '',
      };

      const hasProfilePhotoFiles =
        form.role === 'business_owner' &&
        [1, 2, 3].some((slot) => Boolean(profilePhotos[slot]?.file));

      let payload;
      if (form.role === 'business_owner' && hasProfilePhotoFiles) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
        Object.entries(businessForm).forEach(([k, v]) => fd.append(k, v ?? ''));
        Object.entries(businessLoc).forEach(([k, v]) => fd.append(k, v ?? ''));
        Object.entries(mapPayload).forEach(([k, v]) => fd.append(k, v ?? ''));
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
                ...mapPayload,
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
          <BrandLogo size="lg" subtitle={t('authRegisterSub')} to={null} />
        </div>
        <h1 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: '1.55rem' }}>{t('authCreateAccountHeading')}</h1>
        <p style={{ margin: '0 0 14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {t('authRegisterRoleNote')}
        </p>

        <div className="alert alert-info" style={{ fontSize: '0.84rem' }}>
          <strong>{t('authMandatoryApprovalPrefix')}</strong> {t('authMandatoryApprovalBody')}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {pendingResult ? (
          <div>
            <div className="alert alert-success">
              <strong>{t('authRegSubmittedPrefix')} {tStatus(pendingResult.user?.status || 'PENDING')}</strong>
              <p style={{ margin: '6px 0 0' }}>{pendingResult.message}</p>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {t('authAccountLabel')}: <strong>{pendingResult.user?.email || pendingResult.user?.phone}</strong> ({t('businessOwnerLabel')})
            </p>
            {pendingResult.ownerProfile && (
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', fontSize: '0.84rem', marginBottom: 12 }}>
                <div><strong>{t('authBusinessLabel')}:</strong> {pendingResult.ownerProfile.business_name} ({tBusinessType(pendingResult.ownerProfile.business_type)})</div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                  {[
                    pendingResult.ownerProfile.town,
                    pendingResult.ownerProfile.gn_division ? tGsDivision(pendingResult.ownerProfile.gn_division) : '',
                    pendingResult.ownerProfile.ds_division ? tDsDivision(pendingResult.ownerProfile.ds_division) : '',
                    pendingResult.ownerProfile.district ? tDistrict(pendingResult.ownerProfile.district) : '',
                    pendingResult.ownerProfile.province ? tProvince(pendingResult.ownerProfile.province) : '',
                  ].filter(Boolean).join(', ')}
                </div>
                {(pendingResult.ownerProfile.latitude !== null || pendingResult.ownerProfile.google_maps_url) && (() => {
                  const mapLink = buildGoogleMapsPlaceUrl(
                    pendingResult.ownerProfile.latitude,
                    pendingResult.ownerProfile.longitude,
                    pendingResult.ownerProfile.google_maps_url
                  );
                  return (
                    <div style={{ marginTop: 4, fontSize: '0.8rem', color: 'var(--green-bright)' }}>
                      {pendingResult.ownerProfile.latitude !== null && pendingResult.ownerProfile.longitude !== null
                        ? `${t('coordinatesLabel')}: ${pendingResult.ownerProfile.latitude}, ${pendingResult.ownerProfile.longitude} `
                        : ''}
                      {mapLink && (
                        <a href={mapLink} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline', color: 'var(--green-bright)', fontWeight: 600 }}>
                          {t('viewOnGoogleMaps')}
                        </a>
                      )}
                    </div>
                  );
                })()}
                {[1, 2, 3].some((s) => pendingResult.ownerProfile[`profile_photo_${s}`]) && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                      {t('authSubmittedPhotosNote')}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {[1, 2, 3].map((slot) => {
                        const url = pendingResult.ownerProfile[`profile_photo_${slot}`];
                        if (!url) return null;
                        return (
                          <img
                            key={slot}
                            src={assetUrl(url)}
                            alt={`${t('photoLabelPrefix')} ${slot}`}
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
              <Link to="/login" className="btn btn-primary btn-sm">{t('authGoToLogin')}</Link>
              <Link to="/" className="btn btn-secondary btn-sm">{t('backToHomepage')}</Link>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>{t('authAccountTypeLabel')}</label>
            <div className="pill-tabs">
              <span className="pill-tab active" aria-current="true">
                {t('businessOwnerLabel')}
              </span>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>{t('authFullNameContactRequired')}</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('emailOptionalLabel')}</label>
              <input
                type="email"
                className="input"
                placeholder={t('emailOptionalPlaceholder')}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t('phoneRequiredLabel')}</label>
              <input
                type="tel"
                className="input"
                placeholder={t('authPhoneExamplePlaceholder')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>{t('whatsappLabel')}</label>
              <input
                className="input"
                placeholder={t('phonePlaceholder')}
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>{t('authPasswordMin6Required')}</label>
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
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--green-bright)', fontWeight: 700, fontSize: '0.96rem' }}>
                <Building2 size={16} /> {t('authBusinessProfileSection')}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>{t('authBusinessNameRequired')}</label>
                  <input
                    className="input"
                    placeholder={t('authBusinessNamePlaceholder')}
                    value={businessForm.business_name}
                    onChange={(e) => setBusinessForm({ ...businessForm, business_name: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t('authBusinessTypeRequired')}</label>
                  <select
                    className="select"
                    value={businessForm.business_type}
                    onChange={(e) => setBusinessForm({ ...businessForm, business_type: e.target.value })}
                    required
                  >
                    {BUSINESS_TYPE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{tBusinessType(opt)}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>{t('authRegNumberOptional')}</label>
                  <input
                    className="input"
                    placeholder={t('authRegNumberPlaceholder')}
                    value={businessForm.registration_number}
                    onChange={(e) => setBusinessForm({ ...businessForm, registration_number: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>{t('authBusinessAddressRequired')}</label>
                  <input
                    className="input"
                    placeholder={t('authBusinessAddressPlaceholder')}
                    value={businessForm.address}
                    onChange={(e) => setBusinessForm({ ...businessForm, address: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label style={{ marginBottom: 4 }}>{t('authBusinessLocRequired')}</label>
                <LocationCascader
                  value={businessLoc}
                  onChange={setBusinessLoc}
                  includeSpecificPlace={false}
                  selectionMode="town"
                  showOptionalGn={true}
                  compact
                  required
                />
              </div>

              <BusinessMapLocationPicker
                value={businessMapLoc}
                onChange={setBusinessMapLoc}
                locationHint={[
                  businessForm.business_name,
                  businessLoc.town,
                  businessLoc.ds_division,
                  businessLoc.district,
                  businessLoc.country,
                ].filter(Boolean).join(', ')}
              />

              <div className="field">
                <label>{t('authBusinessDescOptional')}</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder={t('authBusinessDescPlaceholder')}
                  value={businessForm.business_description}
                  onChange={(e) => setBusinessForm({ ...businessForm, business_description: e.target.value })}
                />
              </div>

              <div
                style={{
                  marginTop: 4,
                  padding: 12,
                  borderRadius: 10,
                  background: '#ffffff',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--green-bright)', fontWeight: 700, fontSize: '0.9rem' }}>
                    <Camera size={15} /> {t('authProfilePhotosOptional')}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('authPhotoLimitsHint')}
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
                          background: 'var(--surface-subtle)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{t('photoLabelPrefix')} {slot}</div>
                        <div
                          style={{
                            height: 100,
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: 'var(--media-bg)',
                            border: '1px dashed var(--border-subtle)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {slotState?.preview ? (
                            <img
                              src={slotState.preview}
                              alt={`${t('photoLabelPrefix')} ${slot}`}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t('noPhotoSelected')}</span>
                          )}
                        </div>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="input"
                          style={{ fontSize: '0.76rem', padding: 6 }}
                          aria-label={`${t('photoLabelPrefix')} ${slot}`}
                          onChange={(e) => handleProfilePhotoChange(slot, e)}
                        />
                        {slotState?.preview && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => clearProfilePhoto(slot)}
                          >
                            {t('removePhotoPrefix')} {slot}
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
            <UserPlus size={16} /> {submitting ? t('authSubmittingRegistration') : t('authSubmitRegistrationBtn')}
          </button>
        </form>
        )}

        <p style={{ margin: '18px 0 0', textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          {t('authAlreadyRegistered')}{' '}
          <Link to="/login" style={{ color: 'var(--green-bright)', fontWeight: 700 }}>
            {t('authLoginHere')}
          </Link>
        </p>
      </div>
    </div>
  );
}
