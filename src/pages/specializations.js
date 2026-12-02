import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';

export async function renderSpecializationsPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const items = portfolio.specializations || [];

  updateRouteHead({ title: t('spec_title'), description: t('spec_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-star"></i> ${escapeHtml(t('nav_specializations'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('spec_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('spec_subtitle'))}</p>
      </div>

      <div class="cards-grid-3">
        ${items
          .map(
            (item) => `
          <article class="liquid-glass liquid-glass-interactive spec-card">
            <div class="spec-icon-lg"><i class="${escapeHtml(item.icon || 'fas fa-star')}"></i></div>
            <h2 style="font-size:1.2rem; font-weight:700;">${escapeHtml(ar ? item.titleAr : item.titleEn)}</h2>
            <p style="color:var(--text-secondary); font-size:0.92rem;">${escapeHtml(ar ? item.descAr : item.descEn)}</p>
          </article>`
          )
          .join('')}
      </div>
    </div>
  `;
}
