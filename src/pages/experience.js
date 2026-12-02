import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { isSafeUrl } from '../core/security.js';

export async function renderExperiencePage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const items = portfolio.experiences || [];

  updateRouteHead({ title: t('exp_title'), description: t('exp_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-briefcase"></i> ${escapeHtml(t('nav_experience'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('exp_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('exp_subtitle'))}</p>
      </div>

      <div class="timeline-stack">
        ${items
          .map((exp) => {
            const role = ar ? exp.roleAr : exp.roleEn;
            const company = ar ? exp.companyAr : exp.companyEn;
            const period = ar ? exp.periodAr : exp.periodEn;
            const bullets = ar ? exp.bulletsAr || [] : exp.bulletsEn || [];
            const roleUrl = exp.roleUrl && isSafeUrl(exp.roleUrl) ? exp.roleUrl : '';

            return `
            <div class="timeline-row">
              <div class="timeline-rail">
                <div class="timeline-node"><i class="fas fa-briefcase"></i></div>
                <div class="timeline-stem"></div>
              </div>
              <article class="liquid-glass liquid-glass-interactive timeline-card">
                <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:0.75rem;">
                  <div>
                    <h2 style="font-size:1.18rem; font-weight:700; color:var(--text-main);">
                      ${
                        roleUrl
                          ? `<a href="${escapeHtml(roleUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none; border-bottom:1px dashed var(--accent-gold);">${escapeHtml(role)}</a>`
                          : escapeHtml(role)
                      }
                    </h2>
                    <p style="color:var(--accent-cyan-soft); font-weight:600; font-size:0.95rem; margin-top:0.25rem;">${escapeHtml(company)}</p>
                  </div>
                  <div style="display:flex; flex-wrap:wrap; gap:0.45rem; align-items:center;">
                    ${exp.current ? `<span class="chip chip-emerald"><span class="status-dot"></span> ${escapeHtml(t('exp_present'))}</span>` : ''}
                    <span class="chip chip-gold"><i class="far fa-calendar-alt"></i> ${escapeHtml(period)}</span>
                  </div>
                </div>

                ${
                  bullets.length
                    ? `<ul class="bullet-list">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                    : ''
                }

                ${
                  exp.skills?.length
                    ? `<div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
                        ${exp.skills
                          .map((sk) => {
                            const label = ar ? sk.labelAr || sk.labelEn : sk.labelEn || sk.labelAr;
                            return sk.url && isSafeUrl(sk.url)
                              ? `<a href="${escapeHtml(sk.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm"><i class="fas fa-external-link-alt"></i> ${escapeHtml(label)}</a>`
                              : `<span class="chip chip-cyan">${escapeHtml(label)}</span>`;
                          })
                          .join('')}
                      </div>`
                    : ''
                }
              </article>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}
