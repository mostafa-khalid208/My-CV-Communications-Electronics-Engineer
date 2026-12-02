import { escapeHtml, isAr } from './i18n.js';

export const ICON_REGISTRY = [
  // Social & Professional Platforms
  { cls: 'fab fa-linkedin', label: 'LinkedIn', group: 'Social' },
  { cls: 'fab fa-github', label: 'GitHub', group: 'Social' },
  { cls: 'fab fa-facebook', label: 'Facebook', group: 'Social' },
  { cls: 'fab fa-x-twitter', label: 'X / Twitter', group: 'Social' },
  { cls: 'fab fa-threads', label: 'Threads', group: 'Social' },
  { cls: 'fab fa-instagram', label: 'Instagram', group: 'Social' },
  { cls: 'fab fa-youtube', label: 'YouTube', group: 'Social' },
  { cls: 'fab fa-tiktok', label: 'TikTok', group: 'Social' },
  { cls: 'fab fa-whatsapp', label: 'WhatsApp', group: 'Social' },
  { cls: 'fab fa-telegram', label: 'Telegram', group: 'Social' },
  { cls: 'fab fa-discord', label: 'Discord', group: 'Social' },
  { cls: 'fab fa-medium', label: 'Medium', group: 'Social' },
  { cls: 'fab fa-google-play', label: 'Google Play', group: 'Social' },
  { cls: 'fab fa-android', label: 'Android APK', group: 'Social' },
  { cls: 'fab fa-apple', label: 'Apple / iOS', group: 'Social' },
  // Contact & Cloud
  { cls: 'fas fa-envelope', label: 'Email', group: 'Contact' },
  { cls: 'fas fa-phone', label: 'Phone', group: 'Contact' },
  { cls: 'fas fa-globe', label: 'Website', group: 'Contact' },
  { cls: 'fas fa-cloud', label: 'Cloud / Mega', group: 'Contact' },
  { cls: 'fas fa-fire', label: 'MediaFire', group: 'Contact' },
  { cls: 'fas fa-download', label: 'Download', group: 'Contact' },
  { cls: 'fas fa-link', label: 'External Link', group: 'Contact' },
  { cls: 'fas fa-map-marker-alt', label: 'Location', group: 'Contact' },
  { cls: 'fas fa-comments', label: 'Chat / Community', group: 'Contact' },
  // Career & Education
  { cls: 'fas fa-briefcase', label: 'Work / Mostaql', group: 'Career' },
  { cls: 'fas fa-building', label: 'Company', group: 'Career' },
  { cls: 'fas fa-shopping-cart', label: 'Store / Khamsat', group: 'Career' },
  { cls: 'fas fa-search', label: 'Job Portal', group: 'Career' },
  { cls: 'fas fa-graduation-cap', label: 'Education / Coursera', group: 'Career' },
  { cls: 'fas fa-university', label: 'University', group: 'Career' },
  { cls: 'fas fa-chalkboard-teacher', label: 'Teaching', group: 'Career' },
  { cls: 'fas fa-laptop-code', label: 'Udemy / Coding', group: 'Career' },
  { cls: 'fas fa-award', label: 'Award / Honor', group: 'Career' },
  { cls: 'fas fa-medal', label: '1st Place Medal', group: 'Career' },
  { cls: 'fas fa-trophy', label: 'Trophy', group: 'Career' },
  { cls: 'fas fa-certificate', label: 'Certificate', group: 'Career' },
  { cls: 'fas fa-hands-helping', label: 'Support / Volunteer', group: 'Career' },
  // Engineering & Tech
  { cls: 'fas fa-broadcast-tower', label: 'Telecom / RF', group: 'Engineering' },
  { cls: 'fas fa-satellite-dish', label: 'Microwave / Sat', group: 'Engineering' },
  { cls: 'fas fa-signal', label: '5G / Cellular', group: 'Engineering' },
  { cls: 'fas fa-network-wired', label: 'Networks / CCNA', group: 'Engineering' },
  { cls: 'fas fa-microchip', label: 'Electronics / IoT', group: 'Engineering' },
  { cls: 'fas fa-bolt', label: 'Electrical Power', group: 'Engineering' },
  { cls: 'fas fa-brain', label: 'AI / ML', group: 'Engineering' },
  { cls: 'fas fa-robot', label: 'Robotics / AI', group: 'Engineering' },
  { cls: 'fas fa-code', label: 'Software / Code', group: 'Engineering' },
  { cls: 'fas fa-mobile-alt', label: 'Mobile App', group: 'Engineering' },
  { cls: 'fas fa-server', label: 'Server / API', group: 'Engineering' },
  { cls: 'fas fa-database', label: 'Database', group: 'Engineering' },
  { cls: 'fas fa-shield-alt', label: 'Cyber Security', group: 'Engineering' },
  { cls: 'fas fa-project-diagram', label: 'Architecture', group: 'Engineering' },
  { cls: 'fas fa-tools', label: 'Engineering Tools', group: 'Engineering' },
  { cls: 'fas fa-rocket', label: 'Space / Launch', group: 'Engineering' },
  { cls: 'fas fa-book-open', label: 'Course / Docs', group: 'Engineering' },
  { cls: 'fas fa-file-alt', label: 'CV / Document', group: 'Engineering' }
];

export function openIconPicker(currentIcon, onSelect) {
  const existing = document.getElementById('icon-picker-modal');
  if (existing) existing.remove();

  const ar = isAr();
  const modal = document.createElement('div');
  modal.id = 'icon-picker-modal';
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal-panel liquid-glass">
      <div class="modal-header">
        <div>
          <span class="chip chip-gold">${ar ? 'اختيار أيقونة' : 'Icon Picker'}</span>
          <h3 class="modal-title" style="margin-top:0.45rem;">${ar ? 'اختر الأيقونة المناسبة' : 'Choose an Icon'}</h3>
        </div>
        <button type="button" class="btn-icon" id="icon-picker-close" aria-label="Close">
          <i class="fas fa-times"></i>
        </button>
      </div>
      <div class="search-box" style="margin-bottom:0.85rem;">
        <i class="fas fa-search"></i>
        <input type="text" id="icon-picker-search" class="lg-input" placeholder="${ar ? 'ابحث باسم الأيقونة (linkedin, globe, brain...)' : 'Search icons (linkedin, globe, brain...)'}">
      </div>
      <div style="display:flex; gap:0.5rem; margin-bottom:0.85rem; align-items:center;">
        <input type="text" id="icon-picker-custom" class="lg-input" value="${escapeHtml(currentIcon || '')}" placeholder="fab fa-github / fas fa-star">
        <button type="button" class="btn btn-gold btn-sm" id="icon-picker-apply">${ar ? 'تطبيق' : 'Apply'}</button>
      </div>
      <div class="icon-picker-grid" id="icon-picker-grid"></div>
    </div>
  `;

  document.body.appendChild(modal);

  const grid = modal.querySelector('#icon-picker-grid');
  const searchEl = modal.querySelector('#icon-picker-search');
  const customEl = modal.querySelector('#icon-picker-custom');

  function renderIcons(query = '') {
    const q = query.trim().toLowerCase();
    const list = ICON_REGISTRY.filter(
      (item) => !q || item.label.toLowerCase().includes(q) || item.cls.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
    grid.innerHTML = list
      .map(
        (item) => `
      <button type="button" class="icon-pick-btn ${item.cls === currentIcon ? 'selected' : ''}" data-icon="${escapeHtml(item.cls)}">
        <i class="${escapeHtml(item.cls)}"></i>
        <span>${escapeHtml(item.label)}</span>
      </button>
    `
      )
      .join('');

    grid.querySelectorAll('.icon-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.icon;
        modal.remove();
        onSelect(chosen);
      });
    });
  }

  renderIcons();
  searchEl.addEventListener('input', () => renderIcons(searchEl.value));
  modal.querySelector('#icon-picker-apply').addEventListener('click', () => {
    const val = customEl.value.trim();
    if (val) {
      modal.remove();
      onSelect(val);
    }
  });
  modal.querySelector('#icon-picker-close').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}
