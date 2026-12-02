import { CONFIG, normalizeCategory } from '../config.js';
import { getArticlesSummary } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { updateRouteHead } from '../core/router.js';
import { copyAndToast, getCleanShareUrl } from '../core/share.js';

export async function renderArticlesPage(container) {
  const articles = await getArticlesSummary();
  const ar = isAr();

  let activeCat = 'all';
  let searchTerm = new URLSearchParams(window.location.search).get('tag') || '';
  let displayed = CONFIG.pageSize;

  updateRouteHead({
    title: t('articles_title'),
    description: t('articles_subtitle'),
    image: CONFIG.fallbackArticleImage
  });

  function getCategoryLabel(catId) {
    const norm = normalizeCategory(catId);
    const found = CONFIG.articleCategories.find((c) => c.id === norm);
    return found ? (ar ? found.ar : found.en) : norm;
  }

  function getFiltered() {
    const term = searchTerm.trim().toLowerCase();
    return articles.filter((a) => {
      const normCat = normalizeCategory(a.category);
      if (activeCat !== 'all' && normCat !== activeCat) return false;
      if (!term) return true;
      const tEn = (a.title?.en || '').toLowerCase();
      const tAr = (a.title?.ar || '').toLowerCase();
      const sEn = (a.summary?.en || '').toLowerCase();
      const sAr = (a.summary?.ar || '').toLowerCase();
      const tags = (a.tags || []).join(' ').toLowerCase();
      return tEn.includes(term) || tAr.includes(term) || sEn.includes(term) || sAr.includes(term) || tags.includes(term);
    });
  }

  function renderGrid() {
    const grid = container.querySelector('#articles-hub-grid');
    const loadMoreWrap = container.querySelector('#articles-load-more');
    const countEl = container.querySelector('#articles-count-chip');
    if (!grid) return;

    const list = getFiltered();
    if (countEl) {
      countEl.textContent = ar ? `${list.length} مقال` : `${list.length} Articles`;
    }

    if (!list.length) {
      grid.innerHTML = `<div class="liquid-glass" style="grid-column:1/-1; padding:3rem 1.5rem; text-align:center; color:var(--text-secondary);">${escapeHtml(t('articles_none'))}</div>`;
      if (loadMoreWrap) loadMoreWrap.innerHTML = '';
      return;
    }

    const slice = list.slice(0, displayed);
    grid.innerHTML = slice
      .map((art) => {
        const title = (ar ? art.title?.ar || art.title?.en : art.title?.en || art.title?.ar) || '';
        const summary = (ar ? art.summary?.ar || art.summary?.en : art.summary?.en || art.summary?.ar) || '';
        const img = art.image && art.image !== '#' ? art.image : CONFIG.fallbackArticleImage;
        const catLabel = getCategoryLabel(art.category);
        const tagsHtml = (art.tags || []).slice(0, 4).map((tg) => `<span class="chip" style="font-size:0.72rem; padding:0.2rem 0.55rem;">#${escapeHtml(tg.replace(/^#/, ''))}</span>`).join('');
        const href = routeHref(`articles/${art.id}`);

        return `
        <article class="liquid-glass liquid-glass-interactive media-card">
          <a href="${href}" class="media-thumb" data-link style="display:block;">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.src='${CONFIG.fallbackArticleImage}'; this.onerror=null;">
            <span class="chip chip-gold media-badge-tl" style="backdrop-filter:blur(10px);">${escapeHtml(catLabel)}</span>
            ${art.date ? `<span class="chip media-badge-br"><i class="far fa-calendar-alt"></i> ${escapeHtml(art.date)}</span>` : ''}
          </a>
          <div class="media-body">
            <h2 class="media-title">${escapeHtml(title)}</h2>
            <p class="media-summary">${escapeHtml(summary)}</p>
            <div class="media-tags">${tagsHtml}</div>
            <div class="media-footer">
              <a href="${href}" class="btn btn-gold btn-sm" style="flex:1;" data-link>
                <span>${escapeHtml(t('articles_read'))}</span>
                <i class="fas fa-arrow-${ar ? 'left' : 'right'}"></i>
              </a>
              <button type="button" class="btn-icon art-share-btn" data-id="${escapeHtml(art.id)}" title="${escapeHtml(t('share_copy'))}">
                <i class="fas fa-share-alt"></i>
              </button>
            </div>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('.art-share-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const art = articles.find((a) => String(a.id) === String(btn.dataset.id));
        if (!art) return;
        const title = ar ? art.title?.ar || art.title?.en : art.title?.en || art.title?.ar;
        const summary = ar ? art.summary?.ar || art.summary?.en : art.summary?.en || art.summary?.ar;
        const img = art.image && art.image !== '#' ? art.image : CONFIG.fallbackArticleImage;
        copyAndToast({ title, summary, image: img, url: getCleanShareUrl('article', art.id) });
      });
    });

    if (loadMoreWrap) {
      const remaining = list.length - displayed;
      loadMoreWrap.innerHTML =
        remaining > 0
          ? `<button type="button" class="btn btn-glass" id="btn-more-articles">
              <i class="fas fa-chevron-down"></i> ${escapeHtml(t('articles_load_more'))} (${remaining})
            </button>`
          : '';
      loadMoreWrap.querySelector('#btn-more-articles')?.addEventListener('click', () => {
        displayed += CONFIG.pageSize;
        renderGrid();
      });
    }
  }

  // Count articles per normalized category so every populated category is exposed cleanly
  const catCounts = new Map();
  articles.forEach((a) => {
    const norm = normalizeCategory(a.category);
    catCounts.set(norm, (catCounts.get(norm) || 0) + 1);
  });
  const knownIds = new Set(CONFIG.articleCategories.map((c) => c.id));
  const extraCats = [...catCounts.keys()]
    .filter((k) => !knownIds.has(k))
    .map((k) => ({ id: k, ar: k, en: k }));
  const visibleCats = [
    ...CONFIG.articleCategories.filter((c) => c.id === 'all' || catCounts.has(c.id)),
    ...extraCats
  ];

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold" id="articles-count-chip">${articles.length}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('articles_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('articles_subtitle'))}</p>
      </div>

      <div class="liquid-glass toolbar-card">
        <div class="search-box">
          <i class="fas fa-search"></i>
          <input type="text" id="articles-search-input" class="lg-input" value="${escapeHtml(searchTerm)}" placeholder="${escapeHtml(t('articles_search'))}">
        </div>
        <div class="filter-bar-shell">
          <button type="button" class="btn-icon filter-scroll-arrow" id="art-cat-prev" aria-label="Scroll categories">
            <i class="fas fa-chevron-${ar ? 'right' : 'left'}"></i>
          </button>
          <div class="filter-carousel wrap-desktop" id="art-cat-list">
            ${visibleCats
              .map((c) => {
                const cnt = c.id === 'all' ? articles.length : catCounts.get(c.id) || 0;
                return `<button type="button" class="filter-pill ${activeCat === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">${escapeHtml(ar ? c.ar : c.en)} <span style="opacity:0.72; font-size:0.74rem;">(${cnt})</span></button>`;
              })
              .join('')}
          </div>
          <button type="button" class="btn-icon filter-scroll-arrow" id="art-cat-next" aria-label="Scroll categories">
            <i class="fas fa-chevron-${ar ? 'left' : 'right'}"></i>
          </button>
          <button type="button" class="btn-icon filter-scroll-arrow" id="art-cat-expand" title="${ar ? 'عرض كل التصنيفات' : 'Show all categories'}" aria-expanded="false">
            <i class="fas fa-th-large"></i>
          </button>
        </div>
      </div>

      <div class="cards-grid-3" id="articles-hub-grid"></div>
      <div id="articles-load-more" style="display:flex; justify-content:center; margin-top:2rem;"></div>
    </div>
  `;

  const catListEl = container.querySelector('#art-cat-list');
  const stepSign = ar ? -1 : 1;
  container.querySelector('#art-cat-prev')?.addEventListener('click', () => {
    catListEl?.scrollBy({ left: -210 * stepSign, behavior: 'smooth' });
  });
  container.querySelector('#art-cat-next')?.addEventListener('click', () => {
    catListEl?.scrollBy({ left: 210 * stepSign, behavior: 'smooth' });
  });
  container.querySelector('#art-cat-expand')?.addEventListener('click', (e) => {
    const expanded = catListEl?.classList.toggle('expanded');
    e.currentTarget.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    e.currentTarget.innerHTML = expanded ? '<i class="fas fa-compress-alt"></i>' : '<i class="fas fa-th-large"></i>';
  });

  let debounce;
  container.querySelector('#articles-search-input').addEventListener('input', (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      searchTerm = e.target.value;
      displayed = CONFIG.pageSize;
      renderGrid();
    }, 200);
  });

  container.querySelectorAll('.filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCat = btn.dataset.cat;
      displayed = CONFIG.pageSize;
      renderGrid();
    });
  });

  renderGrid();
}
