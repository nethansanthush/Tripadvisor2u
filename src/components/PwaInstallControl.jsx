import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const DISMISS_KEY = 'atoz_pwa_install_dismissed_v1';

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)')?.matches ||
    window.navigator.standalone === true ||
    document.referrer?.startsWith('android-app://')
  );
}

function getUserAgent() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return '';
  return navigator.userAgent || '';
}

function isIosDevice(ua = getUserAgent()) {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function detectInAppBrowser(ua = getUserAgent()) {
  if (!ua) return { isInAppBrowser: false, inAppAppName: '' };
  if (/Instagram/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'Instagram' };
  if (/Messenger|Orca-Android/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'Messenger' };
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'Facebook' };
  if (/WhatsApp/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'WhatsApp' };
  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'TikTok' };
  if (/Line\//i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'LINE' };
  if (/MicroMessenger/i.test(ua)) return { isInAppBrowser: true, inAppAppName: 'WeChat' };
  if (/Snapchat|LinkedInApp|Twitter/i.test(ua)) return { isInAppBrowser: true, inAppAppName: '' };
  if (/; wv\)/i.test(ua)) return { isInAppBrowser: true, inAppAppName: '' };
  return { isInAppBrowser: false, inAppAppName: '' };
}

function isIosSafariBrowser(ua = getUserAgent()) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isIos = isIosDevice(ua);
  const isWebkit = /WebKit/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const { isInAppBrowser } = detectInAppBrowser(ua);
  return isIos && isWebkit && !isOtherIosBrowser && !isInAppBrowser;
}

export function detectPwaEnvironment(ua = getUserAgent()) {
  const isIos = isIosDevice(ua);
  const isAndroid = /Android/i.test(ua);
  const { isInAppBrowser, inAppAppName } = detectInAppBrowser(ua);
  const isIosSafari = isIosSafariBrowser(ua);
  return {
    isIos,
    isAndroid,
    isInAppBrowser,
    inAppAppName,
    isIosSafari,
  };
}

const pwaStore = {
  deferredPrompt: typeof window !== 'undefined' ? window.__atozDeferredInstallPrompt || null : null,
  installed: isStandaloneMode() || (typeof window !== 'undefined' && Boolean(window.__atozPwaInstalled)),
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

  if (window.__atozDeferredInstallPrompt && !pwaStore.deferredPrompt) {
    pwaStore.deferredPrompt = window.__atozDeferredInstallPrompt;
  }
  if (window.__atozPwaInstalled) {
    pwaStore.installed = true;
  }

  const handleBeforeInstallPrompt = (event) => {
    event.preventDefault();
    window.__atozDeferredInstallPrompt = event;
    pwaStore.deferredPrompt = event;
    pwaStore.promptOutcome = null;
    notifyPwaListeners();
  };

  const handleEarlyCapturedPrompt = () => {
    if (window.__atozDeferredInstallPrompt && !pwaStore.deferredPrompt) {
      pwaStore.deferredPrompt = window.__atozDeferredInstallPrompt;
      pwaStore.promptOutcome = null;
      notifyPwaListeners();
    }
  };

  const handleAppInstalled = () => {
    window.__atozPwaInstalled = true;
    window.__atozDeferredInstallPrompt = null;
    pwaStore.installed = true;
    pwaStore.deferredPrompt = null;
    pwaStore.promptOutcome = 'accepted';
    notifyPwaListeners();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('atoz:beforeinstallprompt', handleEarlyCapturedPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('atoz:appinstalled', handleAppInstalled);

  const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
  if (standaloneQuery?.addEventListener) {
    standaloneQuery.addEventListener('change', (e) => {
      if (e.matches) {
        handleAppInstalled();
      }
    });
  }
}

initPwaStoreListeners();

export async function triggerPwaInstallPrompt() {
  const promptEvent =
    pwaStore.deferredPrompt ||
    (typeof window !== 'undefined' ? window.__atozDeferredInstallPrompt : null);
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
      if (typeof window !== 'undefined') {
        window.__atozPwaInstalled = true;
      }
    }
    return { available: true, outcome };
  } catch {
    return { available: false, outcome: null };
  } finally {
    pwaStore.deferredPrompt = null;
    if (typeof window !== 'undefined') {
      window.__atozDeferredInstallPrompt = null;
    }
    notifyPwaListeners();
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPwaStoreListeners();
    const sync = () => setTick((t) => t + 1);
    pwaStore.listeners.add(sync);
    sync();
    return () => {
      pwaStore.listeners.delete(sync);
    };
  }, []);

  const env = detectPwaEnvironment();
  const deferred =
    pwaStore.deferredPrompt ||
    (typeof window !== 'undefined' ? window.__atozDeferredInstallPrompt : null);

  return {
    installed: pwaStore.installed || isStandaloneMode(),
    canPrompt: Boolean(deferred),
    isIosSafari: env.isIosSafari,
    isIos: env.isIos,
    isAndroid: env.isAndroid,
    isInAppBrowser: env.isInAppBrowser,
    inAppAppName: env.inAppAppName,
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
        aria-label={t('pwaInstallAria')}
        title={t('pwaInstallAria')}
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
          aria-label={t('pwaInstallIosAria')}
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
            {t('pwaInstallIosTip')}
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
              aria-label={t('pwaDismissHint')}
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
