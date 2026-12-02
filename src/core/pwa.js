import { resolveAsset } from './root.js';
import { t, isAr, escapeHtml } from './i18n.js';
import { showStatusToast } from './share.js';

let deferredPrompt = null;
const promptListeners = new Set();

export function isStandaloneApp() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function hasInstallPrompt() {
  return Boolean(deferredPrompt);
}

export function onInstallAvailability(fn) {
  promptListeners.add(fn);
  return () => promptListeners.delete(fn);
}

export async function triggerInstallOrGuide() {
  if (deferredPrompt) {
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res?.outcome === 'accepted') {
      deferredPrompt = null;
      removeBanner();
      promptListeners.forEach((fn) => fn(false));
    }
    return;
  }
  openPwaGuideModal();
}

function removeBanner() {
  const b = document.getElementById('mks-pwa-banner');
  if (b) b.remove();
}

function renderInstallBanner() {
  if (isStandaloneApp() || !deferredPrompt || sessionStorage.getItem('mks_pwa_dismissed')) return;
  if (document.getElementById('mks-pwa-banner')) return;

  const banner = document.createElement('aside');
  banner.id = 'mks-pwa-banner';
  banner.className = 'pwa-banner liquid-glass';
  banner.innerHTML = `
    <div class="hub-icon" style="flex-shrink:0; width:2.3rem; height:2.3rem;">
      <i class="fas fa-mobile-alt"></i>
    </div>
    <div style="flex:1; min-width:0;">
      <div style="font-size:0.86rem; font-weight:700;">${escapeHtml(t('pwa_title'))}</div>
      <div style="font-size:0.75rem; color:var(--text-secondary);">${escapeHtml(t('pwa_desc'))}</div>
    </div>
    <div style="display:flex; gap:0.4rem; flex-shrink:0;">
      <button type="button" class="btn btn-gold btn-sm" id="pwa-banner-install">${escapeHtml(t('pwa_btn'))}</button>
      <button type="button" class="btn-icon" style="min-width:1.9rem;height:1.9rem;" id="pwa-banner-close" aria-label="${escapeHtml(t('pwa_dismiss'))}">
        <i class="fas fa-times"></i>
      </button>
    </div>
  `;

  document.body.appendChild(banner);
  banner.querySelector('#pwa-banner-install').addEventListener('click', triggerInstallOrGuide);
  banner.querySelector('#pwa-banner-close').addEventListener('click', () => {
    sessionStorage.setItem('mks_pwa_dismissed', '1');
    banner.remove();
  });
}

export function openPwaGuideModal() {
  const existing = document.getElementById('mks-pwa-modal');
  if (existing) existing.remove();
  const ar = isAr();

  const modal = document.createElement('div');
  modal.id = 'mks-pwa-modal';
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal-panel liquid-glass" style="max-width:540px;">
      <div class="modal-header">
        <div>
          <span class="chip chip-cyan"><i class="fas fa-mobile-alt"></i> PWA · Android up to 17 / iOS / Desktop</span>
          <h3 class="modal-title" style="margin-top:0.5rem;">${escapeHtml(t('pwa_title'))}</h3>
        </div>
        <button type="button" class="btn-icon" id="pwa-modal-close" aria-label="Close"><i class="fas fa-times"></i></button>
      </div>
      <p style="color:var(--text-secondary); margin-bottom:1.1rem; font-size:0.92rem;">${escapeHtml(t('pwa_desc'))}</p>

      ${deferredPrompt ? `
        <button type="button" class="btn btn-gold" id="pwa-modal-direct" style="width:100%; margin-bottom:1rem;">
          <i class="fas fa-download"></i> ${escapeHtml(t('pwa_btn'))}
        </button>
      ` : ''}

      <div style="display:grid; gap:0.75rem;">
        <div class="liquid-glass" style="padding:0.95rem; border-radius:16px;">
          <div style="font-weight:700; margin-bottom:0.3rem; color:var(--accent-gold);"><i class="fab fa-android"></i> Android (Chrome / Edge — Android 12 to 17)</div>
          <p style="font-size:0.85rem; color:var(--text-secondary);">${ar
            ? 'افتح قائمة المتصفح (⋮) ثم اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية". يدعم التطبيق الأيقونات التكيفية ووضع Edge-to-Edge.'
            : 'Tap the browser menu (⋮) and choose "Install app" or "Add to Home screen". Supports adaptive icons and edge-to-edge display.'}</p>
        </div>
        <div class="liquid-glass" style="padding:0.95rem; border-radius:16px;">
          <div style="font-weight:700; margin-bottom:0.3rem; color:var(--accent-cyan-soft);"><i class="fab fa-apple"></i> iPhone / iPad (Safari)</div>
          <p style="font-size:0.85rem; color:var(--text-secondary);">${ar
            ? 'اضغط زر المشاركة (Share) في Safari ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
            : 'Tap the Share icon in Safari, then tap "Add to Home Screen".'}</p>
        </div>
        <div class="liquid-glass" style="padding:0.95rem; border-radius:16px;">
          <div style="font-weight:700; margin-bottom:0.3rem;"><i class="fas fa-desktop"></i> Desktop (Windows / macOS)</div>
          <p style="font-size:0.85rem; color:var(--text-secondary);">${ar
            ? 'اضغط أيقونة التثبيت في شريط العنوان أعلى المتصفح لتشغيل الموقع كبرنامج مستقل.'
            : 'Click the Install App icon in your browser address bar to launch MKS.Tech as a standalone desktop app.'}</p>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector('#pwa-modal-close').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
  const directBtn = modal.querySelector('#pwa-modal-direct');
  if (directBtn) {
    directBtn.addEventListener('click', async () => {
      modal.remove();
      await triggerInstallOrGuide();
    });
  }
}

export function initPwaAndNetwork() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    promptListeners.forEach((fn) => fn(true));
    renderInstallBanner();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    removeBanner();
    promptListeners.forEach((fn) => fn(false));
  });

  window.addEventListener('offline', () => {
    showStatusToast({ title: t('offline_title'), desc: t('offline_desc'), variant: 'danger', timeout: 4500 });
  });

  window.addEventListener('online', () => {
    showStatusToast({ title: t('online_title'), desc: t('online_desc'), variant: 'emerald', timeout: 3000 });
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update()).catch(() => {});
    }
  });

  // Register Service Worker ensuring offline mode NEVER blocks fresh updates when online
  if ('serviceWorker' in navigator) {
    const registerSw = async () => {
      try {
        const swUrl = resolveAsset('sw.js');
        const hadController = Boolean(navigator.serviceWorker.controller);
        let refreshing = false;

        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (hadController && !refreshing) {
            refreshing = true;
            window.location.reload();
          }
        });

        const reg = await navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' });

        // Force update check immediately on entry and whenever tab becomes visible
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine) {
            reg.update().catch(() => {});
          }
        });
      } catch (err) {
        console.warn('ServiceWorker registration skipped:', err);
      }
    };

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }
  }
}
