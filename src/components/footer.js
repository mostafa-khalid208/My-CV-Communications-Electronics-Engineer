import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { getPortfolio } from '../core/store.js';
import { navigate } from '../core/router.js';

let footerTapCount = 0;
let footerTapTimer = null;

export async function renderFooter() {
  const footerEl = document.getElementById('mks-footer');
  if (!footerEl) return;

  const portfolio = await getPortfolio().catch(() => null);
  const name = isAr()
    ? portfolio?.identity?.nameAr || 'مصطفى خالد سلام'
    : portfolio?.identity?.nameEn || 'Mostafa Khalid Sallam';
  const year = new Date().getFullYear();

  footerEl.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-inner">
        <div>
          <div style="font-weight:700; font-size:0.98rem; margin-bottom:0.2rem;">
            <span id="mks-footer-secret" style="cursor:default; touch-action:manipulation; display:inline-block; padding-inline:2px;">© ${year}</span>
            <span class="text-gradient-gold">${escapeHtml(name)}</span> · MKS.Tech
          </div>
          <div class="footer-meta">
            ${escapeHtml(t('footer_rights'))} · ${isAr() ? 'مبني بتقنية Liquid Glass & PWA' : 'Engineered with Liquid Glass & PWA'}
          </div>
        </div>
        <div class="footer-links">
          <a href="${routeHref('articles')}" class="btn btn-glass btn-sm" data-link>
            <i class="fas fa-newspaper"></i> ${escapeHtml(t('nav_articles'))}
          </a>
          <a href="${routeHref('teachings')}" class="btn btn-glass btn-sm" data-link>
            <i class="fas fa-chalkboard-teacher"></i> ${escapeHtml(t('nav_teachings'))}
          </a>
          <a href="${routeHref('projects')}" class="btn btn-glass btn-sm" data-link>
            <i class="fas fa-project-diagram"></i> ${escapeHtml(t('nav_projects'))}
          </a>
          <a href="${routeHref('contact')}" class="btn btn-glass btn-sm" data-link>
            <i class="fas fa-envelope"></i> ${escapeHtml(t('nav_contact'))}
          </a>
        </div>
      </div>
    </footer>
  `;

  // Discreet 5-tap entry on copyright year for Owner Studio (zero visible button for visitors)
  footerEl.querySelector('#mks-footer-secret')?.addEventListener('click', () => {
    footerTapCount++;
    clearTimeout(footerTapTimer);
    if (footerTapCount >= 5) {
      footerTapCount = 0;
      navigate('/studio');
      return;
    }
    footerTapTimer = setTimeout(() => {
      footerTapCount = 0;
    }, 1800);
  });
}
