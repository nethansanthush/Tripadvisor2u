import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, ExternalLink, Info, Share, Smartphone } from 'lucide-react';
import { assetUrl } from '../lib/api';
import { usePwaInstall } from '../components/PwaInstallControl';

export function InstallPage() {
  const { installed, canPrompt, isIosSafari, promptOutcome, promptInstall } = usePwaInstall();
  const [installing, setInstalling] = useState(false);
  const [manualFallbackShown, setManualFallbackShown] = useState(false);

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      const result = await promptInstall();
      if (!result.available) {
        setManualFallbackShown(true);
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <section
      style={{
        background: '#ffffff',
        padding: '40px 16px 64px',
        minHeight: 'calc(100vh - 180px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 520,
          margin: '0 auto',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 20,
          padding: '32px 24px',
          boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 88,
            height: 88,
            margin: '0 auto 18px',
            borderRadius: 22,
            overflow: 'hidden',
            border: '2px solid #d1fae5',
            boxShadow: '0 6px 18px rgba(5, 150, 105, 0.14)',
            background: '#ffffff',
          }}
        >
          <img
            src={assetUrl('/assets/atoz-tour-guide-logo.jpg')}
            alt="A to Z Tour Guide Official Logo"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 999,
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: '0.8rem',
            fontWeight: 600,
            marginBottom: 14,
          }}
        >
          <Smartphone size={14} />
          Sri Lanka Travel Directory App
        </span>

        <h1
          style={{
            margin: '0 0 10px',
            fontSize: 'clamp(1.5rem, 4vw, 1.95rem)',
            lineHeight: 1.2,
            color: '#0f172a',
          }}
        >
          Install A to Z Tour Guide
        </h1>

        <p
          style={{
            margin: '0 0 24px',
            color: '#475569',
            fontSize: '0.97rem',
            lineHeight: 1.55,
          }}
        >
          Add A to Z Tour Guide to your device for fast, app-style access to Sri Lankan hotels, restaurants, attractions, transport, tours, and marketplace shops.
        </p>

        {installed ? (
          <div
            role="status"
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: 14,
              padding: '18px 16px',
              marginBottom: 20,
              color: '#065f46',
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={28} style={{ margin: '0 auto 8px', display: 'block', color: '#059669' }} />
            <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 4 }}>
              A to Z Tour Guide is already installed.
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#047857' }}>
              {promptOutcome === 'accepted'
                ? 'Installation completed. You can launch A to Z Tour Guide from your home screen or desktop app launcher.'
                : 'You can open it directly from your home screen or continue browsing here.'}
            </p>
          </div>
        ) : isIosSafari ? (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '20px 18px',
              marginBottom: 22,
              textAlign: 'left',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 700,
                color: '#065f46',
                fontSize: '1rem',
                marginBottom: 12,
              }}
            >
              <Share size={18} />
              <span>Add A to Z Tour Guide to your Home Screen</span>
            </div>
            <ol
              style={{
                margin: 0,
                paddingLeft: 20,
                color: '#1e293b',
                fontSize: '0.95rem',
                lineHeight: 1.75,
              }}
            >
              <li>Tap the Share button.</li>
              <li>
                Select <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong>.
              </li>
            </ol>
          </div>
        ) : (
          <div style={{ marginBottom: 22 }}>
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="btn btn-primary"
              style={{
                width: '100%',
                minHeight: 52,
                fontSize: '1.05rem',
                fontWeight: 700,
                justifyContent: 'center',
                borderRadius: 12,
              }}
            >
              <Download size={19} />
              <span>{installing ? 'Opening Install Prompt...' : 'Install App'}</span>
            </button>

            {(manualFallbackShown || !canPrompt) && (
              <div
                role="note"
                style={{
                  marginTop: 14,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '12px 14px',
                  textAlign: 'left',
                  fontSize: '0.88rem',
                  color: '#475569',
                  lineHeight: 1.5,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <Info size={18} style={{ color: '#059669', flexShrink: 0, marginTop: 2 }} />
                <span>
                  {promptOutcome === 'dismissed'
                    ? 'Install prompt was closed. You can tap Install App again or install A to Z Tour Guide from your browser menu when supported.'
                    : canPrompt
                      ? 'Tap Install App above to open your browser’s installation prompt.'
                      : 'If your browser does not display an automatic install prompt right now, you can install A to Z Tour Guide directly from your browser menu (e.g. "Install app" or "Add to Home screen") when supported.'}
                </span>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-secondary" style={{ minHeight: 44, padding: '0 18px' }}>
            <ExternalLink size={16} />
            <span>Open A to Z Tour Guide</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
