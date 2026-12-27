import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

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

const pwaStore = {
  deferredPrompt: null,
  installed: isStandaloneMode(),
  promptOutcome: null,
  listeners: new Set(),
  initialized: false,
};

function notifyPwaListeners() {
  pwaStore.listeners.forEach((fn) => fn());
}

function initPwaStoreListeners() {
  if (typeof window === 'undefined' || pwaStore.initialized) return;
  pwaStore.initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pwaStore.deferredPrompt = event;
    pwaStore.promptOutcome = null;
    notifyPwaListeners();
  });

  window.addEventListener('appinstalled', () => {
    pwaStore.installed = true;
    pwaStore.deferredPrompt = null;
    pwaStore.promptOutcome = 'accepted';
    notifyPwaListeners();
  });
}

initPwaStoreListeners();

export async function triggerPwaInstallPrompt() {
  const promptEvent = pwaStore.deferredPrompt;
  if (!promptEvent) {
    return { available: false, outcome: null };
  }
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    const outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
    pwaStore.promptOutcome = outcome;
    if (outcome === 'accepted') {
      pwaStore.installed = true;
    }
    return { available: true, outcome };
  } catch {
    return { available: false, outcome: null };
  } finally {
    pwaStore.deferredPrompt = null;
    notifyPwaListeners();
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPwaStoreListeners();
    const sync = () => setTick((t) => t + 1);
    pwaStore.listeners.add(sync);
    return () => {
      pwaStore.listeners.delete(sync);
    };
  }, []);

  return {
    installed: pwaStore.installed || isStandaloneMode(),
    canPrompt: Boolean(pwaStore.deferredPrompt),
    isIosSafari: isIosSafariBrowser(),
    promptOutcome: pwaStore.promptOutcome,
    promptInstall: triggerPwaInstallPrompt,
  };
}

export function PwaInstallButton({ className = 'btn btn-secondary btn-sm', onInstalled }) {
  const { installed, canPrompt, isIosSafari, promptInstall } = usePwaInstall();
  const { t } = useLanguage();
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (installed) return null;

  if (canPrompt) {
    const handleInstallClick = async () => {
      await promptInstall();
      onInstalled?.();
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
        <span>{t('navInstallApp')}</span>
      </button>
    );
  }

  if (isIosSafari && !dismissed) {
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
          <span>{t('navInstallApp')}</span>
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
