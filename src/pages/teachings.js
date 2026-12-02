import { CONFIG } from '../config.js';
import { getTeachings } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { updateRouteHead } from '../core/router.js';
import { copyAndToast, getCleanShareUrl, showStatusToast } from '../core/share.js';
import { isSafeUrl } from '../core/security.js';

export async function renderTeachingsPage(container) {
  const teachings = await getTeachings();
  const ar = isAr();

  let mainType = 'all';
  let platform = 'all';
  let searchTerm = '';

  updateRouteHead({
    title: t('teachings_title'),
    description: t('teachings_subtitle'),
    image: CONFIG.fallbackTeachingImage
  });

  function renderGrid() {
    const grid = container.querySelector('#teachings-hub-grid');
    if (!grid) return;

    const term = searchTerm.trim().toLowerCase();
    const list = teachings.filter((item) => {
      if (mainType !== 'all' && item.type !== mainType) return false;
      if (platform !== 'all' && item.platform !== platform) return false;
      if (!term) return true;
      const tEn = (item.title?.en || '').toLowerCase();
      const tAr = (item.title?.ar || '').toLowerCase();
      const code = (item.couponCode || '').toLowerCase();
      const tags = (item.tags || []).join(' ').toLowerCase();
      return tEn.includes(term) || tAr.includes(term) || code.includes(term) || tags.includes(term);
    });

    if (!list.length) {
      grid.innerHTML = `<div class="liquid-glass" style="grid-column:1/-1; padding:3rem 1.5rem; text-align:center; color:var(--text-secondary);">${escapeHtml(t('articles_none'))}</div>`;
      return;
    }

    grid.innerHTML = list
      .map((item) => {
        const title = (ar ? item.title?.ar || item.title?.en : item.title?.en || item.title?.ar) || '';
        const summary = (ar ? item.summary?.ar || item.summary?.en : item.summary?.en || item.summary?.ar) || '';
        const img = item.image && item.image !== '#' ? item.image : CONFIG.fallbackTeachingImage;
        const detailHref = routeHref(`teachings/${item.id}`);

        let badgeClass = 'chip-cyan';
        let badgeLabel = t('badge_course');
        if (item.type === 'seminar') {
          badgeClass = 'chip-gold';
          badgeLabel = t('badge_seminar');
        } else if (item.type === 'coupon') {
          if (item.couponType === 'free') {
            badgeClass = 'chip-emerald';
            badgeLabel = t('badge_coupon_free');
          } else {
            badgeClass = 'chip-gold';
            badgeLabel = t('badge_coupon_discount');
          }
        }

        const platLabel = item.platform ? item.platform.toUpperCase() : 'OTHER';
        const ctaText = item.type === 'coupon' ? t('btn_get_coupon') : t('btn_enroll');

        return `
        <article class="liquid-glass liquid-glass-interactive media-card">
          <a href="${detailHref}" class="media-thumb" data-link style="display:block;">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.src='${CONFIG.fallbackTeachingImage}'; this.onerror=null;">
            <span class="chip ${badgeClass} media-badge-tl" style="backdrop-filter:blur(10px);">${escapeHtml(badgeLabel)}</span>
            <span class="chip media-badge-br">${escapeHtml(platLabel)}</span>
          </a>
          <div class="media-body">
            <h2 class="media-title">${escapeHtml(title)}</h2>
            ${
              item.type === 'coupon' && item.couponCode
                ? `<div class="coupon-box-sm copy-coupon-trigger" data-code="${escapeHtml(item.couponCode)}" title="${escapeHtml(t('coupon_copy_hint'))}">
                    <i class="fas fa-ticket-alt"></i> ${escapeHtml(item.couponCode)}
                  </div>`
                : `<p class="media-summary">${escapeHtml(summary)}</p>`
            }
            ${
              item.price?.current
                ? `<div style="display:flex; align-items:center; gap:0.5rem;">
                    <span class="chip chip-gold">${escapeHtml(item.price.current)}</span>
                    ${item.price.original ? `<span style="text-decoration:line-through; color:var(--text-muted); font-size:0.84rem;">${escapeHtml(item.price.original)}</span>` : ''}
                  </div>`
                : ''
            }
            <div class="media-footer">
              <a href="${detailHref}" class="btn btn-glass btn-sm" data-link>
                <i class="fas fa-info-circle"></i> ${escapeHtml(t('btn_details'))}
              </a>
              <button type="button" class="btn-icon teach-share-btn" data-id="${escapeHtml(item.id)}" title="${escapeHtml(t('share_copy'))}">
                <i class="fas fa-share-alt"></i>
              </button>
              ${
                item.link && isSafeUrl(item.link)
                  ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm" style="flex:1;">
                      ${escapeHtml(ctaText)}
                    </a>`
                  : ''
              }
            </div>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('.copy-coupon-trigger').forEach((box) => {
      box.addEventListener('click', async () => {
        const code = box.dataset.code;
        try {
          await navigator.clipboard.writeText(code);
          showStatusToast({ title: t('cta_copied'), desc: code, variant: 'emerald' });
        } catch {}
      });
    });

    grid.querySelectorAll('.teach-share-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = teachings.find((x) => String(x.id) === String(btn.dataset.id));
        if (!item) return;
        let title = ar ? item.title?.ar || item.title?.en : item.title?.en || item.title?.ar;
        let summary = ar ? item.summary?.ar || item.summary?.en : item.summary?.en || item.summary?.ar;
        if (item.type === 'coupon' && item.couponCode) {
          title = `🎟️ ${item.couponCode} — ${title}`;
        }
        const img = item.image && item.image !== '#' ? item.image : CONFIG.fallbackTeachingImage;
        copyAndToast({ title, summary, image: img, url: getCleanShareUrl('teaching', item.id) });
      });
    });
  }

  function renderSubFilters() {
    const subWrap = container.querySelector('#teachings-sub-filters');
    if (!subWrap) return;
    if (mainType === 'all') {
      subWrap.innerHTML = '';
      return;
    }

    const opts =
      mainType === 'course'
        ? [
            { id: 'all', label: t('plat_all') },
            { id: 'udemy', label: t('plat_udemy') },
            { id: 'youtube', label: t('plat_youtube') },
            { id: 'other', label: t('plat_other') }
          ]
        : mainType === 'seminar'
          ? [
              { id: 'all', label: t('plat_all') },
              { id: 'youtube', label: t('plat_youtube') },
              { id: 'other', label: t('plat_other') }
            ]
          : [
              { id: 'all', label: t('plat_all') },
              { id: 'udemy', label: t('plat_udemy') },
              { id: 'other', label: t('plat_other') }
            ];

    subWrap.innerHTML = `
      <div class="filter-bar-shell">
        <button type="button" class="btn-icon filter-scroll-arrow" id="tch-sub-prev" aria-label="Scroll platforms">
          <i class="fas fa-chevron-${ar ? 'right' : 'left'}"></i>
        </button>
        <div class="filter-carousel wrap-desktop" id="tch-sub-list">
          ${opts
            .map(
              (o) => `<button type="button" class="filter-pill ${platform === o.id ? 'active' : ''}" data-plat="${escapeHtml(o.id)}">${escapeHtml(o.label)}</button>`
            )
            .join('')}
        </div>
        <button type="button" class="btn-icon filter-scroll-arrow" id="tch-sub-next" aria-label="Scroll platforms">
          <i class="fas fa-chevron-${ar ? 'left' : 'right'}"></i>
        </button>
      </div>
    `;

    const subList = subWrap.querySelector('#tch-sub-list');
    const dirSign = ar ? -1 : 1;
    subWrap.querySelector('#tch-sub-prev')?.addEventListener('click', () => subList?.scrollBy({ left: -180 * dirSign, behavior: 'smooth' }));
    subWrap.querySelector('#tch-sub-next')?.addEventListener('click', () => subList?.scrollBy({ left: 180 * dirSign, behavior: 'smooth' }));

    subWrap.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        platform = btn.dataset.plat;
        renderSubFilters();
        renderGrid();
      });
    });
  }

  const tabs = [
    { id: 'all', label: t('tab_all') },
    { id: 'course', label: t('tab_course') },
    { id: 'seminar', label: t('tab_seminar') },
    { id: 'coupon', label: t('tab_coupon') }
  ];

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-chalkboard-teacher"></i> ${teachings.length}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('teachings_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('teachings_subtitle'))}</p>
      </div>

      <div class="liquid-glass toolbar-card">
        <div class="search-box">
          <i class="fas fa-search"></i>
          <input type="text" id="teachings-search-input" class="lg-input" placeholder="${escapeHtml(t('teachings_search'))}">
        </div>
        <div class="filter-carousel wrap-desktop">
          ${tabs
            .map(
              (tb) => `<button type="button" class="filter-pill ${mainType === tb.id ? 'active' : ''}" data-main="${escapeHtml(tb.id)}">${escapeHtml(tb.label)}</button>`
            )
            .join('')}
        </div>
        <div id="teachings-sub-filters"></div>
      </div>

      <div class="cards-grid-3" id="teachings-hub-grid"></div>
    </div>
  `;

  let debounce;
  container.querySelector('#teachings-search-input').addEventListener('input', (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      searchTerm = e.target.value;
      renderGrid();
    }, 200);
  });

  container.querySelectorAll('[data-main]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-main]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mainType = btn.dataset.main;
      platform = 'all';
      renderSubFilters();
      renderGrid();
    });
  });

  renderSubFilters();
  renderGrid();
}
