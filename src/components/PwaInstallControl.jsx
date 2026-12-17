import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'atoz_pwa_install_dismissed_v1';

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
}

function isIosSafariBrowser() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isWebkit = /WebKit/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isWebkit && !isOtherIosBrowser;
}

export function PwaInstallButton({ className = 'btn btn-secondary btn-sm', onInstalled }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const iosEligible = !deferredPrompt && !installed && !dismissed && isIosSafariBrowser();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosTip(false);
      onInstalled?.();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [onInstalled]);

  if (installed) return null;

  if (deferredPrompt) {
    const handleInstallClick = async () => {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setInstalled(true);
        }
      } catch {
        // Ignore cancelled prompt errors.
      } finally {
        setDeferredPrompt(null);
        onInstalled?.();
      }
    };

    return (
      <button
        type="button"
        onClick={handleInstallClick}
        className={className}
        aria-label="Install A to Z Tour Guide app"
        title="Install A to Z Tour Guide app"
      >
        <Download size={14} />
        <span>Install App</span>
      </button>
    );
  }

  if (iosEligible) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setShowIosTip((prev) => !prev)}
          className={className}
          aria-expanded={showIosTip}
          aria-label="How to install on iPhone or iPad"
        >
          <Share size={14} />
          <span>Install App</span>
        </button>
        {showIosTip && (
          <span
            role="status"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              fontSize: '0.78rem',
            }}
          >
            Tap Share then &ldquo;Add to Home Screen&rdquo;
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                setShowIosTip(false);
                try {
                  window.localStorage.setItem(DISMISS_KEY, '1');
                } catch {
                  // Ignore storage errors.
                }
              }}
              aria-label="Dismiss install hint"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#065f46',
                cursor: 'pointer',
                padding: 2,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <X size={13} />
            </button>
          </span>
        )}
      </div>
    );
  }

  return null;
}
