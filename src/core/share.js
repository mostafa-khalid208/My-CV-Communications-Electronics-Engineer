import { CONFIG } from '../config.js';
import { t, isAr, escapeHtml } from './i18n.js';
import { absoluteUrl } from './root.js';

export function getCleanShareUrl(type, id) {
  if (type === 'article') return absoluteUrl(`articles/${id}`);
  if (type === 'teaching') return absoluteUrl(`teachings/${id}`);
  return window.location.href;
}

function getToastStack() {
  let stack = document.getElementById('mks-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'mks-toast-stack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  return stack;
}

export function showStatusToast({ title, desc = '', variant = 'gold', timeout = 3500 }) {
  const stack = getToastStack();
  const el = document.createElement('div');
  el.className = 'share-toast liquid-glass';
  el.style.borderColor = variant === 'emerald' ? 'rgba(16,185,129,0.5)' : variant === 'danger' ? 'rgba(244,63,94,0.5)' : 'var(--lg-border-gold)';
  el.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem;">
      <div>
        <div class="share-toast-title">${escapeHtml(title)}</div>
        ${desc ? `<div class="share-toast-desc">${escapeHtml(desc)}</div>` : ''}
      </div>
      <button type="button" class="btn-icon" style="min-width:1.9rem;height:1.9rem;" aria-label="Close"><i class="fas fa-times"></i></button>
    </div>
  `;
  el.querySelector('button').addEventListener('click', () => el.remove());
  stack.appendChild(el);
  if (timeout > 0) setTimeout(() => el.remove(), timeout);
}

export function showRichShareToast({ title, summary, image, url }) {
  const stack = getToastStack();
  const prev = stack.querySelector('#active-rich-share-toast');
  if (prev) prev.remove();

  const imgSrc = image && image !== '#' ? image : CONFIG.fallbackArticleImage;
  const el = document.createElement('div');
  el.id = 'active-rich-share-toast';
  el.className = 'share-toast liquid-glass';

  el.innerHTML = `
    <div class="share-toast-top">
      <span class="chip chip-emerald"><i class="fas fa-check-circle"></i> ${escapeHtml(t('share_copied_badge'))}</span>
      <button type="button" class="btn-icon" style="min-width:1.9rem;height:1.9rem;" aria-label="Close">
        <i class="fas fa-times"></i>
      </button>
    </div>
    <div class="share-toast-body">
      <img class="share-toast-thumb" src="${escapeHtml(imgSrc)}" alt="" onerror="this.src='${CONFIG.fallbackArticleImage}'">
      <div style="min-width:0;">
        <div class="share-toast-title">${escapeHtml(title || CONFIG.siteName)}</div>
        <div class="share-toast-desc">${escapeHtml(summary || '')}</div>
      </div>
    </div>
    <div class="share-toast-actions">
      <button type="button" class="btn btn-gold btn-sm" id="toast-native-share" style="flex:1;">
        <i class="fas fa-share-alt"></i> ${escapeHtml(t('share_native'))}
      </button>
      <a class="btn btn-glass btn-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="flex:1;">
        <i class="fas fa-external-link-alt"></i> ${escapeHtml(t('share_open'))}
      </a>
    </div>
  `;

  el.querySelector('.share-toast-top button').addEventListener('click', () => el.remove());
  el.querySelector('#toast-native-share').addEventListener('click', () => {
    nativeShare({ title, summary, url });
  });

  stack.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

export async function copyAndToast({ title, summary, image, url }) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
    }
  } catch {}
  showRichShareToast({ title, summary, image, url });
}

export async function nativeShare({ title, summary, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text: `${title}\n${summary || ''}`, url });
      return;
    } catch {}
  }
  try {
    await navigator.clipboard.writeText(`${title}\n${summary || ''}\n${url}`);
    showStatusToast({ title: isAr() ? 'تم نسخ النص والرابط!' : 'Title & link copied!', variant: 'emerald' });
  } catch {}
}

export function shareSocial(platform, { url, title }) {
  const u = encodeURIComponent(url);
  const txt = encodeURIComponent(title || CONFIG.siteName);
  const endpoints = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    twitter: `https://twitter.com/intent/tweet?url=${u}&text=${txt}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    whatsapp: `https://wa.me/?text=${txt}%20${u}`
  };
  const target = endpoints[platform];
  if (target) window.open(target, '_blank', 'noopener,noreferrer,width=640,height=520');
}
