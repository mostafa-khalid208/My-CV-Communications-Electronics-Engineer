import { applyTheme } from './core/theme.js';
import { applyDocumentLang, onLanguageChange, t, escapeHtml } from './core/i18n.js';
import { initAmbientBackground, observeReveals } from './core/background.js';
import { initContentPrivacy } from './core/privacy.js';
import { initPwaAndNetwork } from './core/pwa.js';
import { initRouter, getCurrentRoute, updateRouteHead, navigate, setDynamicBrandMeta } from './core/router.js';
import { getPortfolio } from './core/store.js';
import { routeHref } from './core/root.js';
import { renderNavbar, initNavbarBehaviors, closeNavbarMenus } from './components/navbar.js';
import { renderFooter } from './components/footer.js';

import { renderHomePage } from './pages/home.js';
import { renderAboutPage } from './pages/about.js';
import { renderSpecializationsPage } from './pages/specializations.js';
import { renderExperiencePage } from './pages/experience.js';
import { renderEducationPage } from './pages/education.js';
import { renderProjectsPage } from './pages/projects.js';
import { renderSkillsPage } from './pages/skills.js';
import { renderTrainingPage } from './pages/training.js';
import { renderCoursesPage } from './pages/courses.js';
import { renderCertificatesPage } from './pages/certificates.js';
import { renderContactPage } from './pages/contact.js';
import { renderArticlesPage } from './pages/articles.js';
import { renderArticleDetailPage } from './pages/articleDetail.js';
import { renderTeachingsPage } from './pages/teachings.js';
import { renderTeachingDetailPage } from './pages/teachingDetail.js';
import { renderStudioPage } from './pages/studio.js';

const ROUTE_HANDLERS = {
  home: renderHomePage,
  about: renderAboutPage,
  specializations: renderSpecializationsPage,
  experience: renderExperiencePage,
  education: renderEducationPage,
  projects: renderProjectsPage,
  skills: renderSkillsPage,
  training: renderTrainingPage,
  courses: renderCoursesPage,
  certificates: renderCertificatesPage,
  contact: renderContactPage,
  articles: renderArticlesPage,
  'article-detail': renderArticleDetailPage,
  teachings: renderTeachingsPage,
  'teaching-detail': renderTeachingDetailPage,
  studio: renderStudioPage
};

async function renderCurrentRoute(route) {
  const mainEl = document.getElementById('mks-app');
  if (!mainEl) return;

  document.body.classList.toggle('mks-studio-mode', route.name === 'studio');
  const pf = await getPortfolio().catch(() => null);
  if (pf?.meta) setDynamicBrandMeta(pf.meta);
  closeNavbarMenus();
  await renderNavbar();

  const renderPageContent = async () => {
    const handler = ROUTE_HANDLERS[route.name];
    if (handler) {
      try {
        await handler(mainEl, route.params || {});
      } catch (err) {
        console.error('Page render error:', err);
        mainEl.innerHTML = `
          <div class="container page-enter">
            <div class="liquid-glass reader-shell" style="text-align:center;">
              <h1 class="page-title text-gradient-gold">Oops</h1>
              <p style="color:var(--text-secondary); margin-bottom:1.25rem;">${escapeHtml(err.message || 'Failed to load content.')}</p>
              <a href="${routeHref('')}" class="btn btn-gold" data-link>${escapeHtml(t('not_found_home'))}</a>
            </div>
          </div>
        `;
      }
    } else {
      updateRouteHead({ title: t('not_found_title') });
      mainEl.innerHTML = `
        <div class="container page-enter">
          <div class="liquid-glass reader-shell" style="text-align:center;">
            <div class="text-gradient-gold" style="font-size:4.5rem; font-weight:900; font-family:var(--font-display); line-height:1;">404</div>
            <h1 class="page-title">${escapeHtml(t('not_found_title'))}</h1>
            <p style="color:var(--text-secondary); margin-bottom:1.5rem;">${escapeHtml(t('not_found_desc'))}</p>
            <a href="${routeHref('')}" class="btn btn-gold" data-link>${escapeHtml(t('not_found_home'))}</a>
          </div>
        </div>
      `;
    }
    observeReveals(mainEl);
  };

  const allowViewTransition =
    typeof document.startViewTransition === 'function' &&
    !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) &&
    mainEl.children.length > 0;

  if (allowViewTransition) {
    try {
      await document.startViewTransition(renderPageContent).finished;
    } catch {
      await renderPageContent();
    }
  } else {
    await renderPageContent();
  }

  await renderFooter();
}

function boot() {
  applyTheme();
  applyDocumentLang();
  initAmbientBackground();
  initContentPrivacy();
  initNavbarBehaviors();
  initPwaAndNetwork();

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      navigate('/studio');
    }
  });

  onLanguageChange(() => {
    renderCurrentRoute(getCurrentRoute());
  });

  initRouter((route) => {
    renderCurrentRoute(route);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
