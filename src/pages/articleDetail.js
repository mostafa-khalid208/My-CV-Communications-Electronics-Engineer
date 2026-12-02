import { CONFIG, normalizeCategory } from '../config.js';
import { getArticleById, getArticlesSummary } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { updateRouteHead } from '../core/router.js';
import { renderRichContent, typesetMathIfPresent, buildEmbedHtml } from '../core/embeds.js';
import { copyAndToast, getCleanShareUrl, shareSocial } from '../core/share.js';
import { isSafeUrl } from '../core/security.js';

function pickActionLinkIcon(url = '', label = '') {
  const s = `${url} ${label}`.toLowerCase();
  if (s.includes('facebook') || s.includes('fb.watch')) return 'fab fa-facebook';
  if (s.includes('linkedin')) return 'fab fa-linkedin';
  if (s.includes('youtube') || s.includes('youtu.be')) return 'fab fa-youtube';
  if (s.includes('tiktok')) return 'fab fa-tiktok';
  if (s.includes('instagram')) return 'fab fa-instagram';
  if (s.includes('twitter') || s.includes('x.com')) return 'fab fa-x-twitter';
  if (s.includes('github')) return 'fab fa-github';
  if (s.includes('udemy')) return 'fas fa-graduation-cap';
  if (s.includes('.pdf') || s.includes('drive.google')) return 'fas fa-file-alt';
  return 'fas fa-external-link-alt';
}

export async function renderArticleDetailPage(container, params) {
  const id = params.id;
  const ar = isAr();

  container.innerHTML = `<div class="container"><div class="liquid-glass reader-shell" style="text-align:center; padding:3rem;">${ar ? 'جاري تحميل المقال...' : 'Loading article...'}</div></div>`;

  const [article, summaryList] = await Promise.all([
    getArticleById(id),
    getArticlesSummary().catch(() => [])
  ]);

  if (!article) {
    updateRouteHead({ title: t('not_found_title') });
    container.innerHTML = `
      <div class="container page-enter">
        <div class="liquid-glass reader-shell" style="text-align:center;">
          <h1 class="page-title text-gradient-gold">${escapeHtml(t('not_found_title'))}</h1>
          <p style="color:var(--text-secondary); margin-bottom:1.5rem;">${escapeHtml(t('not_found_desc'))}</p>
          <a href="${routeHref('articles')}" class="btn btn-gold" data-link>${escapeHtml(t('cta_back_articles'))}</a>
        </div>
      </div>
    `;
    return;
  }

  const title = (ar ? article.title?.ar || article.title?.en : article.title?.en || article.title?.ar) || '';
  const summary = (ar ? article.summary?.ar || article.summary?.en : article.summary?.en || article.summary?.ar) || '';
  const rawContent = (ar ? article.content?.ar || article.content?.en : article.content?.en || article.content?.ar) || summary;
  const image = article.image && article.image !== '#' ? article.image : CONFIG.fallbackArticleImage;
  const catObj = CONFIG.articleCategories.find((c) => c.id === normalizeCategory(article.category));
  const catLabel = catObj ? (ar ? catObj.ar : catObj.en) : article.category || '';

  const extraLinks = Array.isArray(article.links)
    ? article.links.filter((lk) => lk && lk.url && isSafeUrl(lk.url, false))
    : [];

  const actionLinksHtml = extraLinks.length
    ? `<div style="margin-top:1.75rem; padding-top:1.25rem; border-top:1px solid var(--lg-border);">
         <h4 style="font-size:0.98rem; font-weight:700; margin-bottom:0.75rem; color:var(--accent-gold);">
           <i class="fas fa-link"></i> ${escapeHtml(ar ? 'روابط ومصادر المنشور' : 'Related Links & Resources')}
         </h4>
         <div style="display:flex; flex-wrap:wrap; gap:0.65rem;">
           ${extraLinks
             .map(
               (lk) => `<a href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-cyan btn-sm"><i class="${escapeHtml(pickActionLinkIcon(lk.url, lk.label))}"></i> <span>${escapeHtml(lk.label || lk.url)}</span></a>`
             )
             .join('')}
         </div>
       </div>`
    : '';

  // Also render any dedicated embeds array created in the Studio!
  const extraEmbedsHtml = Array.isArray(article.embeds) && article.embeds.length
    ? `<hr><h4>${escapeHtml(t('share_sources'))}</h4>` +
      article.embeds.map((e) => buildEmbedHtml(typeof e === 'string' ? e : e.url || e.code || '')).join('')
    : '';

  const renderedBody = renderRichContent(rawContent) + actionLinksHtml + extraEmbedsHtml;
  const shareUrl = getCleanShareUrl('article', article.id);

  updateRouteHead({ title, description: summary, image });

  // Neighbor navigation (newer / older in summaryList)
  const idx = summaryList.findIndex((a) => String(a.id) === String(article.id));
  const newerArt = idx > 0 ? summaryList[idx - 1] : null;
  const olderArt = idx >= 0 && idx < summaryList.length - 1 ? summaryList[idx + 1] : null;

  container.innerHTML = `
    <div class="container page-enter">
      <div style="max-width:920px; margin-inline:auto; margin-bottom:1rem; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem;">
        <a href="${routeHref('articles')}" class="btn btn-glass btn-sm" data-link>
          <i class="fas fa-arrow-${ar ? 'right' : 'left'}"></i> ${escapeHtml(t('cta_back_articles'))}
        </a>
        <span class="chip chip-cyan">#${escapeHtml(article.id)}</span>
      </div>

      <article class="liquid-glass reader-shell">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" class="reader-cover" onerror="this.src='${CONFIG.fallbackArticleImage}'; this.onerror=null;">

        <div class="reader-meta-bar">
          ${catLabel ? `<span class="chip chip-gold">${escapeHtml(catLabel)}</span>` : ''}
          ${article.date ? `<span class="chip chip-cyan"><i class="far fa-calendar-alt"></i> ${escapeHtml(article.date)}</span>` : ''}
        </div>

        <h1 class="reader-title">${escapeHtml(title)}</h1>
        ${summary ? `<p style="color:var(--text-secondary); font-size:1.02rem; margin-bottom:1.25rem; line-height:1.75;">${escapeHtml(summary)}</p>` : ''}

        <div class="reader-share-bar">
          <button type="button" class="btn btn-gold btn-sm" id="art-copy-btn">
            <i class="fas fa-link"></i> ${escapeHtml(t('share_copy'))}
          </button>
          <button type="button" class="btn btn-glass btn-sm" id="art-fb-btn"><i class="fab fa-facebook"></i> Facebook</button>
          <button type="button" class="btn btn-glass btn-sm" id="art-li-btn"><i class="fab fa-linkedin"></i> LinkedIn</button>
          <button type="button" class="btn btn-glass btn-sm" id="art-wa-btn"><i class="fab fa-whatsapp"></i> WhatsApp</button>
          <button type="button" class="btn btn-glass btn-sm" id="art-x-btn"><i class="fab fa-x-twitter"></i> X</button>
          <button type="button" class="btn btn-glass btn-sm" id="art-print-btn"><i class="fas fa-print"></i> ${escapeHtml(t('share_print'))}</button>
        </div>

        <div class="reader-body" id="mks-article-body" dir="${ar ? 'rtl' : 'ltr'}">
          ${renderedBody}
        </div>

        ${
          article.tags?.length
            ? `<div style="margin-top:2rem; padding-top:1.25rem; border-top:1px solid var(--lg-border); display:flex; flex-wrap:wrap; gap:0.45rem;">
                ${article.tags
                  .map((tg) => {
                    const cleanTg = String(tg || '').replace(/^#/, '').trim();
                    if (!cleanTg) return '';
                    return `<a href="${routeHref(`articles?tag=${encodeURIComponent(cleanTg)}`)}" class="chip chip-gold" style="text-decoration:none;" data-link>#${escapeHtml(cleanTg)}</a>`;
                  })
                  .join('')}
              </div>`
            : ''
        }

        <div style="margin-top:2rem; padding-top:1.25rem; border-top:1px solid var(--lg-border); display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.75rem;">
          ${
            newerArt
              ? `<a href="${routeHref(`articles/${newerArt.id}`)}" class="btn btn-glass btn-sm" data-link>
                  <i class="fas fa-arrow-${ar ? 'right' : 'left'}"></i> ${escapeHtml(t('articles_prev'))}
                </a>`
              : '<span></span>'
          }
          ${
            olderArt
              ? `<a href="${routeHref(`articles/${olderArt.id}`)}" class="btn btn-glass btn-sm" data-link>
                  ${escapeHtml(t('articles_next'))} <i class="fas fa-arrow-${ar ? 'left' : 'right'}"></i>
                </a>`
              : ''
          }
        </div>
      </article>
    </div>
  `;

  // Typeset MathJax equations cleanly
  await typesetMathIfPresent(container.querySelector('#mks-article-body'));

  container.querySelector('#art-copy-btn').addEventListener('click', () => {
    copyAndToast({ title, summary, image, url: shareUrl });
  });
  container.querySelector('#art-fb-btn').addEventListener('click', () => shareSocial('facebook', { url: shareUrl, title }));
  container.querySelector('#art-li-btn').addEventListener('click', () => shareSocial('linkedin', { url: shareUrl, title }));
  container.querySelector('#art-wa-btn').addEventListener('click', () => shareSocial('whatsapp', { url: shareUrl, title }));
  container.querySelector('#art-x-btn').addEventListener('click', () => shareSocial('twitter', { url: shareUrl, title }));
  container.querySelector('#art-print-btn').addEventListener('click', () => window.print());
}
