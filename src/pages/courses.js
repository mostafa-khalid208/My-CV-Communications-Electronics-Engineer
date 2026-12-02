import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { canEmbedInVault, openVault } from '../core/vault.js';
import { isSafeUrl } from '../core/security.js';

export async function renderCoursesPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const items = portfolio.coursesDetails || [];

  updateRouteHead({ title: t('courses_title'), description: t('courses_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-book-open"></i> ${escapeHtml(t('nav_courses'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('courses_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('courses_subtitle'))}</p>
      </div>

      <div class="cards-grid-2">
        ${items
          .map((c) => {
            const title = ar ? c.titleAr : c.titleEn;
            const bullets = ar ? c.bulletsAr || [] : c.bulletsEn || [];
            return `
            <article class="liquid-glass liquid-glass-interactive" style="padding:1.55rem; display:flex; flex-direction:column; gap:1rem;">
              <div style="display:flex; align-items:flex-start; gap:0.85rem;">
                <div class="hub-icon" style="flex-shrink:0;"><i class="${escapeHtml(c.icon || 'fas fa-book-open')}"></i></div>
                <h2 style="font-size:1.08rem; font-weight:700; line-height:1.45;">${escapeHtml(title)}</h2>
              </div>
              <ul class="bullet-list">
                ${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
              </ul>
              ${
                c.certificateUrl && isSafeUrl(c.certificateUrl)
                  ? `<div style="margin-top:auto;">
                      <a href="${escapeHtml(c.certificateUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm course-cert-btn" data-title="${escapeHtml(title)}">
                        <i class="fas fa-certificate"></i> ${escapeHtml(t('cta_view_cert'))}
                      </a>
                    </div>`
                  : ''
              }
            </article>`;
          })
          .join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('.course-cert-btn').forEach((btn) => {
    const url = btn.getAttribute('href');
    if (canEmbedInVault(url)) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openVault(url, btn.dataset.title);
      });
    }
  });
}
