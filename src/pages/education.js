import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { canEmbedInVault, openVault } from '../core/vault.js';
import { isSafeUrl } from '../core/security.js';

export async function renderEducationPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const items = portfolio.education || [];
  const id = portfolio.identity || {};

  updateRouteHead({ title: t('edu_title'), description: t('edu_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-graduation-cap"></i> ${escapeHtml(t('nav_education'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('edu_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('edu_subtitle'))}</p>
      </div>

      <div style="display:grid; gap:1.5rem; max-width:900px; margin-inline:auto;">
        ${items
          .map(
            (edu) => `
          <article class="liquid-glass liquid-glass-interactive" style="padding:clamp(1.4rem, 3.5vw, 2.2rem); display:flex; flex-wrap:wrap; gap:1.35rem; align-items:center;">
            <div class="spec-icon-lg"><i class="${escapeHtml(edu.icon || 'fas fa-university')}"></i></div>
            <div style="flex:1; min-width:220px;">
              <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.55rem;">
                <span class="chip chip-gold">${escapeHtml(ar ? edu.gpaAr : edu.gpaEn)}</span>
                ${edu.periodEn || edu.periodAr ? `<span class="chip chip-cyan">${escapeHtml(ar ? edu.periodAr : edu.periodEn)}</span>` : ''}
              </div>
              <h2 style="font-size:1.3rem; font-weight:700; margin-bottom:0.35rem;">${escapeHtml(ar ? edu.degreeAr : edu.degreeEn)}</h2>
              <p style="color:var(--text-secondary); margin-bottom:0.9rem;">
                ${escapeHtml(ar ? edu.institutionAr : edu.institutionEn)}
                ${
                  edu.institutionUrl && isSafeUrl(edu.institutionUrl)
                    ? ` · <a href="${escapeHtml(edu.institutionUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan-soft); font-weight:600;">SVA</a>`
                    : ''
                }
              </p>
              ${
                edu.degreeUrl && isSafeUrl(edu.degreeUrl)
                  ? `<a href="${escapeHtml(edu.degreeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm edu-degree-btn" data-url="${escapeHtml(edu.degreeUrl)}">
                      <i class="fas fa-award"></i> ${escapeHtml(t('cta_view_degree'))}
                    </a>`
                  : ''
              }
            </div>
          </article>`
          )
          .join('')}

        <div class="cards-grid-2">
          <div class="liquid-glass" style="padding:1.4rem; display:flex; align-items:center; gap:1rem;">
            <div class="hub-icon"><i class="fas fa-map-marker-alt"></i></div>
            <div>
              <div style="font-size:0.78rem; color:var(--text-muted); font-weight:600;">${ar ? 'الموقع' : 'Location'}</div>
              <div style="font-weight:700;">${escapeHtml(ar ? id.locationAr : id.locationEn)}</div>
            </div>
          </div>
          <div class="liquid-glass" style="padding:1.4rem; display:flex; align-items:center; gap:1rem;">
            <div class="hub-icon"><i class="fas fa-flag"></i></div>
            <div>
              <div style="font-size:0.78rem; color:var(--text-muted); font-weight:600;">${ar ? 'الحالة' : 'Status'}</div>
              <div style="font-weight:700;">${escapeHtml(ar ? id.militaryAr : id.militaryEn)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.edu-degree-btn').forEach((btn) => {
    const url = btn.dataset.url;
    if (canEmbedInVault(url)) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openVault(url, t('cta_view_degree'));
      });
    }
  });
}
