import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';

export async function renderAboutPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const about = portfolio.about || {};
  const pillars = about.pillars || [];
  const paragraphs = ar ? about.paragraphsAr || [] : about.paragraphsEn || [];

  updateRouteHead({ title: t('about_title'), description: t('about_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-user"></i> ${escapeHtml(t('nav_about'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('about_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('about_subtitle'))}</p>
      </div>

      ${
        pillars.length
          ? `<div class="pillars-grid">
              ${pillars
                .map(
                  (p) => `
                <article class="liquid-glass liquid-glass-interactive pillar-card">
                  <div class="hub-icon"><i class="${escapeHtml(p.icon || 'fas fa-star')}"></i></div>
                  <h2 style="font-size:1.15rem; font-weight:700;">${escapeHtml(ar ? p.titleAr : p.titleEn)}</h2>
                  <p style="color:var(--text-secondary); font-size:0.93rem;">${escapeHtml(ar ? p.textAr : p.textEn)}</p>
                </article>`
                )
                .join('')}
            </div>`
          : ''
      }

      <article class="liquid-glass about-prose-card">
        <h2 style="font-size:1.25rem; font-weight:700; color:var(--accent-gold); margin-bottom:1.1rem;">
          ${escapeHtml(t('about_story_title'))}
        </h2>
        ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      </article>
    </div>
  `;
}
