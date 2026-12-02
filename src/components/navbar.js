import { CONFIG } from '../config.js';
import { getLang, toggleLanguage, t, escapeHtml } from '../core/i18n.js';
import { getTheme, toggleTheme } from '../core/theme.js';
import { routeHref, resolveAsset } from '../core/root.js';
import { getCurrentRoute, navigate } from '../core/router.js';
import { triggerInstallOrGuide, isStandaloneApp } from '../core/pwa.js';
import { getPortfolio } from '../core/store.js';

let drawerOpen = false;
let moreOpen = false;
let logoTapCount = 0;
let logoTapTimer = null;

function isRouteActive(itemId, currentName) {
  if (itemId === 'articles' && currentName === 'article-detail') return true;
  if (itemId === 'teachings' && currentName === 'teaching-detail') return true;
  return itemId === currentName;
}

export async function renderNavbar() {
  const headerEl = document.getElementById('mks-navbar');
  if (!headerEl) return;

  const portfolio = await getPortfolio().catch(() => null);
  const meta = portfolio?.meta || { brandPrefix: 'MKS', brandSuffix: '.Tech' };
  const brandIcon = meta?.siteIconUrl || resolveAsset('assets/images/icon.png');
  const avatar = brandIcon;
  const cvUrl = portfolio?.identity?.cvUrl || '#';
  const route = getCurrentRoute();
  const lang = getLang();
  const theme = getTheme();

  const topItems = CONFIG.routeMeta.filter((r) => r.inTopBar);
  const moreItems = CONFIG.routeMeta.filter((r) => r.inMore);
  const dockItems = CONFIG.routeMeta.filter((r) => r.inDock);
  const moreActive = moreItems.some((m) => isRouteActive(m.id, route.name));

  headerEl.innerHTML = `
    <div class="navbar-wrap">
      <div class="navbar-pill liquid-pill ${window.scrollY > 24 ? 'scrolled' : ''}" id="mks-nav-pill">
        <a href="${routeHref('')}" class="brand-link" id="mks-brand-trigger" style="touch-action:manipulation;" data-link>
          <img src="${escapeHtml(avatar)}" alt="MKS.Tech" class="brand-avatar" draggable="false" onerror="this.style.display='none'">
          <span class="brand-wordmark">${escapeHtml(meta.brandPrefix)}<span>${escapeHtml(meta.brandSuffix)}</span></span>
        </a>

        <nav class="desktop-nav" aria-label="Main Navigation">
          ${topItems
            .map(
              (item) => `
            <a href="${routeHref(item.path === '/' ? '' : item.path.slice(1))}"
               class="nav-item-link ${isRouteActive(item.id, route.name) ? 'active' : ''}"
               data-link>
              ${escapeHtml(t(item.labelKey))}
            </a>`
            )
            .join('')}

          <div class="nav-more-wrap">
            <button type="button" class="nav-item-link ${moreActive ? 'active' : ''}" id="nav-more-btn"
                    style="background:${moreActive ? 'var(--grad-gold)' : 'transparent'}; border:none; cursor:pointer; display:inline-flex; align-items:center; gap:0.35rem;"
                    aria-expanded="${moreOpen}">
              <span>${escapeHtml(t('nav_more'))}</span>
              <i class="fas fa-chevron-down" style="font-size:0.72rem;"></i>
            </button>
            ${
              moreOpen
                ? `<div class="nav-dropdown liquid-glass" id="nav-more-dropdown">
                    ${moreItems
                      .map(
                        (m) => `
                      <a href="${routeHref(m.path.slice(1))}" class="${isRouteActive(m.id, route.name) ? 'active' : ''}" data-link>
                        <i class="${escapeHtml(m.icon)}"></i>
                        <span>${escapeHtml(t(m.labelKey))}</span>
                      </a>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        </nav>

        <div class="nav-actions">
          <button type="button" class="btn-icon lang-toggle-btn" id="nav-lang-btn" title="Language">
            ${lang === 'en' ? 'عربي' : 'EN'}
          </button>
          <button type="button" class="btn-icon" id="nav-theme-btn" title="Theme" aria-label="Toggle Theme">
            <i class="fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}"></i>
          </button>
          ${
            !isStandaloneApp()
              ? `<button type="button" class="btn btn-glass btn-sm pwa-install-nav" id="nav-pwa-btn">
                  <i class="fas fa-mobile-alt"></i>
                  <span>${escapeHtml(t('cta_install_app'))}</span>
                </button>`
              : ''
          }
          <button type="button" class="btn-icon mobile-menu-trigger" id="nav-drawer-open" aria-label="${escapeHtml(t('nav_menu'))}">
            <i class="fas fa-bars"></i>
          </button>
        </div>
      </div>
    </div>

    <!-- Floating Mobile Liquid Glass Quick Dock -->
    <div class="mobile-dock-wrap">
      <nav class="mobile-dock liquid-pill" aria-label="Mobile Quick Navigation">
        ${dockItems
          .map(
            (item) => `
          <a href="${routeHref(item.path === '/' ? '' : item.path.slice(1))}"
             class="dock-item ${isRouteActive(item.id, route.name) ? 'active' : ''}"
             data-link>
            <i class="${escapeHtml(item.icon)}"></i>
            <span>${escapeHtml(t(item.labelKey).split(' ')[0])}</span>
          </a>`
          )
          .join('')}
        <button type="button" class="dock-item ${drawerOpen ? 'active' : ''}" id="dock-menu-btn">
          <i class="fas fa-th-large"></i>
          <span>${escapeHtml(t('nav_menu'))}</span>
        </button>
      </nav>
    </div>

    <!-- Scroll-To-Top Ring -->
    <button type="button" class="scroll-top-btn" id="mks-scroll-top" aria-label="Scroll to top">
      <svg class="scroll-top-svg" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="20"></circle>
      </svg>
      <i class="fas fa-chevron-up"></i>
    </button>

    ${
      drawerOpen
        ? `<div class="liquid-drawer-backdrop" id="mks-mobile-drawer">
            <div class="drawer-top">
              <div class="brand-link">
                <img src="${escapeHtml(avatar)}" alt="MKS.Tech" class="brand-avatar" draggable="false" onerror="this.style.display='none'">
                <span class="brand-wordmark">${escapeHtml(meta.brandPrefix)}<span>${escapeHtml(meta.brandSuffix)}</span></span>
              </div>
              <button type="button" class="btn-icon" id="drawer-close-btn" aria-label="${escapeHtml(t('cta_close'))}">
                <i class="fas fa-times"></i>
              </button>
            </div>
            <div class="drawer-grid">
              ${CONFIG.routeMeta
                .map(
                  (item) => `
                <a href="${routeHref(item.path === '/' ? '' : item.path.slice(1))}"
                   class="drawer-tile ${isRouteActive(item.id, route.name) ? 'active' : ''}"
                   data-link>
                  <i class="${escapeHtml(item.icon)}"></i>
                  <span>${escapeHtml(t(item.labelKey))}</span>
                </a>`
                )
                .join('')}
            </div>
            <div class="drawer-footer-actions">
              ${
                cvUrl && cvUrl !== '#'
                  ? `<a href="${escapeHtml(cvUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
                      <i class="fas fa-download"></i> ${escapeHtml(t('cta_download_cv'))}
                    </a>`
                  : ''
              }
              ${
                !isStandaloneApp()
                  ? `<button type="button" class="btn btn-glass" id="drawer-pwa-btn">
                      <i class="fas fa-mobile-alt"></i> ${escapeHtml(t('cta_install_app'))}
                    </button>`
                  : ''
              }
            </div>
          </div>`
        : ''
    }
  `;

  // Discreet Owner entry: 5 rapid taps on MKS.Tech logo opens /studio silently (works cleanly on mobile touch too)
  headerEl.querySelector('#mks-brand-trigger')?.addEventListener('click', (e) => {
    logoTapCount++;
    clearTimeout(logoTapTimer);
    if (logoTapCount >= 2 && logoTapCount < 5) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (logoTapCount >= 5) {
      e.preventDefault();
      e.stopImmediatePropagation();
      logoTapCount = 0;
      navigate('/studio');
      return;
    }
    logoTapTimer = setTimeout(() => {
      logoTapCount = 0;
    }, 1800);
  });

  headerEl.querySelector('#nav-lang-btn')?.addEventListener('click', () => {
    toggleLanguage();
  });

  headerEl.querySelector('#nav-theme-btn')?.addEventListener('click', () => {
    toggleTheme();
    renderNavbar();
  });

  headerEl.querySelector('#nav-pwa-btn')?.addEventListener('click', triggerInstallOrGuide);
  headerEl.querySelector('#drawer-pwa-btn')?.addEventListener('click', () => {
    closeDrawer();
    triggerInstallOrGuide();
  });

  const moreBtn = headerEl.querySelector('#nav-more-btn');
  moreBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    moreOpen = !moreOpen;
    renderNavbar();
  });

  headerEl.querySelector('#nav-drawer-open')?.addEventListener('click', openDrawer);
  headerEl.querySelector('#dock-menu-btn')?.addEventListener('click', () => {
    if (drawerOpen) closeDrawer();
    else openDrawer();
  });
  headerEl.querySelector('#drawer-close-btn')?.addEventListener('click', closeDrawer);

  headerEl.querySelectorAll('#mks-mobile-drawer a').forEach((a) => {
    a.addEventListener('click', () => closeDrawer());
  });

  const drawerEl = headerEl.querySelector('#mks-mobile-drawer');
  if (drawerEl) {
    let sx = 0, sy = 0;
    drawerEl.addEventListener('touchstart', (e) => {
      sx = e.changedTouches[0].screenX;
      sy = e.changedTouches[0].screenY;
    }, { passive: true });
    drawerEl.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].screenX - sx;
      const dy = e.changedTouches[0].screenY - sy;
      if (dy < -65 || Math.abs(dx) > 80) closeDrawer();
    }, { passive: true });
  }

  const scrollBtn = headerEl.querySelector('#mks-scroll-top');
  scrollBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  updateScrollProgress();
}

function openDrawer() {
  drawerOpen = true;
  document.body.style.overflow = 'hidden';
  renderNavbar();
}

function closeDrawer() {
  drawerOpen = false;
  document.body.style.overflow = '';
  renderNavbar();
}

export function closeNavbarMenus() {
  let changed = false;
  if (moreOpen) {
    moreOpen = false;
    changed = true;
  }
  if (drawerOpen) {
    drawerOpen = false;
    document.body.style.overflow = '';
    changed = true;
  }
  if (changed) renderNavbar();
}

export function initNavbarBehaviors() {
  document.addEventListener('click', (e) => {
    if (moreOpen && !e.target.closest('.nav-more-wrap')) {
      moreOpen = false;
      renderNavbar();
    }
  });

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
}

function updateScrollProgress() {
  const pill = document.getElementById('mks-nav-pill');
  const btn = document.getElementById('mks-scroll-top');
  if (pill) pill.classList.toggle('scrolled', window.scrollY > 24);
  if (btn) {
    btn.classList.toggle('visible', window.scrollY > 240);
    const circle = btn.querySelector('circle');
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (circle && maxScroll > 0) {
      const frac = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
      circle.style.strokeDashoffset = String(126 - frac * 126);
    }
  }
}
