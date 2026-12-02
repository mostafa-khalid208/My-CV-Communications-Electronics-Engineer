import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';

export async function renderSkillsPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const categories = portfolio.skills || [];
  let activeCat = 'all';

  updateRouteHead({ title: t('skills_title'), description: t('skills_subtitle') });

  function draw() {
    const shown = activeCat === 'all' ? categories : categories.filter((c) => c.id === activeCat);
    container.innerHTML = `
      <div class="container page-enter">
        <div class="page-hero-header">
          <span class="chip chip-gold"><i class="fas fa-code"></i> ${escapeHtml(t('nav_skills'))}</span>
          <h1 class="page-title text-gradient-gold">${escapeHtml(t('skills_title'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('skills_subtitle'))}</p>
        </div>

        <div class="liquid-glass toolbar-card" style="align-items:center;">
          <div class="filter-carousel wrap-desktop">
            <button type="button" class="filter-pill ${activeCat === 'all' ? 'active' : ''}" data-cat="all">${escapeHtml(t('tab_all'))}</button>
            ${categories
              .map(
                (c) => `<button type="button" class="filter-pill ${activeCat === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">
                  <i class="${escapeHtml(c.icon || 'fas fa-code')}"></i> ${escapeHtml(ar ? c.titleAr : c.titleEn)}
                </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="cards-grid-2">
          ${shown
            .map(
              (cat) => `
            <article class="liquid-glass liquid-glass-interactive" style="padding:1.6rem;">
              <div style="display:flex; align-items:center; gap:0.85rem; margin-bottom:1.1rem;">
                <div class="hub-icon"><i class="${escapeHtml(cat.icon || 'fas fa-code')}"></i></div>
                <h2 style="font-size:1.18rem; font-weight:700;">${escapeHtml(ar ? cat.titleAr : cat.titleEn)}</h2>
              </div>
              <div style="display:flex; flex-wrap:wrap; gap:0.55rem;">
                ${(cat.items || [])
                  .map((sk) => `<span class="chip chip-gold" style="font-size:0.86rem; padding:0.42rem 0.95rem;">${escapeHtml(sk)}</span>`)
                  .join('')}
              </div>
            </article>`
            )
            .join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.cat;
        draw();
      });
    });
  }

  draw();
}
