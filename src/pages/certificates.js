import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { canEmbedInVault, openVault } from '../core/vault.js';
import { isSafeUrl } from '../core/security.js';

export async function renderCertificatesPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const certs = portfolio.certificates || [];

  updateRouteHead({ title: t('certs_title'), description: t('certs_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-award"></i> ${escapeHtml(t('nav_certificates'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('certs_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('certs_subtitle'))}</p>
      </div>

      <div class="cards-grid-3">
        ${certs
          .map((c) => {
            const title = ar ? c.titleAr : c.titleEn;
            const issuer = ar ? c.issuerAr : c.issuerEn;
            const date = ar ? c.dateAr : c.dateEn;
            return `
            <article class="liquid-glass liquid-glass-interactive spec-card">
              <div class="spec-icon-lg"><i class="${escapeHtml(c.icon || 'fas fa-award')}"></i></div>
              <span class="chip chip-cyan">${escapeHtml(date)}</span>
              <h2 style="font-size:1.08rem; font-weight:700; line-height:1.45;">${escapeHtml(title)}</h2>
              <p style="color:var(--text-secondary); font-size:0.88rem; margin-bottom:0.5rem;">${escapeHtml(issuer)}</p>
              ${
                c.url && isSafeUrl(c.url)
                  ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm cert-view-btn" data-title="${escapeHtml(title)}" style="margin-top:auto;">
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

  container.querySelectorAll('.cert-view-btn').forEach((btn) => {
    const url = btn.getAttribute('href');
    if (canEmbedInVault(url)) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openVault(url, btn.dataset.title);
      });
    }
  });
}
