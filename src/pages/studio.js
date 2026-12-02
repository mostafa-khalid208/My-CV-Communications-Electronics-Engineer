import { CONFIG } from '../config.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead, setDynamicBrandMeta } from '../core/router.js';
import { routeHref, resolveAsset } from '../core/root.js';
import { renderNavbar } from '../components/navbar.js';
import {
  getPortfolio,
  getArticlesSummary,
  getArticleById,
  getTeachings,
  getLiveOrders,
  invalidateCache
} from '../core/store.js';
import {
  getFirebaseConfig,
  isFirebaseConfigured,
  saveLocalFirebaseConfig,
  clearLocalFirebaseConfig,
  DEFAULT_FIREBASE_CONFIG
} from '../firebase-config.js';
import {
  getCurrentOwner,
  signInOwner,
  signOutOwner,
  resetFirebaseClient,
  saveLivePortfolio,
  saveLiveArticle,
  deleteLiveArticle,
  saveLiveTeaching,
  deleteLiveTeaching,
  saveLiveOrders
} from '../services/firebaseService.js';
import {
  getSyncSettings,
  saveSyncSettings,
  syncArticleStaticOgToGitHub,
  syncTeachingStaticOgToGitHub,
  syncPortfolioToGitHub,
  compressAndUploadImage,
  loadImageElementFromFileOrUrl,
  buildCompactIconDataUrl,
  buildDownloadableIcon512,
  syncSiteIconsAndBrandToGitHub
} from '../services/githubSync.js';
import { showStatusToast } from '../core/share.js';
import { openIconPicker } from '../core/icons.js';
import { buildEmbedHtml, detectEmbedPlatform } from '../core/embeds.js';
import { sanitizeRichHtml } from '../core/security.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function parseHashtags(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return [];
  const tokens = text.includes('#') ? text.split(/[\s,،#\n]+/) : text.split(/[,،\n]+/);
  return [...new Set(tokens.map((s) => s.replace(/^#/, '').trim()).filter(Boolean))];
}

function formatTagsForInput(tags = []) {
  return (Array.isArray(tags) ? tags : [])
    .map((tg) => {
      const clean = String(tg || '').replace(/^#/, '').trim();
      return clean ? `#${clean}` : '';
    })
    .filter(Boolean)
    .join(' ');
}

function wireHashtagPreview(inputEl, previewEl) {
  if (!inputEl || !previewEl) return;
  const update = () => {
    const tags = parseHashtags(inputEl.value);
    previewEl.innerHTML = tags.length
      ? tags.map((tg) => `<span class="chip chip-cyan" style="font-size:0.72rem; padding:0.18rem 0.55rem;">#${escapeHtml(tg)}</span>`).join('')
      : '';
  };
  inputEl.addEventListener('input', update);
  update();
}

function buildFirebaseConfigJsContent(cfg = {}) {
  const safeCfg = {
    apiKey: cfg.apiKey || '',
    authDomain: cfg.authDomain || '',
    projectId: cfg.projectId || '',
    storageBucket: cfg.storageBucket || '',
    messagingSenderId: cfg.messagingSenderId || '',
    appId: cfg.appId || '',
    recaptchaSiteKey: cfg.recaptchaSiteKey || ''
  };
  return `export const DEFAULT_FIREBASE_CONFIG = ${JSON.stringify(safeCfg, null, 2)};\n\nconst STORAGE_KEY = 'mks_firebase_config_override';\nexport function getFirebaseConfig() {\n  try {\n    const r = localStorage.getItem(STORAGE_KEY);\n    if (r) {\n      const parsed = JSON.parse(r);\n      if (parsed && parsed.apiKey && parsed.projectId) return { ...DEFAULT_FIREBASE_CONFIG, ...parsed };\n    }\n  } catch {}\n  return DEFAULT_FIREBASE_CONFIG;\n}\nexport function isFirebaseConfigured() {\n  const c = getFirebaseConfig();\n  return Boolean(c.apiKey && c.projectId && c.authDomain);\n}\nexport function saveLocalFirebaseConfig(c) {\n  localStorage.setItem(STORAGE_KEY, JSON.stringify(c));\n}\nexport function clearLocalFirebaseConfig() {\n  localStorage.removeItem(STORAGE_KEY);\n}\n`;
}

function downloadFirebaseConfigFile(cfg) {
  const blob = new Blob([buildFirebaseConfigJsContent(cfg)], { type: 'application/javascript' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'firebase-config.js';
  a.click();
}

function buildFirestoreRulesSnippet(uid = 'YOUR_OWNER_UID') {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner() {
      return request.auth != null && request.auth.uid == "${uid}";
    }
    match /site/{docId} {
      allow read: if true;
      allow create, update, delete: if isOwner();
    }
    match /articles/{articleId} {
      allow read: if true;
      allow create, update: if isOwner() && (request.resource.data.keys().hasAll(['id', 'title']) || request.resource.data._deleted == true);
      allow delete: if isOwner();
    }
    match /teachings/{teachingId} {
      allow read: if true;
      allow create, update: if isOwner() && (request.resource.data.keys().hasAll(['id', 'title']) || request.resource.data._deleted == true);
      allow delete: if isOwner();
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}`;
}

function handleStudioSaveError(root, owner, ar, err, fallbackTitle = 'Save Error') {
  const msg = String(err?.message || err || 'Unknown error');
  showStatusToast({ title: fallbackTitle, desc: msg, variant: 'danger', timeout: 6500 });

  if (/permission|insufficient/i.test(msg) && root) {
    let box = root.querySelector('#studio-perm-diagnostic');
    if (!box) {
      box = document.createElement('div');
      box.id = 'studio-perm-diagnostic';
      box.className = 'liquid-glass';
      box.style.cssText = 'padding:1.25rem; margin-bottom:1rem; border-color:var(--accent-rose); display:grid; gap:0.75rem;';
      root.prepend(box);
    }
    const uid = owner?.uid || 'YOUR_OWNER_UID';
    const rules = buildFirestoreRulesSnippet(uid);
    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
        <strong style="color:var(--accent-rose); font-size:1rem;">
          <i class="fas fa-exclamation-triangle"></i> ${ar ? 'سبب خطأ (Missing or insufficient permissions) وحله الفوري:' : 'How to fix "Missing or insufficient permissions":'}
        </strong>
        <button type="button" class="btn btn-glass btn-sm" id="perm-close-diag"><i class="fas fa-times"></i></button>
      </div>
      <p style="font-size:0.86rem; color:var(--text-secondary); line-height:1.7;">
        ${ar
          ? `حسابك الحالي (${escapeHtml(owner?.email || '')}) مسجل بنجاح، لكن قاعدة بيانات Firestore لم تُحدَّث قواعدها بعد بهذا الـ User UID أو أن App Check مفعّل بدون Site Key. انسخ القواعد التالية وضعها في <strong>Firebase Console ← Firestore Database ← Rules</strong> ثم اضغط <strong>Publish</strong>:`
          : `Your account (${escapeHtml(owner?.email || '')}) is signed in, but Firestore Rules don't match your UID yet. Paste these rules in <strong>Firebase Console → Firestore → Rules</strong> and click <strong>Publish</strong>:`}
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
        <span class="chip chip-gold">UID: <code>${escapeHtml(uid)}</code></span>
        <button type="button" class="btn btn-cyan btn-sm" id="perm-copy-rules"><i class="fas fa-copy"></i> ${ar ? 'نسخ قواعد Firestore جاهزة بحسابك' : 'Copy Rules With Your UID'}</button>
      </div>
      <pre style="padding:0.75rem; border-radius:10px; background:rgba(0,0,0,0.45); overflow-x:auto; font-size:0.75rem; direction:ltr;"><code>${escapeHtml(rules)}</code></pre>
    `;
    box.querySelector('#perm-close-diag')?.addEventListener('click', () => box.remove());
    box.querySelector('#perm-copy-rules')?.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(rules).catch(() => {});
      showStatusToast({ title: ar ? 'تم نسخ القواعد جاهزة!' : 'Rules copied!', variant: 'emerald' });
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function buildWysiwygToolbar(targetId) {
  return `
    <div class="studio-editor-toolbar" data-editor-for="${targetId}">
      <button type="button" class="btn btn-glass btn-sm" data-cmd="formatBlock" data-val="H3" title="Heading">H3</button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="formatBlock" data-val="H4" title="Subheading">H4</button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="bold" title="Bold"><i class="fas fa-bold"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="italic" title="Italic"><i class="fas fa-italic"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="insertUnorderedList" title="Bullets"><i class="fas fa-list-ul"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="insertOrderedList" title="Numbers"><i class="fas fa-list-ol"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-cmd="formatBlock" data-val="BLOCKQUOTE" title="Quote"><i class="fas fa-quote-right"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-action="link" title="Link"><i class="fas fa-link"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-action="image" title="Image"><i class="fas fa-image"></i></button>
      <button type="button" class="btn btn-glass btn-sm" data-action="math" title="Math Equation">∑</button>
      <button type="button" class="btn btn-glass btn-sm" data-action="hr" title="Divider">—</button>
    </div>
  `;
}

function wireWysiwygToolbars(root) {
  root.querySelectorAll('.studio-editor-toolbar').forEach((bar) => {
    const editor = root.querySelector(`#${bar.dataset.editorFor}`);
    if (!editor) return;
    bar.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        editor.focus();
        const cmd = btn.dataset.cmd;
        const val = btn.dataset.val;
        const action = btn.dataset.action;

        if (cmd) {
          document.execCommand(cmd, false, val || null);
        } else if (action === 'link') {
          const url = prompt('Enter URL (https://...):');
          if (url) document.execCommand('createLink', false, url);
        } else if (action === 'image') {
          const url = prompt('Enter Image URL (https://...):');
          if (url) document.execCommand('insertImage', false, url);
        } else if (action === 'math') {
          const eq = prompt('Enter LaTeX equation (e.g. E = mc^2):');
          if (eq) document.execCommand('insertText', false, ` $$${eq}$$ `);
        } else if (action === 'hr') {
          document.execCommand('insertHorizontalRule', false, null);
        }
      });
    });
  });
}

export async function renderStudioPage(container) {
  const ar = isAr();
  updateRouteHead({
    title: t('nav_studio'),
    description: 'MKS.Tech Owner CMS Studio'
  });

  const configured = isFirebaseConfigured();
  const owner = configured ? await getCurrentOwner() : null;

  if (!configured || !owner) {
    renderAuthAndSetupScreen(container, configured, ar);
    return;
  }

  renderDashboard(container, owner, ar);
}

function renderAuthAndSetupScreen(container, configured, ar) {
  const cfg = getFirebaseConfig();
  const firestoreRules = buildFirestoreRulesSnippet('YOUR_OWNER_UID');

  const GUARD_KEY = 'mks_studio_login_guard';
  function getLoginGuard() {
    try {
      const r = sessionStorage.getItem(GUARD_KEY);
      return r ? JSON.parse(r) : { attempts: 0, lockedUntil: 0 };
    } catch {
      return { attempts: 0, lockedUntil: 0 };
    }
  }
  function saveLoginGuard(state) {
    try {
      sessionStorage.setItem(GUARD_KEY, JSON.stringify(state));
    } catch {}
  }

  container.innerHTML = `
    <div class="container page-enter" style="max-width:760px;">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-shield-alt"></i> ${escapeHtml(t('nav_studio'))}</span>
        <h1 class="page-title text-gradient-gold">${ar ? 'استوديو المالك (إدارة الموقع)' : 'Owner Studio & CMS'}</h1>
        <p class="page-subtitle">${ar ? 'تسجيل الدخول خاص بالمالك فقط لنشر المقالات والكوبونات وتعديل جميع أقسام السيرة الذاتية مباشرة.' : 'Owner-only console to publish articles, coupons, courses, and edit every portfolio section live.'}</p>
      </div>

      ${
        configured
          ? `<form class="liquid-glass" id="studio-login-form" style="padding:1.8rem; display:grid; gap:1rem; margin-bottom:1.5rem;" autocomplete="off">
              <h2 style="font-size:1.25rem; font-weight:700;"><i class="fas fa-lock" style="color:var(--accent-gold);"></i> ${ar ? 'تسجيل دخول المدير (Firebase Auth)' : 'Admin Login (Firebase Auth)'}</h2>
              <div>
                <label style="display:block; font-size:0.84rem; font-weight:600; margin-bottom:0.35rem;">${ar ? 'البريد الإلكتروني للمدير' : 'Admin Email'}</label>
                <input type="email" required autocomplete="email" class="lg-input" id="login-email" value="" placeholder="name@example.com">
              </div>
              <div>
                <label style="display:block; font-size:0.84rem; font-weight:600; margin-bottom:0.35rem;">${ar ? 'كلمة المرور' : 'Password'}</label>
                <input type="password" required autocomplete="current-password" class="lg-input" id="login-pass" placeholder="••••••••">
              </div>
              <button type="submit" class="btn btn-gold" id="login-submit-btn">
                <i class="fas fa-sign-in-alt"></i> ${ar ? 'دخول المالك' : 'Sign In as Owner'}
              </button>
              <div id="login-err" style="color:var(--accent-rose); font-size:0.86rem;"></div>
            </form>`
          : `<div class="liquid-glass" style="padding:1.6rem; margin-bottom:1.5rem; border-color:var(--lg-border-gold);">
              <h2 style="font-size:1.2rem; font-weight:700; color:var(--accent-gold); margin-bottom:0.65rem;">
                <i class="fas fa-fire"></i> ${ar ? 'الخطوة الأولى: ربط مشروع Firebase' : 'Step 1: Connect Your Firebase Project'}
              </h2>
              <p style="color:var(--text-secondary); font-size:0.92rem; line-height:1.7;">
                ${ar
                  ? 'الموقع يعمل حالياً بالبيانات الثابتة. لتفعيل النشر والتعديل المباشر من المتصفح على أي دومين، أنشئ مشروعاً مجانياً على Firebase Console ثم فعّل Authentication (Email/Password) و Firestore Database وألصق بيانات الربط هنا أو في ملف src/firebase-config.js.'
                  : 'The site runs smoothly on static data. To enable live publishing & editing from any domain, create a free Firebase project, enable Email/Password Auth + Firestore, and paste your web app config below (or in src/firebase-config.js).'}
              </p>
            </div>`
      }

      <details class="liquid-glass" ${!configured ? 'open' : ''} style="padding:1.5rem;">
        <summary style="cursor:pointer; font-weight:700; font-size:1.05rem; color:var(--accent-cyan-soft);">
          <i class="fas fa-sliders-h"></i> ${ar ? 'إعدادات ربط Firebase على هذا المتصفح + توليد ملف الإعداد' : 'Firebase Connection Config & Rules Helper'}
        </summary>
        <form id="fb-config-form" style="display:grid; gap:0.75rem; margin-top:1.1rem;">
          <textarea id="fb-json-paste" rows="3" class="lg-textarea" placeholder='${ar ? 'اختياري: الصق كود firebaseConfig من لوحة Firebase هنا للاستخراج التلقائي' : 'Optional: Paste firebaseConfig object from Firebase Console to auto-fill'}'></textarea>
          <div class="cards-grid-2" style="gap:0.7rem;">
            <input class="lg-input" id="fbc-apiKey" placeholder="apiKey" value="${escapeHtml(cfg.apiKey)}" required>
            <input class="lg-input" id="fbc-authDomain" placeholder="authDomain (xxx.firebaseapp.com)" value="${escapeHtml(cfg.authDomain)}" required>
            <input class="lg-input" id="fbc-projectId" placeholder="projectId" value="${escapeHtml(cfg.projectId)}" required>
            <input class="lg-input" id="fbc-storageBucket" placeholder="storageBucket" value="${escapeHtml(cfg.storageBucket)}">
            <input class="lg-input" id="fbc-messagingSenderId" placeholder="messagingSenderId" value="${escapeHtml(cfg.messagingSenderId)}">
            <input class="lg-input" id="fbc-appId" placeholder="appId" value="${escapeHtml(cfg.appId)}">
          </div>
          <div>
            <input class="lg-input" id="fbc-recaptcha" placeholder="Optional App Check reCAPTCHA v3 Site Key" value="${escapeHtml(cfg.recaptchaSiteKey || '')}">
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.6rem;">
            <button type="submit" class="btn btn-cyan btn-sm"><i class="fas fa-save"></i> ${ar ? 'حفظ والاتصال بـ Firebase' : 'Save & Connect Firebase'}</button>
            <button type="button" class="btn btn-glass btn-sm" id="download-fb-file"><i class="fas fa-file-download"></i> ${ar ? 'تحميل ملف firebase-config.js' : 'Download firebase-config.js'}</button>
            <button type="button" class="btn btn-danger btn-sm" id="reset-fb-btn">${ar ? 'إعادة ضبط' : 'Reset'}</button>
          </div>
        </form>

        <div style="margin-top:1.25rem; padding-top:1rem; border-top:1px solid var(--lg-border);">
          <div style="font-size:0.86rem; font-weight:700; margin-bottom:0.45rem; color:var(--accent-gold);">
            ${ar ? 'قواعد الأمان المطلوبة في Firestore Rules (استبدل YOUR_OWNER_UID بـ UID الخاص بحسابك):' : 'Hardened Firestore Security Rules (Replace YOUR_OWNER_UID with your Firebase Auth UID):'}
          </div>
          <pre style="padding:0.85rem; border-radius:12px; background:rgba(0,0,0,0.4); overflow-x:auto; font-size:0.78rem; direction:ltr;"><code>${escapeHtml(firestoreRules)}</code></pre>
        </div>
      </details>
    </div>
  `;

  // Auto-parse pasted Firebase snippet
  container.querySelector('#fb-json-paste')?.addEventListener('input', (e) => {
    const txt = e.target.value;
    const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    keys.forEach((k) => {
      const m = txt.match(new RegExp(`${k}\\s*:\\s*["']([^"']+)["']`));
      if (m && m[1]) {
        const input = container.querySelector(`#fbc-${k}`);
        if (input) input.value = m[1];
      }
    });
  });

  container.querySelector('#fb-config-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveLocalFirebaseConfig({
      apiKey: container.querySelector('#fbc-apiKey').value.trim(),
      authDomain: container.querySelector('#fbc-authDomain').value.trim(),
      projectId: container.querySelector('#fbc-projectId').value.trim(),
      storageBucket: container.querySelector('#fbc-storageBucket').value.trim(),
      messagingSenderId: container.querySelector('#fbc-messagingSenderId').value.trim(),
      appId: container.querySelector('#fbc-appId').value.trim(),
      recaptchaSiteKey: container.querySelector('#fbc-recaptcha').value.trim()
    });
    resetFirebaseClient();
    showStatusToast({ title: ar ? 'تم حفظ إعدادات Firebase!' : 'Firebase connected!', variant: 'emerald' });
    renderStudioPage(container);
  });

  container.querySelector('#download-fb-file')?.addEventListener('click', () => {
    downloadFirebaseConfigFile({
      apiKey: container.querySelector('#fbc-apiKey').value.trim(),
      authDomain: container.querySelector('#fbc-authDomain').value.trim(),
      projectId: container.querySelector('#fbc-projectId').value.trim(),
      storageBucket: container.querySelector('#fbc-storageBucket').value.trim(),
      messagingSenderId: container.querySelector('#fbc-messagingSenderId').value.trim(),
      appId: container.querySelector('#fbc-appId').value.trim(),
      recaptchaSiteKey: container.querySelector('#fbc-recaptcha').value.trim()
    });
  });

  container.querySelector('#reset-fb-btn')?.addEventListener('click', () => {
    clearLocalFirebaseConfig();
    resetFirebaseClient();
    renderStudioPage(container);
  });

  container.querySelector('#studio-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = container.querySelector('#login-submit-btn');
    const errEl = container.querySelector('#login-err');
    const guard = getLoginGuard();
    const now = Date.now();
    if (guard.lockedUntil > now) {
      const waitSec = Math.ceil((guard.lockedUntil - now) / 1000);
      errEl.textContent = ar
        ? `تم إيقاف المحاولات مؤقتاً للحماية. انتظر ${waitSec} ثانية.`
        : `Too many failed attempts. Please wait ${waitSec}s.`;
      return;
    }

    btn.disabled = true;
    errEl.textContent = '';
    try {
      const email = container.querySelector('#login-email').value.trim();
      const pass = container.querySelector('#login-pass').value;
      await signInOwner(email, pass);
      saveLoginGuard({ attempts: 0, lockedUntil: 0 });
      showStatusToast({ title: ar ? 'مرحباً بك يا مهندس مصطفى!' : 'Welcome back, Owner!', variant: 'emerald' });
      renderStudioPage(container);
    } catch (err) {
      const nextAttempts = (guard.attempts || 0) + 1;
      const lockedUntil = nextAttempts >= 5 ? Date.now() + 60000 : 0;
      saveLoginGuard({ attempts: lockedUntil ? 0 : nextAttempts, lockedUntil });
      errEl.textContent = lockedUntil
        ? ar
          ? 'تم إدخال بيانات غير صحيحة 5 مرات. تم قفل الدخول لمدة 60 ثانية.'
          : '5 failed sign-in attempts. Login locked for 60 seconds.'
        : err.message;
      btn.disabled = false;
    }
  });
}

async function renderDashboard(container, owner, ar) {
  let activeTab = 'articles'; // articles | teachings | portfolio | settings
  let portfolioTab = 'identity';

  let lastActivity = Date.now();
  const bumpActivity = () => {
    lastActivity = Date.now();
  };
  ['pointerdown', 'keydown', 'input'].forEach((ev) => container.addEventListener(ev, bumpActivity, { passive: true }));
  const idleInterval = setInterval(async () => {
    if (!document.body.contains(container)) {
      clearInterval(idleInterval);
      return;
    }
    if (Date.now() - lastActivity > 30 * 60 * 1000) {
      clearInterval(idleInterval);
      await signOutOwner().catch(() => {});
      showStatusToast({
        title: ar ? 'تم تسجيل الخروج تلقائياً لحماية جلستك' : 'Signed out automatically due to inactivity',
        variant: 'gold'
      });
      renderStudioPage(container);
    }
  }, 30000);

  let [portfolio, articlesSummary, teachings, liveOrders] = await Promise.all([
    getPortfolio(true),
    getArticlesSummary(true),
    getTeachings(true),
    getLiveOrders(true)
  ]);

  let draftPortfolio = clone(portfolio);
  const draftOrders = {
    articlesOrder: Array.isArray(liveOrders?.articlesOrder) ? [...liveOrders.articlesOrder] : [],
    teachingsOrder: Array.isArray(liveOrders?.teachingsOrder) ? [...liveOrders.teachingsOrder] : []
  };

  function drawShell() {
    const isUsingLocalOnly = !DEFAULT_FIREBASE_CONFIG.apiKey;
    const activeFbCfg = getFirebaseConfig();
    container.innerHTML = `
      <div class="container page-enter">
        <div class="liquid-glass" style="padding:1.25rem 1.5rem; margin-bottom:1.5rem; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1rem;">
          <div>
            <span class="chip chip-emerald"><span class="status-dot"></span> ${escapeHtml(owner.email || 'Owner')}</span>
            <h1 style="font-size:1.5rem; font-weight:800; margin-top:0.4rem;" class="text-gradient-gold">
              ${ar ? 'استوديو إدارة المحتوى المباشر' : 'MKS.Tech Owner Studio'}
            </h1>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
            <a href="${routeHref('')}" class="btn btn-glass btn-sm" data-link><i class="fas fa-eye"></i> ${ar ? 'معاينة الموقع' : 'View Site'}</a>
            <button type="button" class="btn btn-danger btn-sm" id="studio-logout-btn"><i class="fas fa-sign-out-alt"></i> ${ar ? 'خروج' : 'Sign Out'}</button>
          </div>
        </div>

        ${
          isUsingLocalOnly
            ? `<div class="liquid-glass" style="padding:1rem 1.25rem; margin-bottom:1.25rem; border-color:var(--accent-gold); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.75rem;">
                 <div style="flex:1; min-width:min(100%, 260px); font-size:0.86rem; line-height:1.65;">
                   <strong style="color:var(--accent-gold);"><i class="fas fa-broadcast-tower"></i> ${ar ? 'تنبيه هام لظهور المنشورات لكل الزوار:' : 'Important Notice for Public Visitor Sync:'}</strong>
                   <span>${ar ? 'بيانات الربط محفوظة حالياً في متصفحك فقط لأن ملف src/firebase-config.js فارغ! لذلك يرى الزوار البيانات الثابتة (406+ مقالات) فقط ولا يرون ما نشرته على Firebase حتى تحمل ملف الإعداد وتضعه مكان src/firebase-config.js.' : 'Firebase config is only saved in your browser localStorage because src/firebase-config.js is blank. Download firebase-config.js and replace src/firebase-config.js so all visitors see your live Firebase posts, coupons & edits.'}</span>
                 </div>
                 <button type="button" class="btn btn-gold btn-sm" id="banner-dl-fb-config">
                   <i class="fas fa-file-download"></i> ${ar ? 'تحميل firebase-config.js للزوار' : 'Download firebase-config.js'}
                 </button>
               </div>`
            : ''
        }

        <div class="studio-tabs" style="margin-bottom:1.5rem;">
          <button type="button" class="filter-pill ${activeTab === 'articles' ? 'active' : ''}" data-stab="articles">
            <i class="fas fa-newspaper"></i> ${ar ? 'نشر وإدارة المقالات' : 'Articles Composer'}
          </button>
          <button type="button" class="filter-pill ${activeTab === 'teachings' ? 'active' : ''}" data-stab="teachings">
            <i class="fas fa-tags"></i> ${ar ? 'الدورات والكوبونات' : 'Teachings & Coupons'}
          </button>
          <button type="button" class="filter-pill ${activeTab === 'portfolio' ? 'active' : ''}" data-stab="portfolio">
            <i class="fas fa-user-edit"></i> ${ar ? 'تعديل أقسام السيرة والموقع' : 'Edit Portfolio Sections'}
          </button>
          <button type="button" class="filter-pill ${activeTab === 'settings' ? 'active' : ''}" data-stab="settings">
            <i class="fas fa-cog"></i> ${ar ? 'إعدادات Firebase و GitHub OG' : 'Firebase & GitHub OG Sync'}
          </button>
        </div>

        <div id="studio-tab-body"></div>
      </div>
    `;

    container.querySelector('#banner-dl-fb-config')?.addEventListener('click', () => {
      downloadFirebaseConfigFile(activeFbCfg);
      showStatusToast({
        title: ar ? 'تم تحميل firebase-config.js!' : 'Downloaded firebase-config.js!',
        desc: ar ? 'ضعه داخل مجلد src/ ليرى كل الزوار منشوراتك وكوبوناتك الجديدة مباشرة.' : 'Place it inside src/ so all visitors see live updates.',
        variant: 'emerald',
        timeout: 6000
      });
    });

    container.querySelector('#studio-logout-btn').addEventListener('click', async () => {
      clearInterval(idleInterval);
      await signOutOwner();
      renderStudioPage(container);
    });

    container.querySelectorAll('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.stab;
        drawShell();
      });
    });

    const bodyEl = container.querySelector('#studio-tab-body');
    if (activeTab === 'articles') renderArticlesTab(bodyEl);
    else if (activeTab === 'teachings') renderTeachingsTab(bodyEl);
    else if (activeTab === 'portfolio') renderPortfolioTab(bodyEl);
    else renderSettingsTab(bodyEl);
  }

  /* ==================== TAB 1: FACEBOOK-STYLE ARTICLE COMPOSER ==================== */
  function renderArticlesTab(root) {
    let editingArt = null;
    let embedsList = [];
    let linksList = [];
    const nextId = articlesSummary.reduce((m, a) => Math.max(m, Number(a.id) || 0), 0) + 1;

    function drawComposer(artObj) {
      const isEdit = Boolean(artObj);
      const art = artObj || {
        id: nextId,
        category: 'telecommunications',
        date: new Date().toISOString().slice(0, 10),
        image: '',
        link: '#',
        links: [],
        tags: [],
        title: { ar: '', en: '' },
        summary: { ar: '', en: '' },
        content: { ar: '', en: '' },
        embeds: []
      };
      embedsList = Array.isArray(art.embeds) ? [...art.embeds] : [];
      linksList = Array.isArray(art.links)
        ? art.links.map((l) => ({ label: String(l?.label || '').trim(), url: String(l?.url || '').trim() })).filter((l) => l.url)
        : [];
      if (!linksList.length && art.link && art.link !== '#') {
        linksList.push({ label: ar ? 'المصدر الأصلي' : 'Source Link', url: art.link });
      }

      root.innerHTML = `
        <div class="studio-shell">
          <form class="liquid-glass" id="article-composer-form" style="padding:1.5rem; display:grid; gap:1.1rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
              <h2 style="font-size:1.25rem; font-weight:700;">
                ${isEdit ? (ar ? `تعديل المقال #${art.id}` : `Edit Article #${art.id}`) : (ar ? `نشر مقال جديد (#${art.id})` : `Publish New Article (#${art.id})`)}
              </h2>
              ${isEdit ? `<button type="button" class="btn btn-glass btn-sm" id="art-new-reset">${ar ? '+ مقال جديد' : '+ New Article'}</button>` : ''}
            </div>

            <div class="cards-grid-3" style="gap:0.85rem;">
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'التصنيف' : 'Category'}</label>
                <select class="lg-select" id="ac-category">
                  ${CONFIG.articleCategories.filter((c) => c.id !== 'all').map((c) => `<option value="${escapeHtml(c.id)}" ${art.category === c.id ? 'selected' : ''}>${escapeHtml(ar ? c.ar : c.en)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'التاريخ' : 'Date'}</label>
                <input type="date" class="lg-input" id="ac-date" value="${escapeHtml(art.date || '')}">
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'الوسوم (على شكل هاشتاجات أو بفاصلة)' : 'Hashtags (e.g. #5G #Telecom #AI)'}</label>
                <input type="text" class="lg-input" id="ac-tags" value="${escapeHtml(formatTagsForInput(art.tags || []))}" placeholder="#5G #Telecom #AI #اتصالات">
                <div id="ac-tags-preview" style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.4rem;"></div>
              </div>
            </div>

            <div class="cards-grid-2" style="gap:0.85rem;">
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'العنوان الرئيسي (عربي) *' : 'Title (Arabic) *'}</label>
                <input type="text" dir="rtl" required class="lg-input" id="ac-title-ar" value="${escapeHtml(art.title?.ar || '')}" placeholder="عنوان المقال بالعربية">
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'العنوان الرئيسي (إنجليزي)' : 'Title (English)'}</label>
                <input type="text" dir="ltr" class="lg-input" id="ac-title-en" value="${escapeHtml(art.title?.en || '')}" placeholder="Article title in English">
              </div>
            </div>

            <div class="cards-grid-2" style="gap:0.85rem;">
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'الملخص (عربي)' : 'Summary (Arabic)'}</label>
                <textarea rows="2" dir="rtl" class="lg-textarea" id="ac-sum-ar" placeholder="ملخص يظهر في الكارت وعند المشاركة">${escapeHtml(art.summary?.ar || '')}</textarea>
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'الملخص (إنجليزي)' : 'Summary (English)'}</label>
                <textarea rows="2" dir="ltr" class="lg-textarea" id="ac-sum-en" placeholder="Short summary for cards & link previews">${escapeHtml(art.summary?.en || '')}</textarea>
              </div>
            </div>

            <div style="display:grid; gap:0.55rem;">
              <label style="font-size:0.82rem; font-weight:700;">${ar ? 'صورة الغلاف (رابط URL أو رفع مباشر)' : 'Cover Image (URL or Direct Upload)'}</label>
              <div style="display:flex; flex-wrap:wrap; gap:0.6rem; align-items:center;">
                <input type="url" class="lg-input" id="ac-image" style="flex:1; min-width:220px;" value="${escapeHtml(art.image && art.image !== '#' ? art.image : '')}" placeholder="https://i.postimg.cc/...">
                <label class="btn btn-glass btn-sm" style="cursor:pointer;">
                  <i class="fas fa-upload"></i> ${ar ? 'رفع صورة' : 'Upload Image'}
                  <input type="file" accept="image/*" id="ac-image-file" class="hidden">
                </label>
              </div>
              <img id="ac-image-preview" src="${escapeHtml(art.image && art.image !== '#' ? art.image : CONFIG.fallbackArticleImage)}" style="max-height:160px; border-radius:12px; object-fit:cover; border:1px solid var(--lg-border-gold);">
            </div>

            <!-- Rich Article Body (No HTML coding!) -->
            <div style="display:grid; gap:0.85rem;">
              <div>
                <label style="font-size:0.84rem; font-weight:700; display:block; margin-bottom:0.35rem;">${ar ? 'نص المقال (عربي - محرر مرئي)' : 'Article Content (Arabic - Visual Editor)'}</label>
                ${buildWysiwygToolbar('ac-body-ar')}
                <div id="ac-body-ar" class="studio-wysiwyg" contenteditable="true" dir="rtl">${art.content?.ar || '<p></p>'}</div>
              </div>
              <div>
                <label style="font-size:0.84rem; font-weight:700; display:block; margin-bottom:0.35rem;">${ar ? 'نص المقال (إنجليزي - محرر مرئي)' : 'Article Content (English - Visual Editor)'}</label>
                ${buildWysiwygToolbar('ac-body-en')}
                <div id="ac-body-en" class="studio-wysiwyg" contenteditable="true" dir="ltr">${art.content?.en || '<p></p>'}</div>
              </div>
            </div>

            <!-- Multi-Platform Embed Builder (Facebook, LinkedIn, YouTube, TikTok, Instagram, X, Drive/PDF, iframe) -->
            <div class="liquid-glass" style="padding:1.1rem; border-color:var(--lg-border-cyan); min-width:0; max-width:100%;">
              <label style="font-size:0.88rem; font-weight:700; color:var(--accent-cyan-soft); display:block; margin-bottom:0.35rem;">
                <i class="fas fa-share-square"></i> ${ar ? 'الروابط المضمنة — يمكنك إضافة عدة تضمينات من منصات مختلفة وحذف أي تضمين' : 'Multi-Platform Embeds (Mix platforms & delete anytime)'}
              </label>
              <p style="font-size:0.78rem; color:var(--text-muted); margin-bottom:0.65rem;">
                ${ar ? 'الصق الرابط أو كود iframe ثم اضغط "إضافة تضمين" (تستطيع إضافة عدة منصات وحذف أو ترتيب أي تضمين بحرية).' : 'Paste URL or iframe snippet, click Add Embed; mix multiple platforms and delete or reorder any.'}
              </p>
              <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.75rem; min-width:0;">
                <input type="text" id="ac-embed-input" class="lg-input" style="flex:1; min-width:180px;" placeholder="https://www.facebook.com/... / linkedin.com/... / youtu.be/... / <iframe...>">
                <button type="button" class="btn btn-cyan btn-sm" id="ac-add-embed"><i class="fas fa-plus"></i> ${ar ? 'إضافة تضمين' : 'Add Embed'}</button>
                <button type="button" class="btn btn-danger btn-sm" id="ac-clear-embed-input" title="${ar ? 'مسح مربع النص' : 'Clear input'}"><i class="fas fa-eraser"></i> ${ar ? 'مسح' : 'Clear'}</button>
              </div>
              <div id="ac-embeds-list" style="display:grid; grid-template-columns:minmax(0,1fr); gap:0.65rem; min-width:0; max-width:100%;"></div>
              <div id="ac-inline-iframes-list" style="display:grid; grid-template-columns:minmax(0,1fr); gap:0.55rem; margin-top:0.75rem; min-width:0; max-width:100%;"></div>
            </div>

            <!-- Custom Labeled Action Links Builder (Label + URL) -->
            <div class="liquid-glass" style="padding:1.1rem; border-color:var(--lg-border-gold); min-width:0; max-width:100%;">
              <label style="font-size:0.88rem; font-weight:700; color:var(--accent-gold); display:block; margin-bottom:0.35rem;">
                <i class="fas fa-link"></i> ${ar ? 'روابط المنشور المخصّصة (مسمى + رابط — يمكنك إضافة أكثر من رابط)' : 'Post Action Links (Custom Label + URL — Add as many as needed)'}
              </label>
              <p style="font-size:0.78rem; color:var(--text-muted); margin-bottom:0.55rem;">
                ${ar ? 'مثال: اكتب المسمى "Facebook Link" وضع الرابط في الخانة الثانية؛ سيظهر كزر أنيق ينقل القارئ للرابط مباشرة.' : 'Example: Label "Facebook Link" + URL; renders as a clean clickable button inside the post.'}
              </p>
              <div style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-bottom:0.6rem;">
                ${['Facebook Link', 'LinkedIn Post', 'YouTube Video', 'تحميل الملف / PDF', 'GitHub Repo', 'المصدر الرسمي']
                  .map((preset) => `<button type="button" class="btn btn-glass btn-sm ac-link-preset" data-preset="${escapeHtml(preset)}" style="font-size:0.74rem; padding:0.25rem 0.65rem;">+ ${escapeHtml(preset)}</button>`)
                  .join('')}
              </div>
              <div class="cards-grid-2" style="gap:0.55rem; margin-bottom:0.65rem; min-width:0;">
                <input type="text" id="ac-link-label" class="lg-input" placeholder="${ar ? 'المسمى (مثلاً: Facebook Link)' : 'Label (e.g. Facebook Link)'}">
                <input type="url" id="ac-link-url" class="lg-input" dir="ltr" placeholder="https://...">
              </div>
              <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.75rem;">
                <button type="button" class="btn btn-gold btn-sm" id="ac-add-link"><i class="fas fa-plus"></i> ${ar ? 'إضافة رابط' : 'Add Link'}</button>
                <button type="button" class="btn btn-danger btn-sm" id="ac-clear-link-input"><i class="fas fa-eraser"></i> ${ar ? 'مسح الحقول' : 'Clear'}</button>
              </div>
              <div id="ac-links-list" style="display:grid; grid-template-columns:minmax(0,1fr); gap:0.55rem; min-width:0; max-width:100%;"></div>
            </div>

            <div style="display:flex; flex-wrap:wrap; gap:0.65rem;">
              <button type="submit" class="btn btn-gold" id="ac-publish-btn">
                <i class="fas fa-rocket"></i> ${ar ? 'نشر وحفظ المقال فوراً' : 'Publish Live to Firebase'}
              </button>
              <button type="button" class="btn btn-glass" id="ac-gh-sync-btn">
                <i class="fab fa-github"></i> ${ar ? 'توليد صفحة معاينة OG على GitHub' : 'Sync Static OG Page to GitHub'}
              </button>
            </div>
          </form>

          <!-- Manage & Reorder Existing Articles -->
          <div class="liquid-glass" style="padding:1.4rem;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.75rem; margin-bottom:0.85rem;">
              <h3 style="font-size:1.12rem; font-weight:700;" id="studio-art-count-title">${ar ? `إدارة وترتيب المقالات (${articlesSummary.length})` : `Manage & Order Articles (${articlesSummary.length})`}</h3>
              <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
                <input type="text" id="studio-art-filter" class="lg-input" style="max-width:220px;" placeholder="${ar ? 'بحث برقم المقال أو العنوان...' : 'Filter by ID or title...'}">
                <button type="button" class="btn btn-gold btn-sm" id="ac-save-order">
                  <i class="fas fa-sort-amount-down"></i> ${ar ? 'حفظ الترتيب المخصص' : 'Save Order'}
                </button>
              </div>
            </div>
            <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:0.75rem;">
              ${ar ? 'استخدم أزرار (📌 تثبيت بالأول / ↑ / ↓) لتغيير ترتيب ظهور أي مقال في الموقع حسب رغبتك ثم اضغط "حفظ الترتيب المخصص".' : 'Use (Pin / ↑ / ↓) buttons to arrange articles in any custom order, then click "Save Order".'}
            </p>
            <div id="studio-art-list" style="display:grid; gap:0.5rem; max-height:420px; overflow-y:auto;"></div>
          </div>
        </div>
      `;

      wireWysiwygToolbars(root);
      wireHashtagPreview(root.querySelector('#ac-tags'), root.querySelector('#ac-tags-preview'));

      const imgInput = root.querySelector('#ac-image');
      const imgPreview = root.querySelector('#ac-image-preview');
      imgInput.addEventListener('input', () => {
        imgPreview.src = imgInput.value.trim() || CONFIG.fallbackArticleImage;
      });

      root.querySelector('#ac-image-file').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showStatusToast({ title: ar ? 'جاري رفع الصورة...' : 'Uploading image...', variant: 'gold' });
          const url = await compressAndUploadImage(file, `article-${art.id}`);
          imgInput.value = url;
          imgPreview.src = url;
          showStatusToast({ title: ar ? 'تم رفع الصورة بنجاح!' : 'Image uploaded!', variant: 'emerald' });
        } catch (err) {
          showStatusToast({ title: 'Upload Error', desc: err.message, variant: 'danger' });
        }
      });

      function renderInlineBodyIframes() {
        const inlineEl = root.querySelector('#ac-inline-iframes-list');
        if (!inlineEl) return;
        const bodyIframes = Array.from(root.querySelectorAll('#ac-body-ar iframe, #ac-body-en iframe'));
        if (!bodyIframes.length) {
          inlineEl.innerHTML = '';
          return;
        }
        inlineEl.innerHTML = `
          <div style="font-size:0.8rem; font-weight:700; color:var(--accent-gold);">
            <i class="fas fa-code"></i> ${ar ? `تضمينات مدمجة داخل نص المقال (${bodyIframes.length}) — يمكنك حذفها من هنا مباشرة:` : `Inline Embeds Inside Article Body (${bodyIframes.length}) — Click to remove:`}
          </div>
          ${bodyIframes
            .map((ifr, i) => {
              const src = ifr.getAttribute('src') || 'iframe';
              const plat = detectEmbedPlatform(src);
              const langTag = ifr.closest('#ac-body-ar') ? 'AR' : 'EN';
              return `
              <div style="display:grid; grid-template-columns:minmax(0,1fr); gap:0.4rem; padding:0.55rem 0.7rem; border-radius:10px; background:var(--lg-pill-bg); border:1px solid var(--lg-border); min-width:0;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
                  <span class="chip chip-cyan" style="font-size:0.68rem;">${escapeHtml(langTag)} · ${escapeHtml(plat)}</span>
                  <button type="button" class="btn btn-danger btn-sm" data-rm-inline-ifr="${i}">
                    <i class="fas fa-trash"></i> ${ar ? 'حذف التضمين' : 'Delete'}
                  </button>
                </div>
                <code style="font-size:0.74rem; display:block; max-width:100%; overflow-wrap:anywhere; word-break:break-word; white-space:normal;">${escapeHtml(src)}</code>
              </div>`;
            })
            .join('')}
        `;
        inlineEl.querySelectorAll('[data-rm-inline-ifr]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.rmInlineIfr);
            const target = bodyIframes[idx];
            if (target) {
              target.remove();
              renderInlineBodyIframes();
              showStatusToast({ title: ar ? 'تم حذف التضمين من النص' : 'Inline embed removed', variant: 'emerald' });
            }
          });
        });
      }

      function renderEmbeds() {
        const listEl = root.querySelector('#ac-embeds-list');
        if (!embedsList.length) {
          listEl.innerHTML = `<span style="font-size:0.82rem; color:var(--text-muted);">${ar ? 'لم تتم إضافة روابط مضمنة بعد.' : 'No embedded links attached yet.'}</span>`;
        } else {
          listEl.innerHTML =
            (embedsList.length > 1
              ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                   <span style="font-size:0.8rem; color:var(--text-secondary);">${ar ? `إجمالي التضمينات المضافة: ${embedsList.length}` : `Total Embeds: ${embedsList.length}`}</span>
                   <button type="button" class="btn btn-danger btn-sm" id="ac-rm-all-embeds"><i class="fas fa-trash"></i> ${ar ? 'حذف جميع التضمينات' : 'Remove All'}</button>
                 </div>`
              : '') +
            embedsList
              .map((em, idx) => {
                const plat = detectEmbedPlatform(em);
                return `
              <div style="padding:0.75rem; border-radius:12px; background:var(--lg-pill-bg); border:1px solid var(--lg-border); display:grid; grid-template-columns:minmax(0,1fr); gap:0.55rem; min-width:0; max-width:100%; box-sizing:border-box;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                  <span class="chip chip-gold" style="font-size:0.72rem;">#${idx + 1} · ${escapeHtml(plat)}</span>
                  <div style="display:flex; gap:0.3rem; flex-wrap:wrap;">
                    <button type="button" class="btn btn-glass btn-sm" data-up-embed="${idx}" ${idx === 0 ? 'disabled' : ''} title="${ar ? 'لأعلى' : 'Up'}"><i class="fas fa-arrow-up"></i></button>
                    <button type="button" class="btn btn-glass btn-sm" data-down-embed="${idx}" ${idx === embedsList.length - 1 ? 'disabled' : ''} title="${ar ? 'لأسفل' : 'Down'}"><i class="fas fa-arrow-down"></i></button>
                    <button type="button" class="btn btn-danger btn-sm" data-rm-embed="${idx}" title="${ar ? 'حذف التضمين' : 'Delete embed'}"><i class="fas fa-trash"></i> ${ar ? 'حذف التضمين' : 'Delete'}</button>
                  </div>
                </div>
                <code style="font-size:0.74rem; color:var(--text-secondary); display:block; max-width:100%; overflow-wrap:anywhere; word-break:break-word; white-space:normal; max-height:4.2em; overflow-y:auto;">${escapeHtml(em)}</code>
                <div style="min-width:0; max-width:100%;">${buildEmbedHtml(em)}</div>
              </div>`;
              })
              .join('');

          listEl.querySelector('#ac-rm-all-embeds')?.addEventListener('click', () => {
            embedsList = [];
            renderEmbeds();
          });
          listEl.querySelectorAll('[data-up-embed]').forEach((b) => {
            b.addEventListener('click', () => {
              const i = Number(b.dataset.upEmbed);
              if (i > 0) {
                [embedsList[i - 1], embedsList[i]] = [embedsList[i], embedsList[i - 1]];
                renderEmbeds();
              }
            });
          });
          listEl.querySelectorAll('[data-down-embed]').forEach((b) => {
            b.addEventListener('click', () => {
              const i = Number(b.dataset.downEmbed);
              if (i < embedsList.length - 1) {
                [embedsList[i], embedsList[i + 1]] = [embedsList[i + 1], embedsList[i]];
                renderEmbeds();
              }
            });
          });
          listEl.querySelectorAll('[data-rm-embed]').forEach((b) => {
            b.addEventListener('click', () => {
              embedsList.splice(Number(b.dataset.rmEmbed), 1);
              renderEmbeds();
            });
          });
        }
        renderInlineBodyIframes();
      }

      renderEmbeds();
      root.querySelector('#ac-body-ar')?.addEventListener('input', renderInlineBodyIframes);
      root.querySelector('#ac-body-en')?.addEventListener('input', renderInlineBodyIframes);

      function addEmbedFromInput() {
        const inputEl = root.querySelector('#ac-embed-input');
        const val = (inputEl?.value || '').trim();
        if (!val) return false;
        if (/<iframe\b/i.test(val)) {
          const frames = val.match(/<iframe\b[\s\S]*?<\/iframe>/gi);
          if (frames && frames.length) {
            frames.forEach((fr) => embedsList.push(fr.trim()));
          } else {
            embedsList.push(val);
          }
        } else {
          const lines = val.split(/\s*\n+\s*/).map((s) => s.trim()).filter(Boolean);
          lines.forEach((line) => embedsList.push(line));
        }
        inputEl.value = '';
        renderEmbeds();
        return true;
      }

      root.querySelector('#ac-add-embed').addEventListener('click', () => {
        addEmbedFromInput();
      });

      root.querySelector('#ac-clear-embed-input')?.addEventListener('click', () => {
        const inputEl = root.querySelector('#ac-embed-input');
        if (inputEl) inputEl.value = '';
      });

      root.querySelector('#ac-embed-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addEmbedFromInput();
        }
      });

      /* --- Custom Labeled Links Builder --- */
      function renderLinksList() {
        const listEl = root.querySelector('#ac-links-list');
        if (!listEl) return;
        if (!linksList.length) {
          listEl.innerHTML = `<span style="font-size:0.82rem; color:var(--text-muted);">${ar ? 'لم تتم إضافة روابط مخصصة بعد.' : 'No custom links added yet.'}</span>`;
          return;
        }
        listEl.innerHTML = linksList
          .map(
            (lk, idx) => `
          <div style="padding:0.65rem 0.75rem; border-radius:12px; background:var(--lg-pill-bg); border:1px solid var(--lg-border); display:grid; grid-template-columns:minmax(0,1fr); gap:0.4rem; min-width:0; max-width:100%;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.45rem; flex-wrap:wrap;">
              <a href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-cyan btn-sm" style="font-size:0.78rem;">
                <i class="fas fa-external-link-alt"></i> ${escapeHtml(lk.label || lk.url)}
              </a>
              <div style="display:flex; gap:0.3rem;">
                <button type="button" class="btn btn-glass btn-sm" data-up-link="${idx}" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-glass btn-sm" data-down-link="${idx}" ${idx === linksList.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
                <button type="button" class="btn btn-danger btn-sm" data-rm-link="${idx}"><i class="fas fa-trash"></i> ${ar ? 'حذف' : 'Delete'}</button>
              </div>
            </div>
            <code style="font-size:0.74rem; color:var(--text-muted); display:block; max-width:100%; overflow-wrap:anywhere; word-break:break-word; white-space:normal;">${escapeHtml(lk.url)}</code>
          </div>`
          )
          .join('');

        listEl.querySelectorAll('[data-up-link]').forEach((b) => {
          b.addEventListener('click', () => {
            const i = Number(b.dataset.upLink);
            if (i > 0) {
              [linksList[i - 1], linksList[i]] = [linksList[i], linksList[i - 1]];
              renderLinksList();
            }
          });
        });
        listEl.querySelectorAll('[data-down-link]').forEach((b) => {
          b.addEventListener('click', () => {
            const i = Number(b.dataset.downLink);
            if (i < linksList.length - 1) {
              [linksList[i], linksList[i + 1]] = [linksList[i + 1], linksList[i]];
              renderLinksList();
            }
          });
        });
        listEl.querySelectorAll('[data-rm-link]').forEach((b) => {
          b.addEventListener('click', () => {
            linksList.splice(Number(b.dataset.rmLink), 1);
            renderLinksList();
          });
        });
      }

      renderLinksList();
      root.querySelectorAll('.ac-link-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lblInp = root.querySelector('#ac-link-label');
          if (lblInp) {
            lblInp.value = btn.dataset.preset;
            root.querySelector('#ac-link-url')?.focus();
          }
        });
      });

      function addLinkFromInputs() {
        const lblEl = root.querySelector('#ac-link-label');
        const urlEl = root.querySelector('#ac-link-url');
        const url = (urlEl?.value || '').trim();
        if (!url) return false;
        const label = (lblEl?.value || '').trim() || url;
        linksList.push({ label, url });
        if (lblEl) lblEl.value = '';
        if (urlEl) urlEl.value = '';
        renderLinksList();
        return true;
      }

      root.querySelector('#ac-add-link')?.addEventListener('click', addLinkFromInputs);
      root.querySelector('#ac-clear-link-input')?.addEventListener('click', () => {
        const lblEl = root.querySelector('#ac-link-label');
        const urlEl = root.querySelector('#ac-link-url');
        if (lblEl) lblEl.value = '';
        if (urlEl) urlEl.value = '';
      });
      ['#ac-link-label', '#ac-link-url'].forEach((sel) => {
        root.querySelector(sel)?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (sel === '#ac-link-label') root.querySelector('#ac-link-url')?.focus();
            else addLinkFromInputs();
          }
        });
      });

      root.querySelector('#art-new-reset')?.addEventListener('click', () => {
        editingArt = null;
        drawComposer(null);
      });

      function buildArticlePayload() {
        addEmbedFromInput();
        addLinkFromInputs();
        const titleAr = root.querySelector('#ac-title-ar').value.trim();
        const titleEn = root.querySelector('#ac-title-en').value.trim() || titleAr;
        const sumAr = root.querySelector('#ac-sum-ar').value.trim();
        const sumEn = root.querySelector('#ac-sum-en').value.trim() || sumAr;
        const bodyAr = sanitizeRichHtml(root.querySelector('#ac-body-ar').innerHTML);
        const bodyEn = sanitizeRichHtml(root.querySelector('#ac-body-en').innerHTML) || bodyAr;
        const tags = parseHashtags(root.querySelector('#ac-tags').value);

        return {
          id: Number(art.id) || art.id,
          category: root.querySelector('#ac-category').value,
          date: root.querySelector('#ac-date').value,
          image: imgInput.value.trim() || '#',
          link: linksList[0]?.url || '#',
          links: linksList,
          tags,
          title: { ar: titleAr, en: titleEn },
          summary: { ar: sumAr, en: sumEn },
          content: { ar: bodyAr, en: bodyEn },
          embeds: embedsList
        };
      }

      root.querySelector('#article-composer-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = root.querySelector('#ac-publish-btn');
        btn.disabled = true;
        try {
          const payload = buildArticlePayload();
          await saveLiveArticle(payload);
          if (draftOrders.articlesOrder.length && !draftOrders.articlesOrder.includes(String(payload.id))) {
            draftOrders.articlesOrder.unshift(String(payload.id));
            await saveLiveOrders(draftOrders).catch(() => {});
          }
          invalidateCache('articles');
          invalidateCache('orders');
          articlesSummary = await getArticlesSummary(true);
          const shareUrl = `${window.location.origin}${routeHref(`articles/${payload.id}`)}`;
          showStatusToast({ title: ar ? `تم نشر المقال #${payload.id} بنجاح!` : `Article #${payload.id} published!`, desc: shareUrl, variant: 'emerald', timeout: 5500 });
          renderArticlesTab(root);
        } catch (err) {
          handleStudioSaveError(root, owner, ar, err, ar ? 'فشل نشر المقال' : 'Publish Error');
        } finally {
          btn.disabled = false;
        }
      });

      root.querySelector('#ac-gh-sync-btn').addEventListener('click', async () => {
        try {
          const payload = buildArticlePayload();
          await syncArticleStaticOgToGitHub(payload, articlesSummary);
          showStatusToast({ title: ar ? `تم توليد صفحة OG على GitHub للمقال #${payload.id}!` : `Synced OG page for #${payload.id}!`, variant: 'emerald' });
        } catch (err) {
          showStatusToast({ title: 'GitHub Sync', desc: err.message, variant: 'danger' });
        }
      });

      const listContainer = root.querySelector('#studio-art-list');
      let currentFilterQ = '';
      function renderArtRows(filterQ = currentFilterQ) {
        currentFilterQ = filterQ;
        const q = filterQ.trim().toLowerCase();
        const indexed = articlesSummary.map((a, idx) => ({ a, pos: idx }));
        const filtered = indexed.filter(
          ({ a }) =>
            !q ||
            String(a.id) === q ||
            (a.title?.ar || '').toLowerCase().includes(q) ||
            (a.title?.en || '').toLowerCase().includes(q)
        );
        const rows = q ? filtered : filtered.slice(0, 80);
        listContainer.innerHTML = rows
          .map(
            ({ a, pos }) => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.55rem; padding:0.55rem 0.75rem; border-radius:12px; background:var(--lg-pill-bg); border:1px solid var(--lg-border);">
            <div style="min-width:0; flex:1;">
              <span class="chip chip-cyan" style="font-size:0.68rem; padding:0.12rem 0.45rem;">#${pos + 1}</span>
              <strong style="color:var(--accent-gold); margin-inline:0.35rem;">ID:${escapeHtml(a.id)}</strong>
              <span style="font-size:0.86rem;">${escapeHtml(ar ? a.title?.ar || a.title?.en : a.title?.en || a.title?.ar)}</span>
            </div>
            <div style="display:flex; gap:0.3rem; flex-shrink:0; flex-wrap:wrap;">
              <button type="button" class="btn btn-glass btn-sm" data-pin-art="${pos}" title="${ar ? 'تثبيت في الأول' : 'Move to Top'}"><i class="fas fa-thumbtack"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-up-art="${pos}" ${pos === 0 ? 'disabled' : ''} title="${ar ? 'لأعلى' : 'Up'}"><i class="fas fa-arrow-up"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-down-art="${pos}" ${pos === articlesSummary.length - 1 ? 'disabled' : ''} title="${ar ? 'لأسفل' : 'Down'}"><i class="fas fa-arrow-down"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-edit-art="${escapeHtml(a.id)}"><i class="fas fa-edit"></i></button>
              <button type="button" class="btn btn-danger btn-sm" data-del-art="${escapeHtml(a.id)}"><i class="fas fa-trash"></i></button>
            </div>
          </div>`
          )
          .join('');

        listContainer.querySelectorAll('[data-pin-art]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.pinArt);
            if (p > 0) {
              const [moved] = articlesSummary.splice(p, 1);
              articlesSummary.unshift(moved);
              renderArtRows();
            }
          });
        });

        listContainer.querySelectorAll('[data-up-art]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.upArt);
            if (p > 0) {
              [articlesSummary[p - 1], articlesSummary[p]] = [articlesSummary[p], articlesSummary[p - 1]];
              renderArtRows();
            }
          });
        });

        listContainer.querySelectorAll('[data-down-art]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.downArt);
            if (p < articlesSummary.length - 1) {
              [articlesSummary[p], articlesSummary[p + 1]] = [articlesSummary[p + 1], articlesSummary[p]];
              renderArtRows();
            }
          });
        });

        listContainer.querySelectorAll('[data-edit-art]').forEach((b) => {
          b.addEventListener('click', async () => {
            const full = await getArticleById(b.dataset.editArt, true);
            if (full) drawComposer(full);
          });
        });

        listContainer.querySelectorAll('[data-del-art]').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!confirm(ar ? `حذف المقال #${b.dataset.delArt}؟` : `Delete Article #${b.dataset.delArt}?`)) return;
            try {
              await deleteLiveArticle(b.dataset.delArt);
              invalidateCache('articles');
              articlesSummary = await getArticlesSummary(true);
              showStatusToast({ title: ar ? 'تم حذف المقال' : 'Article deleted', variant: 'emerald' });
              renderArticlesTab(root);
            } catch (err) {
              handleStudioSaveError(root, owner, ar, err, 'Delete Error');
            }
          });
        });
      }

      renderArtRows();
      root.querySelector('#studio-art-filter').addEventListener('input', (e) => renderArtRows(e.target.value));
      root.querySelector('#ac-save-order').addEventListener('click', async () => {
        try {
          draftOrders.articlesOrder = articlesSummary.map((a) => String(a.id));
          await saveLiveOrders(draftOrders);
          invalidateCache('orders');
          invalidateCache('articles');
          articlesSummary = await getArticlesSummary(true);
          showStatusToast({ title: ar ? 'تم حفظ الترتيب المخصص للمقالات!' : 'Custom articles order saved!', variant: 'emerald' });
        } catch (err) {
          handleStudioSaveError(root, owner, ar, err, ar ? 'فشل حفظ الترتيب' : 'Order Save Error');
        }
      });
    }

    drawComposer(editingArt);
  }

  /* ==================== TAB 2: TEACHINGS & COUPONS MANAGER ==================== */
  function renderTeachingsTab(root) {
    const nextId = teachings.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;

    function drawTeachingForm(editItem) {
      const isEdit = Boolean(editItem);
      const item = editItem || {
        id: nextId,
        type: 'coupon',
        couponType: 'free',
        platform: 'udemy',
        image: '',
        instructor: 'Mostafa Khalid Sallam',
        rating: '',
        students: '',
        attendees: '',
        duration: '',
        couponCode: '',
        validUntil: '',
        spotsLeft: '',
        price: { current: 'Free', original: 'Paid' },
        link: '',
        video_url: '',
        date: new Date().toISOString().slice(0, 10),
        tags: [],
        title: { en: '', ar: '' },
        summary: { en: '', ar: '' },
        description: { en: '', ar: '' }
      };

      root.innerHTML = `
        <div class="studio-shell">
          <form class="liquid-glass" id="teaching-form" style="padding:1.5rem; display:grid; gap:1rem;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h2 style="font-size:1.2rem; font-weight:700;">${isEdit ? `#${item.id}` : (ar ? `إضافة دورة / ندوة / كوبون (#${item.id})` : `New Course / Seminar / Coupon (#${item.id})`)}</h2>
              ${isEdit ? `<button type="button" class="btn btn-glass btn-sm" id="t-reset-btn">${ar ? '+ عنصر جديد' : '+ New Item'}</button>` : ''}
            </div>

            <div class="cards-grid-3" style="gap:0.75rem;">
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'النوع' : 'Type'}</label>
                <select class="lg-select" id="tf-type">
                  <option value="course" ${item.type === 'course' ? 'selected' : ''}>Course / دورة</option>
                  <option value="seminar" ${item.type === 'seminar' ? 'selected' : ''}>Seminar / ندوة</option>
                  <option value="coupon" ${item.type === 'coupon' ? 'selected' : ''}>Coupon / كوبون</option>
                </select>
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'المنصة' : 'Platform'}</label>
                <select class="lg-select" id="tf-platform">
                  <option value="udemy" ${item.platform === 'udemy' ? 'selected' : ''}>Udemy</option>
                  <option value="youtube" ${item.platform === 'youtube' ? 'selected' : ''}>YouTube</option>
                  <option value="other" ${item.platform === 'other' ? 'selected' : ''}>Other</option>
                </select>
              </div>
              <div>
                <label style="font-size:0.8rem; font-weight:600;">${ar ? 'نوع الكوبون' : 'Coupon Type'}</label>
                <select class="lg-select" id="tf-ctype">
                  <option value="free" ${item.couponType === 'free' ? 'selected' : ''}>Free (100% OFF)</option>
                  <option value="discount" ${item.couponType === 'discount' ? 'selected' : ''}>Discount</option>
                </select>
              </div>
            </div>

            <div class="cards-grid-3" style="gap:0.75rem;">
              <input class="lg-input" id="tf-code" placeholder="Coupon Code (FREE_...)" value="${escapeHtml(item.couponCode || '')}">
              <input class="lg-input" id="tf-valid" placeholder="Valid Until (31-12-2026)" value="${escapeHtml(item.validUntil || '')}">
              <input class="lg-input" id="tf-spots" placeholder="Spots Left (100)" value="${escapeHtml(item.spotsLeft || '')}">
            </div>

            <div class="cards-grid-3" style="gap:0.75rem;">
              <input class="lg-input" id="tf-price-cur" placeholder="Current Price (Free / 349.99 EGP)" value="${escapeHtml(item.price?.current || '')}">
              <input class="lg-input" id="tf-price-orig" placeholder="Original Price (Paid)" value="${escapeHtml(item.price?.original || '')}">
              <input class="lg-input" id="tf-duration" placeholder="Duration (12h 30m)" value="${escapeHtml(item.duration || '')}">
            </div>

            <div class="cards-grid-2" style="gap:0.75rem;">
              <input class="lg-input" id="tf-title-ar" required dir="rtl" placeholder="${ar ? 'العنوان بالعربية *' : 'Title (Arabic) *'}" value="${escapeHtml(item.title?.ar || '')}">
              <input class="lg-input" id="tf-title-en" dir="ltr" placeholder="${ar ? 'العنوان بالإنجليزية' : 'Title (English)'}" value="${escapeHtml(item.title?.en || '')}">
              <input class="lg-input" id="tf-sum-ar" dir="rtl" placeholder="${ar ? 'الملخص بالعربية' : 'Summary (Arabic)'}" value="${escapeHtml(item.summary?.ar || '')}">
              <input class="lg-input" id="tf-sum-en" dir="ltr" placeholder="${ar ? 'الملخص بالإنجليزية' : 'Summary (English)'}" value="${escapeHtml(item.summary?.en || '')}">
              <input class="lg-input" id="tf-link" type="url" placeholder="Enroll / Coupon URL (https://...)" value="${escapeHtml(item.link || '')}">
              <input class="lg-input" id="tf-video" type="url" placeholder="Optional YouTube Video URL" value="${escapeHtml(item.video_url || '')}">
            </div>

            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
              <input type="url" class="lg-input" id="tf-image" style="flex:1; min-width:220px;" placeholder="Image URL (https://...)" value="${escapeHtml(item.image || '')}">
              <label class="btn btn-glass btn-sm" style="cursor:pointer;">
                <i class="fas fa-upload"></i> ${ar ? 'رفع صورة' : 'Upload Image'}
                <input type="file" accept="image/*" id="tf-img-file" class="hidden">
              </label>
            </div>

            <div>
              <label style="font-size:0.82rem; font-weight:700; display:block; margin-bottom:0.35rem;">${ar ? 'الوصف التفصيلي (عربي)' : 'Description (Arabic)'}</label>
              ${buildWysiwygToolbar('tf-desc-ar')}
              <div id="tf-desc-ar" class="studio-wysiwyg" contenteditable="true" dir="rtl">${item.description?.ar || '<p></p>'}</div>
            </div>
            <div>
              <label style="font-size:0.82rem; font-weight:700; display:block; margin-bottom:0.35rem;">${ar ? 'الوصف التفصيلي (إنجليزي)' : 'Description (English)'}</label>
              ${buildWysiwygToolbar('tf-desc-en')}
              <div id="tf-desc-en" class="studio-wysiwyg" contenteditable="true" dir="ltr">${item.description?.en || '<p></p>'}</div>
            </div>

            <div>
              <label style="font-size:0.8rem; font-weight:600;">${ar ? 'الوسوم (على شكل هاشتاجات أو بفاصلة)' : 'Hashtags (e.g. #Telecom #Free #Udemy)'}</label>
              <input class="lg-input" id="tf-tags" placeholder="#Telecommunications #Free #Udemy" value="${escapeHtml(formatTagsForInput(item.tags || []))}">
              <div id="tf-tags-preview" style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.4rem;"></div>
            </div>

            <div style="display:flex; gap:0.65rem; flex-wrap:wrap;">
              <button type="submit" class="btn btn-gold"><i class="fas fa-save"></i> ${ar ? 'حفظ ونشر في Firebase' : 'Publish to Firebase'}</button>
              <button type="button" class="btn btn-glass" id="tf-gh-sync"><i class="fab fa-github"></i> ${ar ? 'توليد صفحة OG على GitHub' : 'Sync OG Page to GitHub'}</button>
            </div>
          </form>

          <div class="liquid-glass" style="padding:1.35rem;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.65rem; margin-bottom:0.85rem;">
              <h3 style="font-size:1.1rem; font-weight:700;">${ar ? `ترتيب وإدارة الدورات والندوات والكوبونات (${teachings.length})` : `Order & Manage Teachings & Coupons (${teachings.length})`}</h3>
              <button type="button" class="btn btn-gold btn-sm" id="tf-save-order">
                <i class="fas fa-sort-amount-down"></i> ${ar ? 'حفظ الترتيب المخصص' : 'Save Order'}
              </button>
            </div>
            <div id="studio-teach-list" style="display:grid; gap:0.5rem; max-height:380px; overflow-y:auto;"></div>
          </div>
        </div>
      `;

      wireWysiwygToolbars(root);
      wireHashtagPreview(root.querySelector('#tf-tags'), root.querySelector('#tf-tags-preview'));

      const teachListEl = root.querySelector('#studio-teach-list');
      function renderTeachRows() {
        teachListEl.innerHTML = teachings
          .map(
            (tItem, pos) => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.55rem; padding:0.55rem 0.75rem; border-radius:12px; background:var(--lg-pill-bg); border:1px solid var(--lg-border);">
            <div style="min-width:0; flex:1;">
              <span class="chip chip-cyan" style="font-size:0.68rem; padding:0.12rem 0.45rem;">#${pos + 1}</span>
              <span class="chip chip-gold" style="font-size:0.68rem; margin-inline:0.25rem;">${escapeHtml(tItem.type)}</span>
              <strong>ID:${escapeHtml(tItem.id)}</strong>
              <span style="font-size:0.85rem; margin-inline-start:0.35rem;">${escapeHtml(ar ? tItem.title?.ar || tItem.title?.en : tItem.title?.en || tItem.title?.ar)}</span>
            </div>
            <div style="display:flex; gap:0.3rem; flex-shrink:0; flex-wrap:wrap;">
              <button type="button" class="btn btn-glass btn-sm" data-pin-teach="${pos}" title="${ar ? 'تثبيت بالأول' : 'Pin Top'}"><i class="fas fa-thumbtack"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-up-teach="${pos}" ${pos === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-down-teach="${pos}" ${pos === teachings.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
              <button type="button" class="btn btn-glass btn-sm" data-edit-teach="${escapeHtml(tItem.id)}"><i class="fas fa-edit"></i></button>
              <button type="button" class="btn btn-danger btn-sm" data-del-teach="${escapeHtml(tItem.id)}"><i class="fas fa-trash"></i></button>
            </div>
          </div>`
          )
          .join('');

        teachListEl.querySelectorAll('[data-pin-teach]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.pinTeach);
            if (p > 0) {
              const [m] = teachings.splice(p, 1);
              teachings.unshift(m);
              renderTeachRows();
            }
          });
        });
        teachListEl.querySelectorAll('[data-up-teach]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.upTeach);
            if (p > 0) {
              [teachings[p - 1], teachings[p]] = [teachings[p], teachings[p - 1]];
              renderTeachRows();
            }
          });
        });
        teachListEl.querySelectorAll('[data-down-teach]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = Number(b.dataset.downTeach);
            if (p < teachings.length - 1) {
              [teachings[p], teachings[p + 1]] = [teachings[p + 1], teachings[p]];
              renderTeachRows();
            }
          });
        });
        teachListEl.querySelectorAll('[data-edit-teach]').forEach((b) => {
          b.addEventListener('click', () => {
            const found = teachings.find((x) => String(x.id) === String(b.dataset.editTeach));
            if (found) drawTeachingForm(found);
          });
        });
        teachListEl.querySelectorAll('[data-del-teach]').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!confirm(ar ? `حذف #${b.dataset.delTeach}؟` : `Delete #${b.dataset.delTeach}?`)) return;
            try {
              await deleteLiveTeaching(b.dataset.delTeach);
              invalidateCache('teachings');
              teachings = await getTeachings(true);
              showStatusToast({ title: ar ? 'تم الحذف' : 'Deleted', variant: 'emerald' });
              renderTeachingsTab(root);
            } catch (err) {
              handleStudioSaveError(root, owner, ar, err, 'Delete Error');
            }
          });
        });
      }
      renderTeachRows();

      root.querySelector('#t-reset-btn')?.addEventListener('click', () => drawTeachingForm(null));
      root.querySelector('#tf-img-file').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const url = await compressAndUploadImage(f, `teaching-${item.id}`);
          root.querySelector('#tf-image').value = url;
          showStatusToast({ title: ar ? 'تم رفع الصورة!' : 'Image uploaded!', variant: 'emerald' });
        } catch (err) {
          showStatusToast({ title: 'Upload Error', desc: err.message, variant: 'danger' });
        }
      });

      function buildPayload() {
        const tAr = root.querySelector('#tf-title-ar').value.trim();
        const tEn = root.querySelector('#tf-title-en').value.trim() || tAr;
        const sAr = root.querySelector('#tf-sum-ar').value.trim();
        const sEn = root.querySelector('#tf-sum-en').value.trim() || sAr;
        const dAr = sanitizeRichHtml(root.querySelector('#tf-desc-ar').innerHTML);
        const dEn = sanitizeRichHtml(root.querySelector('#tf-desc-en').innerHTML) || dAr;
        return {
          ...item,
          id: Number(item.id) || item.id,
          type: root.querySelector('#tf-type').value,
          platform: root.querySelector('#tf-platform').value,
          couponType: root.querySelector('#tf-ctype').value,
          couponCode: root.querySelector('#tf-code').value.trim(),
          validUntil: root.querySelector('#tf-valid').value.trim(),
          spotsLeft: root.querySelector('#tf-spots').value.trim(),
          price: {
            current: root.querySelector('#tf-price-cur').value.trim(),
            original: root.querySelector('#tf-price-orig').value.trim()
          },
          duration: root.querySelector('#tf-duration').value.trim(),
          link: root.querySelector('#tf-link').value.trim(),
          video_url: root.querySelector('#tf-video').value.trim(),
          image: root.querySelector('#tf-image').value.trim() || CONFIG.fallbackTeachingImage,
          tags: parseHashtags(root.querySelector('#tf-tags').value),
          title: { ar: tAr, en: tEn },
          summary: { ar: sAr, en: sEn },
          description: { ar: dAr, en: dEn }
        };
      }

      root.querySelector('#teaching-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const payload = buildPayload();
          await saveLiveTeaching(payload);
          if (draftOrders.teachingsOrder.length && !draftOrders.teachingsOrder.includes(String(payload.id))) {
            draftOrders.teachingsOrder.unshift(String(payload.id));
            await saveLiveOrders(draftOrders).catch(() => {});
          }
          invalidateCache('teachings');
          invalidateCache('orders');
          teachings = await getTeachings(true);
          showStatusToast({ title: ar ? `تم الحفظ بنجاح #${payload.id}!` : `Saved #${payload.id}!`, variant: 'emerald' });
          renderTeachingsTab(root);
        } catch (err) {
          handleStudioSaveError(root, owner, ar, err, 'Save Error');
        }
      });

      root.querySelector('#tf-save-order').addEventListener('click', async () => {
        try {
          draftOrders.teachingsOrder = teachings.map((tItem) => String(tItem.id));
          await saveLiveOrders(draftOrders);
          invalidateCache('orders');
          invalidateCache('teachings');
          teachings = await getTeachings(true);
          showStatusToast({ title: ar ? 'تم حفظ الترتيب المخصص للدورات والكوبونات!' : 'Custom teachings order saved!', variant: 'emerald' });
        } catch (err) {
          handleStudioSaveError(root, owner, ar, err, ar ? 'فشل حفظ الترتيب' : 'Order Save Error');
        }
      });

      root.querySelector('#tf-gh-sync').addEventListener('click', async () => {
        try {
          const payload = buildPayload();
          await syncTeachingStaticOgToGitHub(payload, teachings);
          showStatusToast({ title: ar ? `تم توليد صفحة OG #${payload.id}` : `Synced OG page #${payload.id}`, variant: 'emerald' });
        } catch (err) {
          showStatusToast({ title: 'GitHub Sync', desc: err.message, variant: 'danger' });
        }
      });
    }

    drawTeachingForm(null);
  }

  /* ==================== TAB 3: FULL PORTFOLIO / CV DIRECT EDITOR ==================== */
  function renderPortfolioTab(root) {
    const sections = [
      { id: 'identity', label: ar ? 'الهوية والهيرو' : 'Identity & Hero' },
      { id: 'about', label: ar ? 'نبذة عني' : 'About Me' },
      { id: 'specializations', label: ar ? 'التخصصات' : 'Specializations' },
      { id: 'experiences', label: ar ? 'خبرات العمل' : 'Work Experience' },
      { id: 'education', label: ar ? 'التعليم' : 'Education' },
      { id: 'projects', label: ar ? 'المشاريع' : 'Projects' },
      { id: 'skills', label: ar ? 'المهارات' : 'Skills' },
      { id: 'trainings', label: ar ? 'التدريب' : 'Training' },
      { id: 'coursesDetails', label: ar ? 'تفاصيل الدورات' : 'Courses Details' },
      { id: 'certificates', label: ar ? 'الشهادات' : 'Certificates' },
      { id: 'contacts', label: ar ? 'التواصل والأيقونات' : 'Contacts & Icons' }
    ];

    root.innerHTML = `
      <div class="studio-shell">
        <div class="liquid-glass" style="padding:1.2rem; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.75rem;">
          <div class="filter-carousel wrap-desktop">
            ${sections.map((s) => `<button type="button" class="filter-pill ${portfolioTab === s.id ? 'active' : ''}" data-ptab="${s.id}">${escapeHtml(s.label)}</button>`).join('')}
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-gold btn-sm" id="pf-save-live"><i class="fas fa-cloud-upload-alt"></i> ${ar ? 'حفظ التعديلات على الموقع مباشرة' : 'Save Live to Firebase'}</button>
            <button type="button" class="btn btn-glass btn-sm" id="pf-sync-gh"><i class="fab fa-github"></i> ${ar ? 'مزامنة portfolio.json' : 'Sync to GitHub'}</button>
          </div>
        </div>
        <div class="liquid-glass" id="pf-editor-area" style="padding:1.45rem;"></div>
      </div>
    `;

    root.querySelectorAll('[data-ptab]').forEach((b) => {
      b.addEventListener('click', () => {
        portfolioTab = b.dataset.ptab;
        renderPortfolioTab(root);
      });
    });

    root.querySelector('#pf-save-live').addEventListener('click', async () => {
      try {
        await saveLivePortfolio(draftPortfolio);
        invalidateCache('portfolio');
        portfolio = await getPortfolio(true);
        if (draftPortfolio.meta) setDynamicBrandMeta(draftPortfolio.meta);
        await renderNavbar();
        updateRouteHead({ title: t('nav_studio') });
        showStatusToast({ title: ar ? 'تم تحديث بيانات الموقع بالكامل!' : 'Portfolio updated live!', variant: 'emerald' });
      } catch (err) {
        handleStudioSaveError(root, owner, ar, err, 'Save Error');
      }
    });

    root.querySelector('#pf-sync-gh').addEventListener('click', async () => {
      try {
        await syncPortfolioToGitHub(draftPortfolio);
        showStatusToast({ title: ar ? 'تم حفظ portfolio.json على GitHub!' : 'Synced portfolio.json to GitHub!', variant: 'emerald' });
      } catch (err) {
        showStatusToast({ title: 'GitHub Sync', desc: err.message, variant: 'danger' });
      }
    });

    const area = root.querySelector('#pf-editor-area');
    drawPortfolioSectionEditor(area);
  }

  let pendingIconFileOrUrl = null;
  function drawPortfolioSectionEditor(area) {
    if (portfolioTab === 'identity') {
      const id = draftPortfolio.identity;
      const meta = (draftPortfolio.meta = draftPortfolio.meta || {});
      const previewIconSrc = meta.siteIconUrl || resolveAsset('assets/images/icon.png');
      area.innerHTML = `
        <div style="display:grid; gap:1.1rem;">
          <div class="liquid-glass" style="padding:1.15rem; border-color:var(--lg-border-gold); display:grid; gap:0.85rem;">
            <h3 style="font-size:1.05rem; font-weight:700; color:var(--accent-gold);">
              <i class="fas fa-crown"></i> ${ar ? 'اسم الموقع في الأعلى وأيقونة الشريط و PWA (assets/images/icon.png)' : 'Top Brand Title, Navbar Favicon & PWA Icon Manager'}
            </h3>
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:1rem;">
              <img id="meta-icon-preview" src="${escapeHtml(previewIconSrc)}" alt="Site Icon" style="width:68px; height:68px; border-radius:50%; object-fit:cover; border:2px solid var(--accent-gold); box-shadow:0 0 18px var(--glow-gold);">
              <div style="flex:1; min-width:min(100%, 240px); display:grid; gap:0.5rem;">
                <input class="lg-input" id="meta-iconUrl" placeholder="${ar ? 'رابط أيقونة الموقع والـ Favicon أو ارفع صورة...' : 'Custom Icon URL (or upload below; blank = assets/images/icon.png)'}" value="${escapeHtml(meta.siteIconUrl || '')}">
                <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
                  <label class="btn btn-cyan btn-sm" style="cursor:pointer;">
                    <i class="fas fa-image"></i> ${ar ? 'تغيير شكل الأيقونة (رفع صورة)' : 'Upload New Icon'}
                    <input type="file" accept="image/*" id="meta-icon-file" class="hidden">
                  </label>
                  <button type="button" class="btn btn-glass btn-sm" id="meta-icon-gh">
                    <i class="fab fa-github"></i> ${ar ? 'تحديث icon.png و PWA على GitHub' : 'Push PWA Icons + Manifest to GitHub'}
                  </button>
                  <button type="button" class="btn btn-glass btn-sm" id="meta-icon-dl">
                    <i class="fas fa-download"></i> ${ar ? 'تحميل icon.png (512px)' : 'Download icon.png'}
                  </button>
                  <button type="button" class="btn btn-glass btn-sm" id="meta-icon-reset">
                    <i class="fas fa-undo"></i> ${ar ? 'افتراضي' : 'Default'}
                  </button>
                </div>
              </div>
            </div>
            <div class="cards-grid-2" style="gap:0.7rem;">
              <div><label style="font-size:0.8rem;">${ar ? 'الاسم المختصر (جزء 1)' : 'Navbar Brand Prefix'}</label><input class="lg-input" id="meta-brandPrefix" value="${escapeHtml(meta.brandPrefix || 'MKS')}"></div>
              <div><label style="font-size:0.8rem;">${ar ? 'الاسم المختصر (جزء 2)' : 'Navbar Brand Suffix'}</label><input class="lg-input" id="meta-brandSuffix" value="${escapeHtml(meta.brandSuffix !== undefined ? meta.brandSuffix : '.Tech')}"></div>
              <div><label style="font-size:0.8rem;">${ar ? 'اسم الموقع أعلى التبويب (عربي)' : 'Top Browser Title (Arabic)'}</label><input class="lg-input" id="meta-siteTitleAr" dir="rtl" value="${escapeHtml(meta.siteTitleAr || '')}"></div>
              <div><label style="font-size:0.8rem;">${ar ? 'اسم الموقع أعلى التبويب (إنجليزي)' : 'Top Browser Title & PWA Name (EN)'}</label><input class="lg-input" id="meta-siteTitle" dir="ltr" value="${escapeHtml(meta.siteTitle || '')}"></div>
            </div>
          </div>

          <div class="cards-grid-2" style="gap:0.75rem;">
            <div><label style="font-size:0.8rem;">Name (EN)</label><input class="lg-input" id="id-nameEn" value="${escapeHtml(id.nameEn || '')}"></div>
            <div><label style="font-size:0.8rem;">الاسم (AR)</label><input class="lg-input" id="id-nameAr" value="${escapeHtml(id.nameAr || '')}"></div>
            <div><label style="font-size:0.8rem;">Title (EN)</label><input class="lg-input" id="id-titleEn" value="${escapeHtml(id.titleEn || '')}"></div>
            <div><label style="font-size:0.8rem;">المسمى (AR)</label><input class="lg-input" id="id-titleAr" value="${escapeHtml(id.titleAr || '')}"></div>
            <div><label style="font-size:0.8rem;">Avatar URL</label><input class="lg-input" id="id-avatar" value="${escapeHtml(id.avatarUrl || '')}"></div>
            <div><label style="font-size:0.8rem;">Cover Banner URL</label><input class="lg-input" id="id-cover" value="${escapeHtml(id.coverUrl || '')}"></div>
            <div><label style="font-size:0.8rem;">CV Link URL</label><input class="lg-input" id="id-cv" value="${escapeHtml(id.cvUrl || '')}"></div>
            <div><label style="font-size:0.8rem;">Location (EN)</label><input class="lg-input" id="id-locEn" value="${escapeHtml(id.locationEn || '')}"></div>
            <div><label style="font-size:0.8rem;">الموقع (AR)</label><input class="lg-input" id="id-locAr" value="${escapeHtml(id.locationAr || '')}"></div>
            <div><label style="font-size:0.8rem;">Military (EN)</label><input class="lg-input" id="id-milEn" value="${escapeHtml(id.militaryEn || '')}"></div>
            <div><label style="font-size:0.8rem;">الحالة العسكرية (AR)</label><input class="lg-input" id="id-milAr" value="${escapeHtml(id.militaryAr || '')}"></div>
            <div><label style="font-size:0.8rem;">Status Badge (EN)</label><input class="lg-input" id="id-stEn" value="${escapeHtml(id.availability?.statusEn || '')}"></div>
            <div><label style="font-size:0.8rem;">شارة الحالة (AR)</label><input class="lg-input" id="id-stAr" value="${escapeHtml(id.availability?.statusAr || '')}"></div>
          </div>
          <div><label style="font-size:0.8rem;">Headline (EN)</label><input class="lg-input" id="id-hlEn" value="${escapeHtml(id.headlineEn || '')}"></div>
          <div><label style="font-size:0.8rem;">الوصف المختصر (AR)</label><input class="lg-input" id="id-hlAr" value="${escapeHtml(id.headlineAr || '')}"></div>
          <div><label style="font-size:0.8rem;">Typing Roles (EN - one per line)</label><textarea rows="3" class="lg-textarea" id="id-typEn">${escapeHtml((id.typingEn || []).join('\n'))}</textarea></div>
          <div><label style="font-size:0.8rem;">الأدوار المتحركة (AR - سطر لكل دور)</label><textarea rows="3" class="lg-textarea" id="id-typAr">${escapeHtml((id.typingAr || []).join('\n'))}</textarea></div>
        </div>
      `;
      const bind = (sel, fn) => area.querySelector(sel).addEventListener('input', (e) => fn(e.target.value));
      bind('#meta-brandPrefix', (v) => (meta.brandPrefix = v));
      bind('#meta-brandSuffix', (v) => (meta.brandSuffix = v));
      bind('#meta-siteTitleAr', (v) => (meta.siteTitleAr = v));
      bind('#meta-siteTitle', (v) => (meta.siteTitle = v));
      bind('#meta-iconUrl', (v) => {
        meta.siteIconUrl = v.trim();
        pendingIconFileOrUrl = v.trim() || null;
        area.querySelector('#meta-icon-preview').src = meta.siteIconUrl || resolveAsset('assets/images/icon.png');
      });

      area.querySelector('#meta-icon-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        pendingIconFileOrUrl = file;
        try {
          let url = '';
          try {
            url = await compressAndUploadImage(file, `site-icon-${Date.now()}`);
          } catch {
            const imgEl = await loadImageElementFromFileOrUrl(file);
            url = buildCompactIconDataUrl(imgEl, 128);
          }
          meta.siteIconUrl = url;
          area.querySelector('#meta-iconUrl').value = url;
          area.querySelector('#meta-icon-preview').src = url;
          setDynamicBrandMeta(meta);
          await renderNavbar();
          showStatusToast({
            title: ar ? 'تم تجهيز الأيقونة الجديدة!' : 'New site icon ready!',
            desc: ar ? 'اضغط "حفظ التعديلات على الموقع مباشرة" أو "تحديث icon.png و PWA على GitHub"' : 'Click Save Live or Push PWA Icons to GitHub',
            variant: 'emerald'
          });
        } catch (err) {
          showStatusToast({ title: 'Icon Error', desc: err.message, variant: 'danger' });
        }
      });

      area.querySelector('#meta-icon-gh')?.addEventListener('click', async () => {
        try {
          showStatusToast({ title: ar ? 'جاري توليد 7 مقاسات لأيقونات PWA والرفع...' : 'Generating 7 PWA PNG sizes & pushing...', variant: 'gold' });
          const src = pendingIconFileOrUrl || meta.siteIconUrl || resolveAsset('assets/images/icon.png');
          await syncSiteIconsAndBrandToGitHub(src, draftPortfolio);
          showStatusToast({ title: ar ? 'تم تحديث assets/images/icon.png و manifest وأيقونات PWA على GitHub!' : 'Updated icon.png, manifest & PWA icons on GitHub!', variant: 'emerald' });
        } catch (err) {
          showStatusToast({ title: 'GitHub Icon Sync', desc: err.message, variant: 'danger' });
        }
      });

      area.querySelector('#meta-icon-dl')?.addEventListener('click', async () => {
        try {
          const src = pendingIconFileOrUrl || meta.siteIconUrl || resolveAsset('assets/images/icon.png');
          const imgEl = await loadImageElementFromFileOrUrl(src);
          const a = document.createElement('a');
          a.href = buildDownloadableIcon512(imgEl);
          a.download = 'icon.png';
          a.click();
        } catch (err) {
          showStatusToast({ title: 'Download Error', desc: err.message, variant: 'danger' });
        }
      });

      area.querySelector('#meta-icon-reset')?.addEventListener('click', async () => {
        meta.siteIconUrl = '';
        pendingIconFileOrUrl = null;
        area.querySelector('#meta-iconUrl').value = '';
        area.querySelector('#meta-icon-preview').src = resolveAsset('assets/images/icon.png');
        setDynamicBrandMeta(meta);
        await renderNavbar();
      });

      bind('#id-nameEn', (v) => (id.nameEn = v));
      bind('#id-nameAr', (v) => (id.nameAr = v));
      bind('#id-titleEn', (v) => (id.titleEn = v));
      bind('#id-titleAr', (v) => (id.titleAr = v));
      bind('#id-avatar', (v) => (id.avatarUrl = v));
      bind('#id-cover', (v) => (id.coverUrl = v));
      bind('#id-cv', (v) => (id.cvUrl = v));
      bind('#id-locEn', (v) => (id.locationEn = v));
      bind('#id-locAr', (v) => (id.locationAr = v));
      bind('#id-milEn', (v) => (id.militaryEn = v));
      bind('#id-milAr', (v) => (id.militaryAr = v));
      bind('#id-stEn', (v) => ((id.availability = id.availability || {}).statusEn = v));
      bind('#id-stAr', (v) => ((id.availability = id.availability || {}).statusAr = v));
      bind('#id-hlEn', (v) => (id.headlineEn = v));
      bind('#id-hlAr', (v) => (id.headlineAr = v));
      bind('#id-typEn', (v) => (id.typingEn = v.split('\n').map((s) => s.trim()).filter(Boolean)));
      bind('#id-typAr', (v) => (id.typingAr = v.split('\n').map((s) => s.trim()).filter(Boolean)));
      return;
    }

    if (portfolioTab === 'about') {
      area.innerHTML = `
        <div style="display:grid; gap:1rem;">
          <div>
            <label style="font-weight:700; display:block; margin-bottom:0.35rem;">About Paragraphs (Arabic - blank line separates paragraphs)</label>
            <textarea rows="8" dir="rtl" class="lg-textarea" id="ab-ar">${escapeHtml((draftPortfolio.about?.paragraphsAr || []).join('\n\n'))}</textarea>
          </div>
          <div>
            <label style="font-weight:700; display:block; margin-bottom:0.35rem;">About Paragraphs (English - blank line separates paragraphs)</label>
            <textarea rows="8" dir="ltr" class="lg-textarea" id="ab-en">${escapeHtml((draftPortfolio.about?.paragraphsEn || []).join('\n\n'))}</textarea>
          </div>
        </div>
      `;
      area.querySelector('#ab-ar').addEventListener('input', (e) => {
        draftPortfolio.about.paragraphsAr = e.target.value.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
      });
      area.querySelector('#ab-en').addEventListener('input', (e) => {
        draftPortfolio.about.paragraphsEn = e.target.value.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
      });
      return;
    }

    // Generic list editor for all structured array sections (with Icon Picker!)
    const schemas = {
      specializations: {
        create: () => ({ id: `spec-${Date.now()}`, icon: 'fas fa-star', titleEn: '', titleAr: '', descEn: '', descAr: '' }),
        fields: [
          { key: 'titleEn', label: 'Title (EN)' },
          { key: 'titleAr', label: 'العنوان (AR)' },
          { key: 'descEn', label: 'Description (EN)' },
          { key: 'descAr', label: 'الوصف (AR)' }
        ],
        hasIcon: true
      },
      experiences: {
        create: () => ({ id: `exp-${Date.now()}`, roleEn: '', roleAr: '', roleUrl: '', companyEn: '', companyAr: '', periodEn: '', periodAr: '', current: false, bulletsEn: [], bulletsAr: [], skills: [] }),
        fields: [
          { key: 'roleEn', label: 'Role (EN)' },
          { key: 'roleAr', label: 'المسمى الوظيفي (AR)' },
          { key: 'companyEn', label: 'Company (EN)' },
          { key: 'companyAr', label: 'الشركة (AR)' },
          { key: 'periodEn', label: 'Period / Dates (EN)' },
          { key: 'periodAr', label: 'التاريخ / المدة (AR)' },
          { key: 'roleUrl', label: 'Link URL' },
          { key: 'current', label: 'Currently Active (Present)', type: 'checkbox' },
          { key: 'bulletsEn', label: 'Bullets (EN - 1 per line)', type: 'lines' },
          { key: 'bulletsAr', label: 'النقاط (AR - سطر لكل نقطة)', type: 'lines' }
        ]
      },
      education: {
        create: () => ({ id: `edu-${Date.now()}`, icon: 'fas fa-university', degreeEn: '', degreeAr: '', institutionEn: '', institutionAr: '', institutionUrl: '', periodEn: '', periodAr: '', gpaEn: '', gpaAr: '', degreeUrl: '' }),
        fields: [
          { key: 'degreeEn', label: 'Degree (EN)' },
          { key: 'degreeAr', label: 'الدرجة العلمية (AR)' },
          { key: 'institutionEn', label: 'Institution (EN)' },
          { key: 'institutionAr', label: 'المؤسسة (AR)' },
          { key: 'periodEn', label: 'Year / Period (EN)' },
          { key: 'periodAr', label: 'السنة / الفترة (AR)' },
          { key: 'gpaEn', label: 'GPA (EN)' },
          { key: 'gpaAr', label: 'التقدير / المعدل (AR)' },
          { key: 'degreeUrl', label: 'Certificate URL' }
        ],
        hasIcon: true
      },
      projects: {
        create: () => ({ id: `proj-${Date.now()}`, category: 'web', icon: 'fas fa-code', typeEn: 'Web Application', typeAr: 'تطبيق ويب', titleEn: '', titleAr: '', stackEn: '', stackAr: '', bulletsEn: [], bulletsAr: [], links: [] }),
        fields: [
          { key: 'category', label: 'Category (mobile / web / iot)' },
          { key: 'typeEn', label: 'Badge (EN)' },
          { key: 'typeAr', label: 'النوع (AR)' },
          { key: 'titleEn', label: 'Title (EN)' },
          { key: 'titleAr', label: 'العنوان (AR)' },
          { key: 'stackEn', label: 'Tech Stack (EN)' },
          { key: 'stackAr', label: 'التقنيات (AR)' },
          { key: 'bulletsEn', label: 'Bullets (EN - 1 per line)', type: 'lines' },
          { key: 'bulletsAr', label: 'النقاط (AR - سطر لكل نقطة)', type: 'lines' }
        ],
        hasIcon: true
      },
      skills: {
        create: () => ({ id: `sk-${Date.now()}`, icon: 'fas fa-code', titleEn: '', titleAr: '', items: [] }),
        fields: [
          { key: 'titleEn', label: 'Category (EN)' },
          { key: 'titleAr', label: 'الفئة (AR)' },
          { key: 'items', label: 'Skills (comma separated)', type: 'comma' }
        ],
        hasIcon: true
      },
      trainings: {
        create: () => ({ id: `tr-${Date.now()}`, icon: 'fas fa-certificate', providerEn: '', providerAr: '', titleEn: '', titleAr: '', url: '' }),
        fields: [
          { key: 'providerEn', label: 'Provider (EN)' },
          { key: 'providerAr', label: 'الجهة (AR)' },
          { key: 'titleEn', label: 'Title (EN)' },
          { key: 'titleAr', label: 'العنوان (AR)' },
          { key: 'url', label: 'Certificate URL' }
        ],
        hasIcon: true
      },
      coursesDetails: {
        create: () => ({ id: `cd-${Date.now()}`, icon: 'fas fa-book-open', titleEn: '', titleAr: '', bulletsEn: [], bulletsAr: [], certificateUrl: '' }),
        fields: [
          { key: 'titleEn', label: 'Course Title (EN)' },
          { key: 'titleAr', label: 'اسم الكورس (AR)' },
          { key: 'certificateUrl', label: 'Certificate URL' },
          { key: 'bulletsEn', label: 'Topics (EN - 1 per line)', type: 'lines' },
          { key: 'bulletsAr', label: 'المحاور (AR - سطر لكل محور)', type: 'lines' }
        ],
        hasIcon: true
      },
      certificates: {
        create: () => ({ id: `cert-${Date.now()}`, icon: 'fas fa-award', titleEn: '', titleAr: '', issuerEn: '', issuerAr: '', dateEn: '', dateAr: '', url: '' }),
        fields: [
          { key: 'titleEn', label: 'Title (EN)' },
          { key: 'titleAr', label: 'اسم الشهادة (AR)' },
          { key: 'issuerEn', label: 'Issuer (EN)' },
          { key: 'issuerAr', label: 'الجهة المانحة (AR)' },
          { key: 'dateEn', label: 'Date (EN)' },
          { key: 'dateAr', label: 'التاريخ (AR)' },
          { key: 'url', label: 'Verify URL' }
        ],
        hasIcon: true
      },
      contacts: {
        create: () => ({ id: `c-${Date.now()}`, labelEn: '', labelAr: '', url: 'https://', icon: 'fas fa-link', special: false }),
        fields: [
          { key: 'labelEn', label: 'Label (EN)' },
          { key: 'labelAr', label: 'الاسم (AR)' },
          { key: 'url', label: 'URL (https:// / mailto: / tel:)' },
          { key: 'special', label: 'Featured App / Special Card', type: 'checkbox' }
        ],
        hasIcon: true
      }
    };

    const schema = schemas[portfolioTab];
    const list = (draftPortfolio[portfolioTab] = draftPortfolio[portfolioTab] || []);

    area.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
        <strong>${list.length} ${ar ? 'عنصر' : 'items'}</strong>
        <button type="button" class="btn btn-cyan btn-sm" id="pf-add-item"><i class="fas fa-plus"></i> ${ar ? 'إضافة عنصر جديد' : 'Add New Item'}</button>
      </div>
      <div style="display:grid; gap:1rem;" id="pf-items-wrap"></div>
    `;

    const wrap = area.querySelector('#pf-items-wrap');
    list.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'liquid-glass';
      card.style.padding = '1.1rem';
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.85rem;">
          <div style="display:flex; align-items:center; gap:0.5rem;">
            ${
              schema.hasIcon
                ? `<button type="button" class="btn btn-glass btn-sm pf-pick-icon" data-idx="${idx}">
                    <i class="${escapeHtml(item.icon || 'fas fa-star')}"></i> ${ar ? 'تغيير الأيقونة' : 'Pick Icon'}
                  </button>`
                : ''
            }
            <strong>#${idx + 1}</strong>
          </div>
          <div style="display:flex; gap:0.3rem; align-items:center;">
            <button type="button" class="btn btn-glass btn-sm pf-pin-item" title="${ar ? 'تثبيت بالأول' : 'Pin Top'}" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-thumbtack"></i></button>
            <button type="button" class="btn btn-glass btn-sm pf-up-item" title="${ar ? 'لأعلى' : 'Up'}" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
            <button type="button" class="btn btn-glass btn-sm pf-down-item" title="${ar ? 'لأسفل' : 'Down'}" ${idx === list.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
            <button type="button" class="btn btn-danger btn-sm pf-del-item" data-idx="${idx}"><i class="fas fa-trash"></i></button>
          </div>
        </div>
        <div class="cards-grid-2" style="gap:0.65rem;">
          ${schema.fields
            .map((f) => {
              if (f.type === 'checkbox') {
                return `<label style="display:flex; align-items:center; gap:0.5rem; font-size:0.86rem; cursor:pointer;">
                  <input type="checkbox" data-key="${f.key}" ${item[f.key] ? 'checked' : ''}> ${escapeHtml(f.label)}
                </label>`;
              }
              if (f.type === 'lines') {
                return `<div style="grid-column:1/-1;"><label style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(f.label)}</label><textarea rows="3" class="lg-textarea" data-key="${f.key}" data-kind="lines">${escapeHtml((item[f.key] || []).join('\n'))}</textarea></div>`;
              }
              if (f.type === 'comma') {
                return `<div style="grid-column:1/-1;"><label style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(f.label)}</label><input class="lg-input" data-key="${f.key}" data-kind="comma" value="${escapeHtml((item[f.key] || []).join(', '))}"></div>`;
              }
              return `<div><label style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(f.label)}</label><input class="lg-input" data-key="${f.key}" value="${escapeHtml(item[f.key] || '')}"></div>`;
            })
            .join('')}
        </div>
      `;

      card.querySelectorAll('[data-key]').forEach((inp) => {
        const key = inp.dataset.key;
        const kind = inp.dataset.kind;
        if (inp.type === 'checkbox') {
          inp.addEventListener('change', () => (item[key] = inp.checked));
        } else if (kind === 'lines') {
          inp.addEventListener('input', () => {
            item[key] = inp.value.split('\n').map((s) => s.trim()).filter(Boolean);
          });
        } else if (kind === 'comma') {
          inp.addEventListener('input', () => {
            item[key] = inp.value.split(',').map((s) => s.trim()).filter(Boolean);
          });
        } else {
          inp.addEventListener('input', () => (item[key] = inp.value));
        }
      });

      card.querySelector('.pf-pick-icon')?.addEventListener('click', () => {
        openIconPicker(item.icon, (chosen) => {
          item.icon = chosen;
          drawPortfolioSectionEditor(area);
        });
      });

      card.querySelector('.pf-pin-item')?.addEventListener('click', () => {
        if (idx > 0) {
          const [m] = list.splice(idx, 1);
          list.unshift(m);
          drawPortfolioSectionEditor(area);
        }
      });

      card.querySelector('.pf-up-item')?.addEventListener('click', () => {
        if (idx > 0) {
          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
          drawPortfolioSectionEditor(area);
        }
      });

      card.querySelector('.pf-down-item')?.addEventListener('click', () => {
        if (idx < list.length - 1) {
          [list[idx], list[idx + 1]] = [list[idx + 1], list[idx]];
          drawPortfolioSectionEditor(area);
        }
      });

      card.querySelector('.pf-del-item').addEventListener('click', () => {
        list.splice(idx, 1);
        drawPortfolioSectionEditor(area);
      });

      wrap.appendChild(card);
    });

    area.querySelector('#pf-add-item').addEventListener('click', () => {
      list.unshift(schema.create());
      drawPortfolioSectionEditor(area);
    });
  }

  /* ==================== TAB 4: SETTINGS (IMG UPLOAD & GITHUB OG SYNC) ==================== */
  function renderSettingsTab(root) {
    const sync = getSyncSettings();
    const fbCfg = getFirebaseConfig();

    root.innerHTML = `
      <div class="studio-shell">
        <form class="liquid-glass" id="sync-settings-form" style="padding:1.5rem; display:grid; gap:0.9rem;">
          <h2 style="font-size:1.2rem; font-weight:700;"><i class="fab fa-github"></i> ${ar ? 'مزامنة صفحات السوشيال ميديا (OG) ورفع الصور (اختياري)' : 'Optional Static OG GitHub Sync & ImgBB Upload'}</h2>
          <p style="font-size:0.88rem; color:var(--text-secondary);">
            ${ar
              ? 'Firebase ينشر المقالات والكوبونات فوراً على موقعك وأي دومين. وإذا أردت أيضاً توليد صفحة HTML ثابتة على GitHub Pages لإظهار الصورة والعنوان عند مشاركة المقال الجديد على واتساب/فيسبوك، أضف Fine-Grained Token خاص بالمستودع هنا.'
              : 'Firebase publishes all edits instantly. If you also want 1-click static Open Graph HTML pages pushed to GitHub Pages for WhatsApp/Facebook crawler previews, add a repo-scoped Fine-Grained Token here.'}
          </p>
          <div class="cards-grid-3" style="gap:0.75rem;">
            <input class="lg-input" id="ss-owner" placeholder="Repo Owner" value="${escapeHtml(sync.repoOwner)}">
            <input class="lg-input" id="ss-repo" placeholder="Repo Name" value="${escapeHtml(sync.repoName)}">
            <input class="lg-input" id="ss-branch" placeholder="Branch (main)" value="${escapeHtml(sync.branch)}">
          </div>
          <input type="password" class="lg-input" id="ss-token" placeholder="GitHub Fine-Grained Token (github_pat_...)" value="${escapeHtml(sync.githubToken)}">
          <input type="password" class="lg-input" id="ss-imgbb" placeholder="Optional ImgBB API Key (for 1-tap phone image uploads)" value="${escapeHtml(sync.imgbbApiKey)}">
          <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.84rem; color:var(--text-secondary); cursor:pointer;">
            <input type="checkbox" id="ss-remember" ${sync.rememberTokens ? 'checked' : ''}>
            <span>${ar ? 'تذكر التوكنات على هذا المتصفح فقط (إلغاء التحديد يحذفها عند إغلاق التبويب — الأعلى أماناً)' : 'Remember tokens on this browser (unchecked clears them when tab closes — most secure)'}</span>
          </label>
          <button type="submit" class="btn btn-cyan btn-sm" style="justify-self:start;"><i class="fas fa-save"></i> ${ar ? 'حفظ الإعدادات' : 'Save Settings'}</button>
        </form>

        <div class="liquid-glass" style="padding:1.4rem; display:grid; gap:0.75rem;">
          <h3 style="font-size:1.05rem; font-weight:700;">${ar ? 'مشروع Firebase وقواعد الحماية الخاصة بحسابك' : 'Connected Firebase Project & Your UID Rules'}</h3>
          <p style="font-size:0.88rem; color:var(--text-secondary);">Project ID: <strong>${escapeHtml(fbCfg.projectId)}</strong> · Signed In UID: <code style="font-size:0.78rem;">${escapeHtml(owner.uid || '')}</code></p>
          <details style="padding:0.75rem; border-radius:12px; background:var(--lg-pill-bg); border:1px solid var(--lg-border);">
            <summary style="cursor:pointer; font-weight:700; font-size:0.88rem; color:var(--accent-gold);">
              ${ar ? 'عرض/نسخ قواعد Firestore Rules الجاهزة لحسابك (لحل خطأ Missing permissions)' : 'View/Copy Firestore Security Rules For Your Account'}
            </summary>
            <div style="margin-top:0.65rem; display:grid; gap:0.5rem;">
              <button type="button" class="btn btn-cyan btn-sm" id="settings-copy-rules" style="justify-self:start;"><i class="fas fa-copy"></i> ${ar ? 'نسخ القواعد جاهزة' : 'Copy Rules'}</button>
              <pre style="padding:0.75rem; border-radius:10px; background:rgba(0,0,0,0.45); overflow-x:auto; font-size:0.75rem; direction:ltr;"><code>${escapeHtml(buildFirestoreRulesSnippet(owner.uid || 'YOUR_OWNER_UID'))}</code></pre>
            </div>
          </details>
          <div style="display:flex; flex-wrap:wrap; gap:0.55rem; margin-top:0.25rem;">
            <button type="button" class="btn btn-gold btn-sm" id="settings-dl-fb-config">
              <i class="fas fa-file-download"></i> ${ar ? 'تحميل ملف src/firebase-config.js (لتفعيل القراءة للزوار)' : 'Download src/firebase-config.js'}
            </button>
            <button type="button" class="btn btn-danger btn-sm" id="clear-fb-override">${ar ? 'مسح إعدادات Firebase المحلية' : 'Clear Browser Firebase Override'}</button>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#settings-dl-fb-config')?.addEventListener('click', () => {
      downloadFirebaseConfigFile(fbCfg);
      showStatusToast({
        title: ar ? 'تم تحميل firebase-config.js!' : 'Downloaded firebase-config.js!',
        desc: ar ? 'استبدل به الملف في src/firebase-config.js وارفعه لـ GitHub.' : 'Replace src/firebase-config.js and push.',
        variant: 'emerald',
        timeout: 6000
      });
    });

    root.querySelector('#settings-copy-rules')?.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(buildFirestoreRulesSnippet(owner.uid || 'YOUR_OWNER_UID')).catch(() => {});
      showStatusToast({ title: ar ? 'تم نسخ قواعد Firestore بنجاح!' : 'Rules copied!', variant: 'emerald' });
    });

    root.querySelector('#sync-settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      saveSyncSettings({
        repoOwner: root.querySelector('#ss-owner').value.trim(),
        repoName: root.querySelector('#ss-repo').value.trim(),
        branch: root.querySelector('#ss-branch').value.trim() || 'main',
        rememberTokens: root.querySelector('#ss-remember').checked,
        githubToken: root.querySelector('#ss-token').value.trim(),
        imgbbApiKey: root.querySelector('#ss-imgbb').value.trim()
      });
      showStatusToast({ title: ar ? 'تم حفظ إعدادات المزامنة!' : 'Sync settings saved!', variant: 'emerald' });
    });

    root.querySelector('#clear-fb-override').addEventListener('click', () => {
      clearLocalFirebaseConfig();
      resetFirebaseClient();
      renderStudioPage(container);
    });
  }

  drawShell();
}
