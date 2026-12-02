import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { isSafeUrl } from '../core/security.js';

export async function renderProjectsPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const allProjects = portfolio.projects || [];
  let activeFilter = 'all';

  updateRouteHead({ title: t('proj_title'), description: t('proj_subtitle') });

  const filters = [
    { id: 'all', label: t('proj_filter_all') },
    { id: 'mobile', label: t('proj_filter_mobile') },
    { id: 'web', label: t('proj_filter_web') },
    { id: 'iot', label: t('proj_filter_iot') }
  ];

  function draw() {
    const list = activeFilter === 'all' ? allProjects : allProjects.filter((p) => p.category === activeFilter);

    container.innerHTML = `
      <div class="container page-enter">
        <div class="page-hero-header">
          <span class="chip chip-gold"><i class="fas fa-project-diagram"></i> ${escapeHtml(t('nav_projects'))}</span>
          <h1 class="page-title text-gradient-gold">${escapeHtml(t('proj_title'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('proj_subtitle'))}</p>
        </div>

        <div class="liquid-glass toolbar-card" style="align-items:center;">
          <div class="filter-carousel wrap-desktop">
            ${filters
              .map(
                (f) => `<button type="button" class="filter-pill ${activeFilter === f.id ? 'active' : ''}" data-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="cards-grid-2">
          ${list
            .map((p) => {
              const title = ar ? p.titleAr : p.titleEn;
              const type = ar ? p.typeAr : p.typeEn;
              const stack = ar ? p.stackAr : p.stackEn;
              const bullets = ar ? p.bulletsAr || [] : p.bulletsEn || [];
              return `
              <article class="liquid-glass liquid-glass-interactive project-card">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem;">
                  <span class="chip chip-cyan"><i class="${escapeHtml(p.icon || 'fas fa-code')}"></i> ${escapeHtml(type)}</span>
                </div>
                <h2 style="font-size:1.2rem; font-weight:700;">${escapeHtml(title)}</h2>
                <div class="chip chip-gold" style="align-self:flex-start;">${escapeHtml(stack)}</div>
                <ul class="bullet-list">
                  ${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
                </ul>
                <div class="project-actions-row">
                  ${(p.links || [])
                    .map((lnk) =>
                      isSafeUrl(lnk.url)
                        ? `<a href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">
                            <i class="${escapeHtml(lnk.icon || 'fas fa-external-link-alt')}"></i>
                            ${escapeHtml(ar ? lnk.labelAr || lnk.labelEn : lnk.labelEn || lnk.labelAr)}
                          </a>`
                        : ''
                    )
                    .join('')}
                </div>
              </article>`;
            })
            .join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        draw();
      });
    });
  }

  draw();
}
