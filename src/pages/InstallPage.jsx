import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Copy, Download, ExternalLink, Info, Share, Smartphone } from 'lucide-react';
import { assetUrl } from '../lib/api';
import { usePwaInstall } from '../components/PwaInstallControl';
import { useLanguage } from '../context/LanguageContext';

export function InstallPage() {
  const { t } = useLanguage();
  const {
    installed,
    canPrompt,
    isIosSafari,
    isIos,
    isAndroid,
    isInAppBrowser,
    inAppAppName,
    promptOutcome,
    promptInstall,
  } = usePwaInstall();
  const [installing, setInstalling] = useState(false);
  const [manualFallbackShown, setManualFallbackShown] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const installUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://atoztourguide.com/install';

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

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(installUrl);
      } else {
        const input = document.createElement('input');
        input.value = installUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard API may be blocked in restricted WebViews.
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
            src={assetUrl('/assets/atoz-tour-guide-logo.jpg?v=4')}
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
          {t('installBadge')}
        </span>

        <h1
          style={{
            margin: '0 0 10px',
            fontSize: 'clamp(1.5rem, 4vw, 1.95rem)',
            lineHeight: 1.2,
            color: '#0f172a',
          }}
        >
          {t('installTitle') || 'Install A to Z Tour Guide'}
        </h1>

        <p
          style={{
            margin: '0 0 24px',
            color: '#475569',
            fontSize: '0.97rem',
            lineHeight: 1.55,
          }}
        >
          {t('installLead')}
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
              {t('installAlreadyInstalled') || 'A to Z Tour Guide is already installed.'}
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#047857' }}>
              {promptOutcome === 'accepted'
                ? t('installCompletedNote')
                : t('installAlreadyNote')}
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
              textAlign: 'start',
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
              <span>{t('installIosHeading') || 'Add A to Z Tour Guide to your Home Screen'}</span>
            </div>
            <ol
              style={{
                margin: 0,
                paddingInlineStart: 20,
                color: '#1e293b',
                fontSize: '0.95rem',
                lineHeight: 1.75,
              }}
            >
              <li>{t('installIosStep1') || 'Tap the Share button.'}</li>
              <li>{t('installIosStep2') || 'Select Add to Home Screen.'}</li>
              <li>{t('installIosStep3') || 'Tap Add.'}</li>
            </ol>
          </div>
        ) : isInAppBrowser ? (
          <div
            role="region"
            aria-label={t('installInAppHeading')}
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 14,
              padding: '20px 18px',
              marginBottom: 22,
              textAlign: 'start',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 700,
                color: '#92400e',
                fontSize: '1rem',
                marginBottom: 8,
              }}
            >
              <Info size={18} style={{ flexShrink: 0 }} />
              <span>
                {inAppAppName
                  ? `${t('installInAppHeading')} (${inAppAppName})`
                  : t('installInAppHeading')}
              </span>
            </div>
            <p style={{ margin: '0 0 12px', color: '#78350f', fontSize: '0.9rem', lineHeight: 1.55 }}>
              {t('installInAppNote')}
            </p>
            <ol
              style={{
                margin: '0 0 16px',
                paddingInlineStart: 20,
                color: '#1e293b',
                fontSize: '0.92rem',
                lineHeight: 1.7,
              }}
            >
              <li>{t('installInAppStep1')}</li>
              <li>{t('installInAppStep2')}</li>
              <li>{t('installInAppStep3')}</li>
            </ol>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn btn-primary"
                style={{ flex: '1 1 170px', minHeight: 44, justifyContent: 'center' }}
              >
                {copiedLink ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedLink ? t('installLinkCopied') : t('installCopyLink')}</span>
              </button>
              <a
                href={installUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{ flex: '1 1 150px', minHeight: 44, justifyContent: 'center' }}
              >
                <ExternalLink size={16} />
                <span>{t('installTryOpenBrowser')}</span>
              </a>
            </div>
          </div>
        ) : isIos ? (
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: 14,
              padding: '20px 18px',
              marginBottom: 22,
              textAlign: 'start',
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
              <span>{t('installIosHeading') || 'Add A to Z Tour Guide to your Home Screen'}</span>
            </div>
            <ol
              style={{
                margin: '0 0 12px',
                paddingInlineStart: 20,
                color: '#1e293b',
                fontSize: '0.95rem',
                lineHeight: 1.75,
              }}
            >
              <li>{t('installIosStep1') || 'Tap the Share button.'}</li>
              <li>{t('installIosStep2') || 'Select Add to Home Screen.'}</li>
              <li>{t('installIosStep3') || 'Tap Add.'}</li>
            </ol>
            <p style={{ margin: '0 0 12px', color: '#475569', fontSize: '0.86rem', lineHeight: 1.5 }}>
              {t('installIosOtherBrowserNote')}
            </p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="btn btn-secondary"
              style={{ width: '100%', minHeight: 42, justifyContent: 'center' }}
            >
              {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              <span>{copiedLink ? t('installLinkCopied') : t('installCopyLink')}</span>
            </button>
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
              <span>{installing ? t('installOpeningPrompt') : (t('installBtn') || 'Install App')}</span>
            </button>

            {(manualFallbackShown || !canPrompt) && (
              <div
                role="note"
                style={{
                  marginTop: 14,
                  background: manualFallbackShown ? '#ecfdf5' : '#f8fafc',
                  border: manualFallbackShown ? '1.5px solid #059669' : '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '14px 16px',
                  textAlign: 'start',
                  fontSize: '0.88rem',
                  color: '#334155',
                  lineHeight: 1.55,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    fontWeight: 700,
                    color: '#065f46',
                    marginBottom: 8,
                  }}
                >
                  <Info size={18} style={{ color: '#059669', flexShrink: 0, marginTop: 2 }} />
                  <span>
                    {promptOutcome === 'dismissed'
                      ? t('installDismissedNote')
                      : manualFallbackShown
                        ? t('installPromptUnavailableHeading')
                        : isAndroid
                          ? t('installAndroidGuideTitle')
                          : t('installDesktopGuideTitle')}
                  </span>
                </div>
                <ol
                  style={{
                    margin: '0 0 12px',
                    paddingInlineStart: 20,
                    color: '#1e293b',
                    fontSize: '0.88rem',
                    lineHeight: 1.65,
                  }}
                >
                  <li>{isAndroid ? t('installAndroidStep1') : t('installDesktopStep1')}</li>
                  <li>{isAndroid ? t('installAndroidStep2') : t('installDesktopStep2')}</li>
                  <li>{isAndroid ? t('installAndroidStep3') : t('installDesktopStep3')}</li>
                </ol>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', minHeight: 38, justifyContent: 'center' }}
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedLink ? t('installLinkCopied') : t('installCopyLink')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-secondary" style={{ minHeight: 44, padding: '0 18px' }}>
            <ExternalLink size={16} />
            <span>{t('installOpenSite')}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
