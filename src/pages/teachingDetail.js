import { CONFIG } from '../config.js';
import { getTeachings } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { updateRouteHead } from '../core/router.js';
import { renderRichContent, buildEmbedHtml } from '../core/embeds.js';
import { copyAndToast, getCleanShareUrl, shareSocial, showStatusToast } from '../core/share.js';
import { isSafeUrl } from '../core/security.js';

export async function renderTeachingDetailPage(container, params) {
  const id = params.id;
  const ar = isAr();

  const teachings = await getTeachings();
  const item = teachings.find((x) => String(x.id) === String(id));

  if (!item) {
    updateRouteHead({ title: t('not_found_title') });
    container.innerHTML = `
      <div class="container page-enter">
        <div class="liquid-glass reader-shell" style="text-align:center;">
          <h1 class="page-title text-gradient-gold">${escapeHtml(t('not_found_title'))}</h1>
          <p style="color:var(--text-secondary); margin-bottom:1.5rem;">${escapeHtml(t('not_found_desc'))}</p>
          <a href="${routeHref('teachings')}" class="btn btn-gold" data-link>${escapeHtml(t('cta_back_teachings'))}</a>
        </div>
      </div>
    `;
    return;
  }

  let title = (ar ? item.title?.ar || item.title?.en : item.title?.en || item.title?.ar) || '';
  let summary = (ar ? item.summary?.ar || item.summary?.en : item.summary?.en || item.summary?.ar) || '';
  const desc = (ar ? item.description?.ar || item.description?.en : item.description?.en || item.description?.ar) || summary;
  const image = item.image && item.image !== '#' ? item.image : CONFIG.fallbackTeachingImage;
  const shareUrl = getCleanShareUrl('teaching', item.id);

  let shareTitle = title;
  if (item.type === 'coupon' && item.couponCode) {
    shareTitle = `🎟️ ${item.couponCode} - ${title}`;
  }

  updateRouteHead({ title: shareTitle, description: summary, image });

  const typeLabel =
    item.type === 'seminar'
      ? t('badge_seminar')
      : item.type === 'coupon'
        ? item.couponType === 'free'
          ? t('badge_coupon_free')
          : t('badge_coupon_discount')
        : t('badge_course');

  const videoHtml = item.video_url && !String(desc).includes(item.video_url) ? buildEmbedHtml(item.video_url) : '';
  const bodyHtml = renderRichContent(desc) + videoHtml;
  const enrollLabel = item.type === 'coupon' ? t('btn_get_coupon') : t('btn_enroll');

  container.innerHTML = `
    <div class="container page-enter">
      <div style="max-width:920px; margin-inline:auto; margin-bottom:1rem; display:flex; justify-content:space-between; align-items:center;">
        <a href="${routeHref('teachings')}" class="btn btn-glass btn-sm" data-link>
          <i class="fas fa-arrow-${ar ? 'right' : 'left'}"></i> ${escapeHtml(t('cta_back_teachings'))}
        </a>
        <span class="chip chip-gold">${escapeHtml((item.platform || 'OTHER').toUpperCase())}</span>
      </div>

      <article class="liquid-glass reader-shell">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" class="reader-cover" onerror="this.src='${CONFIG.fallbackTeachingImage}'; this.onerror=null;">

        <div class="reader-meta-bar">
          <span class="chip chip-emerald">${escapeHtml(typeLabel)}</span>
          ${item.rating ? `<span class="chip chip-gold"><i class="fas fa-star"></i> ${escapeHtml(item.rating)} ${escapeHtml(t('teaching_rating'))}</span>` : ''}
          ${item.students ? `<span class="chip chip-cyan"><i class="fas fa-users"></i> ${Number(item.students).toLocaleString()} ${escapeHtml(t('teaching_students'))}</span>` : ''}
          ${item.attendees ? `<span class="chip chip-cyan"><i class="fas fa-users"></i> ${Number(item.attendees).toLocaleString()} ${escapeHtml(t('teaching_attendees'))}</span>` : ''}
          ${item.duration ? `<span class="chip"><i class="far fa-clock"></i> ${escapeHtml(item.duration)}</span>` : ''}
          ${item.date ? `<span class="chip"><i class="far fa-calendar"></i> ${escapeHtml(item.date)}</span>` : ''}
        </div>

        <h1 class="reader-title">${escapeHtml(title)}</h1>

        ${
          item.price?.current
            ? `<div style="display:flex; align-items:baseline; gap:0.75rem; margin-bottom:1.25rem;">
                <span class="text-gradient-gold" style="font-size:1.85rem; font-weight:800;">${escapeHtml(item.price.current)}</span>
                ${item.price.original ? `<span style="text-decoration:line-through; color:var(--text-muted); font-size:1.1rem;">${escapeHtml(item.price.original)}</span>` : ''}
              </div>`
            : ''
        }

        ${
          item.type === 'coupon' && item.couponCode
            ? `<div class="liquid-glass" style="padding:1.4rem; margin-bottom:1.5rem; text-align:center; border-color:rgba(16,185,129,0.45); background:linear-gradient(135deg, rgba(6,95,70,0.45), rgba(4,120,87,0.35));">
                <div style="font-weight:700; margin-bottom:0.6rem; color:#fef08a;">🎟️ ${ar ? 'كود الخصم الحصري (اضغط للنسخ)' : 'Exclusive Coupon Code (Tap to Copy)'}</div>
                <div class="coupon-box-sm" id="detail-coupon-copy" style="font-size:1.25rem; max-width:380px; margin:0 auto 0.85rem;">${escapeHtml(item.couponCode)}</div>
                <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:1rem; font-size:0.88rem; color:#e2e8f0;">
                  ${item.validUntil ? `<span><i class="far fa-calendar-check"></i> ${escapeHtml(t('coupon_valid_until'))}: <strong>${escapeHtml(item.validUntil)}</strong></span>` : ''}
                  ${item.spotsLeft ? `<span><i class="fas fa-bolt"></i> ${escapeHtml(t('coupon_spots_left'))}: <strong>${escapeHtml(item.spotsLeft)}</strong></span>` : ''}
                </div>
              </div>`
            : ''
        }

        <div class="reader-share-bar">
          ${
            item.link && isSafeUrl(item.link)
              ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">
                  <i class="fas fa-external-link-alt"></i> ${escapeHtml(enrollLabel)}
                </a>`
              : ''
          }
          <button type="button" class="btn btn-cyan btn-sm" id="teach-copy-btn"><i class="fas fa-link"></i> ${escapeHtml(t('share_copy'))}</button>
          <button type="button" class="btn btn-glass btn-sm" id="teach-fb-btn"><i class="fab fa-facebook"></i> Facebook</button>
          <button type="button" class="btn btn-glass btn-sm" id="teach-wa-btn"><i class="fab fa-whatsapp"></i> WhatsApp</button>
          <button type="button" class="btn btn-glass btn-sm" id="teach-x-btn"><i class="fab fa-x-twitter"></i> X</button>
          <button type="button" class="btn btn-glass btn-sm" id="teach-print-btn"><i class="fas fa-print"></i> ${escapeHtml(t('share_print'))}</button>
        </div>

        <div class="reader-body" dir="${ar ? 'rtl' : 'ltr'}">
          ${bodyHtml}
        </div>

        ${
          item.tags?.length
            ? `<div style="margin-top:1.75rem; padding-top:1.2rem; border-top:1px solid var(--lg-border); display:flex; flex-wrap:wrap; gap:0.45rem;">
                ${item.tags.map((tg) => `<span class="chip chip-cyan">${escapeHtml(tg)}</span>`).join('')}
              </div>`
            : ''
        }
      </article>
    </div>
  `;

  container.querySelector('#detail-coupon-copy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(item.couponCode);
      showStatusToast({ title: t('cta_copied'), desc: item.couponCode, variant: 'emerald' });
    } catch {}
  });
  container.querySelector('#teach-copy-btn').addEventListener('click', () => {
    copyAndToast({ title: shareTitle, summary, image, url: shareUrl });
  });
  container.querySelector('#teach-fb-btn').addEventListener('click', () => shareSocial('facebook', { url: shareUrl, title: shareTitle }));
  container.querySelector('#teach-wa-btn').addEventListener('click', () => shareSocial('whatsapp', { url: shareUrl, title: shareTitle }));
  container.querySelector('#teach-x-btn').addEventListener('click', () => shareSocial('twitter', { url: shareUrl, title: shareTitle }));
  container.querySelector('#teach-print-btn').addEventListener('click', () => window.print());
}
