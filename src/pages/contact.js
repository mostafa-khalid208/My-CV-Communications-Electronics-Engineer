import { getPortfolio } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { updateRouteHead } from '../core/router.js';
import { showStatusToast } from '../core/share.js';
import { isSafeUrl } from '../core/security.js';

export async function renderContactPage(container) {
  const portfolio = await getPortfolio();
  const ar = isAr();
  const contacts = portfolio.contacts || [];
  const id = portfolio.identity || {};
  const mainLinks = contacts.filter((c) => !c.special);
  const specialLinks = contacts.filter((c) => c.special);
  const primaryEmail = contacts.find((c) => c.url?.startsWith('mailto:'))?.url?.replace('mailto:', '') || 'mostafa.khalid.sallam208@gmail.com';

  updateRouteHead({ title: t('contact_title'), description: t('contact_subtitle') });

  container.innerHTML = `
    <div class="container page-enter">
      <div class="page-hero-header">
        <span class="chip chip-gold"><i class="fas fa-envelope"></i> ${escapeHtml(t('nav_contact'))}</span>
        <h1 class="page-title text-gradient-gold">${escapeHtml(t('contact_title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('contact_subtitle'))}</p>
      </div>

      <div class="contact-links-grid">
        ${mainLinks
          .map((item) => {
            const label = ar ? item.labelAr || item.labelEn : item.labelEn || item.labelAr;
            const external = item.url && !item.url.startsWith('mailto:') && !item.url.startsWith('tel:');
            return isSafeUrl(item.url)
              ? `<a href="${escapeHtml(item.url)}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="liquid-glass liquid-glass-interactive contact-tile">
                  <i class="${escapeHtml(item.icon || 'fas fa-link')}"></i>
                  <span>${escapeHtml(label)}</span>
                </a>`
              : '';
          })
          .join('')}
      </div>

      ${
        specialLinks.length
          ? `<section style="margin-bottom:2rem;">
              <h2 style="font-size:1.22rem; font-weight:700; margin-bottom:1rem; color:var(--accent-cyan-soft);">
                <i class="fas fa-rocket"></i> ${escapeHtml(t('contact_direct_apps'))}
              </h2>
              <div class="contact-links-grid">
                ${specialLinks
                  .map((item) => {
                    const label = ar ? item.labelAr || item.labelEn : item.labelEn || item.labelAr;
                    return isSafeUrl(item.url)
                      ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="liquid-glass liquid-glass-interactive contact-tile special-tile">
                          <i class="${escapeHtml(item.icon || 'fas fa-globe')}"></i>
                          <span>${escapeHtml(label)}</span>
                        </a>`
                      : '';
                  })
                  .join('')}
              </div>
            </section>`
          : ''
      }

      <div class="cards-grid-2">
        <div class="liquid-glass" style="padding:1.6rem; display:flex; flex-direction:column; gap:1rem;">
          <h2 style="font-size:1.2rem; font-weight:700;">${escapeHtml(ar ? 'معلومات مباشرة' : 'Direct Details')}</h2>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; padding:0.9rem; border-radius:14px; background:var(--lg-pill-bg); border:1px solid var(--lg-border);">
            <div style="min-width:0;">
              <div style="font-size:0.75rem; color:var(--text-muted);">${ar ? 'البريد الإلكتروني' : 'Email'}</div>
              <div style="font-weight:600; word-break:break-all;">${escapeHtml(primaryEmail)}</div>
            </div>
            <button type="button" class="btn btn-gold btn-sm" id="copy-email-btn">
              <i class="fas fa-copy"></i> ${escapeHtml(t('cta_copy_email'))}
            </button>
          </div>
          <div style="display:grid; gap:0.7rem; color:var(--text-secondary); font-size:0.94rem;">
            <div><i class="fas fa-map-marker-alt" style="color:var(--accent-gold); width:1.3rem;"></i> ${escapeHtml(ar ? id.locationAr : id.locationEn)}</div>
            <div><i class="fas fa-flag" style="color:var(--accent-gold); width:1.3rem;"></i> ${escapeHtml(ar ? id.militaryAr : id.militaryEn)}</div>
          </div>
        </div>

        <form class="liquid-glass" id="contact-mailto-form" style="padding:1.6rem; display:grid; gap:0.9rem;">
          <h2 style="font-size:1.2rem; font-weight:700;">${escapeHtml(t('contact_form_title'))}</h2>
          <div class="cards-grid-2" style="gap:0.75rem;">
            <input type="text" required class="lg-input" id="cf-name" placeholder="${escapeHtml(t('contact_form_name'))}">
            <input type="email" required class="lg-input" id="cf-email" placeholder="${escapeHtml(t('contact_form_email'))}">
          </div>
          <input type="text" class="lg-input" id="cf-subject" placeholder="${escapeHtml(t('contact_form_subject'))}">
          <textarea rows="3" required class="lg-textarea" id="cf-message" placeholder="${escapeHtml(t('contact_form_message'))}"></textarea>
          <button type="submit" class="btn btn-gold"><i class="fas fa-paper-plane"></i> ${escapeHtml(t('contact_form_send'))}</button>
          <p style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(t('contact_form_note'))}</p>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#copy-email-btn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(primaryEmail);
      showStatusToast({ title: t('cta_copied'), desc: primaryEmail, variant: 'emerald' });
    } catch {}
  });

  container.querySelector('#contact-mailto-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = container.querySelector('#cf-name').value.trim();
    const email = container.querySelector('#cf-email').value.trim();
    const subject = container.querySelector('#cf-subject').value.trim() || `Portfolio Inquiry from ${name}`;
    const msg = container.querySelector('#cf-message').value.trim();
    const mailto = `mailto:${encodeURIComponent(primaryEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${msg}`)}`;
    window.location.href = mailto;
  });
}
