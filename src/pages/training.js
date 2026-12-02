import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { canEmbedInVault, openVault } from '../core/vault.js';
import { isSafeUrl } from '../core/security.js';

export async function renderTrainingPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const items = portfolio.trainings || [];

  updateRouteHead({ title: t('training_title'), description: t('training_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-certificate"></i> ${escapeHtml(t('nav_training'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('training_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('training_subtitle'))}</p>
      </div>

      <div style="display:grid; gap:0.9rem; max-width:920px; margin-inline:auto;">
        ${items
          .map((item) => {
            const prov = ar ? item.providerAr : item.providerEn;
            const title = ar ? item.titleAr : item.titleEn;
            return `
            <article class="liquid-glass liquid-glass-interactive" style="padding:1.15rem 1.4rem; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1rem;">
              <div style="display:flex; align-items:center; gap:0.95rem; flex:1; min-width:220px;">
                <div class="hub-icon"><i class="${escapeHtml(item.icon || 'fas fa-certificate')}"></i></div>
                <div>
                  <div style="font-size:0.82rem; font-weight:700; color:var(--accent-gold);">${escapeHtml(prov)}</div>
                  <div style="font-size:1rem; font-weight:600;">${escapeHtml(title)}</div>
                </div>
              </div>
              ${
                item.url && isSafeUrl(item.url)
                  ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm training-view-btn" data-title="${escapeHtml(title)}">
                      <i class="fas fa-eye"></i> ${escapeHtml(t('cta_view'))}
                    </a>`
                  : ''
              }
            </article>`;
          })
          .join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('.training-view-btn').forEach((btn) => {
    const url = btn.getAttribute('href');
    if (canEmbedInVault(url)) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openVault(url, btn.dataset.title);
      });
    }
  });
}
