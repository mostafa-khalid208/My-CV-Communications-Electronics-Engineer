import { t, escapeHtml } from './i18n.js';
import { isSafeUrl } from './security.js';

export function canEmbedInVault(url) {
  if (!url) return false;
  return /drive\.google\.com|\.pdf($|\?)/i.test(url);
}

function toEmbedUrl(url) {
  let embedUrl = url;
  if (embedUrl.includes('drive.google.com/file/') && embedUrl.includes('/view')) {
    embedUrl = embedUrl.split('?')[0].replace('/view', '/preview');
  } else if (embedUrl.includes('drive.google.com/drive/') || embedUrl.includes('drive.google.com/folders/')) {
    const match = embedUrl.match(/folders\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      embedUrl = `https://drive.google.com/embeddedfolderview?id=${match[1]}#grid`;
    }
  }
  return embedUrl;
}

export function openVault(url, titleText = '') {
  if (!isSafeUrl(url, false)) return;
  const existing = document.getElementById('mks-data-vault');
  if (existing) existing.remove();

  const embedUrl = toEmbedUrl(url);
  const modal = document.createElement('div');
  modal.id = 'mks-data-vault';
  modal.className = 'modal-backdrop';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  modal.innerHTML = `
    <div class="modal-panel modal-wide liquid-glass">
      <div class="modal-header">
        <div style="display:flex; align-items:center; gap:0.65rem; min-width:0;">
          <i class="fas fa-shield-alt" style="color:var(--accent-gold); font-size:1.2rem;"></i>
          <h3 class="modal-title" style="font-size:1.1rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
            ${escapeHtml(titleText || t('vault_title'))}
          </h3>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center; flex-shrink:0;">
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">
            <i class="fas fa-external-link-alt"></i> ${escapeHtml(t('vault_external'))}
          </a>
          <button type="button" class="btn-icon" id="vault-close-btn" aria-label="${escapeHtml(t('cta_close'))}">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
      <div class="vault-frame-wrap">
        <iframe src="${escapeHtml(embedUrl)}" title="${escapeHtml(titleText || t('vault_title'))}" loading="lazy"></iframe>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector('#vault-close-btn').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}
