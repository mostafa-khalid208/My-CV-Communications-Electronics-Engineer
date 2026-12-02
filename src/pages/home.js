import { getPortfolio, getArticlesSummary, getTeachings } from '../core/store.js';
import { t, isAr, escapeHtml } from '../core/i18n.js';
import { routeHref } from '../core/root.js';
import { updateRouteHead } from '../core/router.js';
import { canEmbedInVault, openVault } from '../core/vault.js';

let typingTimer = null;

function stopTyping() {
  if (typingTimer) {
    clearTimeout(typingTimer);
    typingTimer = null;
  }
}

function startTyping(el, strings) {
  stopTyping();
  if (!el || !strings || !strings.length) return;

  let strIdx = 0;
  let charIdx = 0;
  let deleting = false;

  function tick() {
    if (!document.body.contains(el)) return;
    const current = strings[strIdx] || '';
    if (!deleting) {
      charIdx++;
      el.textContent = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        deleting = true;
        typingTimer = setTimeout(tick, 1800);
        return;
      }
      typingTimer = setTimeout(tick, 52);
    } else {
      charIdx--;
      el.textContent = current.slice(0, charIdx);
      if (charIdx <= 0) {
        deleting = false;
        strIdx = (strIdx + 1) % strings.length;
        typingTimer = setTimeout(tick, 320);
        return;
      }
      typingTimer = setTimeout(tick, 28);
    }
  }
  tick();
}

export async function renderHomePage(container) {
  const [portfolio, articles, teachings] = await Promise.all([
    getPortfolio(),
    getArticlesSummary().catch(() => []),
    getTeachings().catch(() => [])
  ]);

  const ar = isAr();
  const id = portfolio.identity;
  const name = ar ? id.nameAr : id.nameEn;
  const title = ar ? id.titleAr : id.titleEn;
  const headline = ar ? id.headlineAr : id.headlineEn;
  const intro = ar ? id.introAr : id.introEn;
  const statusText = ar ? id.availability?.statusAr : id.availability?.statusEn;
  const typingList = ar ? id.typingAr : id.typingEn;

  updateRouteHead({
    title: `${name}`,
    description: intro,
    image: id.avatarUrl,
    isHome: true
  });

  const hubCards = [
    {
      path: 'articles',
      icon: 'fas fa-newspaper',
      title: t('nav_articles'),
      desc: ar ? `${articles.length} مقالاً هندسياً وتقنياً مع مشاركة غنية` : `${articles.length} technical articles with rich embeds`,
      badge: `${articles.length}+`
    },
    {
      path: 'teachings',
      icon: 'fas fa-chalkboard-teacher',
      title: t('nav_teachings'),
      desc: ar ? `${teachings.length} دورة وندوة وكوبون خصم ومجاني` : `${teachings.length} courses, seminars & exclusive coupons`,
      badge: `${teachings.length}+`
    },
    {
      path: 'projects',
      icon: 'fas fa-project-diagram',
      title: t('nav_projects'),
      desc: ar ? 'تطبيقات Flutter، تطبيقات ويب PWA، ومشاريع IoT' : 'Flutter mobile apps, PWAs, platforms & IoT',
      badge: String(portfolio.projects?.length || 6)
    },
    {
      path: 'experience',
      icon: 'fas fa-briefcase',
      title: t('nav_experience'),
      desc: ar ? 'الخبرات العملية: AFRO Group (Huawei e&EG سابقاً)، محاضر Udemy، ومعيد SVA' : 'Work History: Former AFRO Group (Huawei e&EG) CM Engineer, Udemy Instructor & SVA TA',
      badge: String(portfolio.experiences?.length || 3)
    },
    {
      path: 'about',
      icon: 'fas fa-user',
      title: t('nav_about'),
      desc: ar ? 'السيرة المهنية والرؤية الهندسية والتقنية' : 'Engineering profile, philosophy & core strengths',
      badge: ''
    },
    {
      path: 'specializations',
      icon: 'fas fa-star',
      title: t('nav_specializations'),
      desc: ar ? 'الاتصالات، الإلكترونيات، البرمجيات، الشبكات، الذكاء الاصطناعي' : 'Telecom, Electronics, Software, Networks & AI',
      badge: String(portfolio.specializations?.length || 5)
    },
    {
      path: 'education',
      icon: 'fas fa-graduation-cap',
      title: t('nav_education'),
      desc: ar ? 'بكالوريوس هندسة الاتصالات بتقدير امتياز 3.58/4.0' : 'B.Sc. Communications & Electronics (GPA 3.58)',
      badge: '3.58'
    },
    {
      path: 'skills',
      icon: 'fas fa-code',
      title: t('nav_skills'),
      desc: ar ? 'أدوات الاتصالات RF، البرمجة، Flutter، و CCNA' : 'RF Tools, Python/Dart, Flutter, IoT & CCNA',
      badge: String(portfolio.skills?.length || 4)
    },
    {
      path: 'training',
      icon: 'fas fa-certificate',
      title: t('nav_training'),
      desc: ar ? 'التدريبات العملية في Huawei ETA و WE و Trust' : 'Verified trainings at Huawei ETA, WE & Trust',
      badge: String(portfolio.trainings?.length || 8)
    },
    {
      path: 'courses',
      icon: 'fas fa-book-open',
      title: t('nav_courses'),
      desc: ar ? 'تفاصيل الدورات الهندسية والمناهج المنجزة' : 'Detailed course curriculums & training breakdowns',
      badge: String(portfolio.coursesDetails?.length || 8)
    },
    {
      path: 'certificates',
      icon: 'fas fa-award',
      title: t('nav_certificates'),
      desc: ar ? 'شهادات التفوق والمركز الأول والاعتمادات الرسمية' : 'Academic honors & verified certifications',
      badge: String(portfolio.certificates?.length || 9)
    },
    {
      path: 'contact',
      icon: 'fas fa-envelope',
      title: t('nav_contact'),
      desc: ar ? 'جميع روابط التواصل والتطبيقات وإرسال رسالة مباشرة' : 'Socials, freelance links, APK downloads & message',
      badge: String(portfolio.contacts?.length || 26)
    }
  ];

  const cvFallback = 'https://i.postimg.cc/FsB68rHx/916666828-3129381680726904-7446979560321909281-n.jpg';
  const coverUrl = id.coverUrl || portfolio.identity?.coverUrl || cvFallback;

  const statsItems = [
    {
      count: articles.length || 406,
      suffix: '+',
      label: ar ? 'مقال هندسي وتقني' : 'Technical Articles',
      href: 'articles'
    },
    {
      count: teachings.length || 40,
      suffix: '+',
      label: ar ? 'دورة وندوة وكوبون' : 'Courses & Coupons',
      href: 'teachings'
    },
    {
      count: portfolio.projects?.length || 6,
      suffix: '+',
      label: ar ? 'مشروع هندسي وتطبيقي' : 'Engineering Projects',
      href: 'projects'
    },
    {
      count: portfolio.certificates?.length || 9,
      suffix: '+',
      label: ar ? 'شهادة وتكريم رسمي' : 'Honors & Certificates',
      href: 'certificates'
    }
  ];

  container.innerHTML = `
    <div class="container page-enter">
      <section class="liquid-glass hero-cover-banner reveal-item">
        <div class="hero-cover-media">
          <img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(name)} Cover" draggable="false">
          <div class="hero-cover-scrim"></div>
        </div>
        <div class="hero-profile-strip">
          <div class="avatar-halo hero-avatar-overlap avatar-float">
            <img src="${escapeHtml(id.avatarUrl)}" alt="${escapeHtml(name)}" draggable="false">
            <span class="avatar-live-dot" title="Available"></span>
          </div>
          <div style="flex:1; min-width:min(100%, 260px);">
            <div class="hero-badges" style="margin-bottom:0.65rem;">
              ${
                id.availability?.available
                  ? `<span class="chip chip-emerald"><span class="status-dot"></span> ${escapeHtml(statusText)}</span>`
                  : ''
              }
              <span class="chip chip-gold"><i class="fas fa-award"></i> ${escapeHtml(id.codeCard?.gpa || 'GPA 3.58/4.0')}</span>
              <span class="chip chip-cyan"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(ar ? id.locationAr : id.locationEn)}</span>
            </div>
            <p style="color:var(--accent-gold); font-weight:700; margin-bottom:0.25rem;">${escapeHtml(t('hero_greeting'))}</p>
            <h1 class="hero-name text-gradient-gold">${escapeHtml(name)}</h1>
            <div class="hero-typing-line" style="margin-bottom:0;">
              <span>${escapeHtml(t('hero_i_am'))} </span>
              <span id="mks-typed-target"></span><span class="typing-cursor"></span>
            </div>
          </div>
        </div>
      </section>

      <section class="hero-grid reveal-item">
        <div class="liquid-glass hero-main-card">
          <p class="hero-headline">${escapeHtml(headline)}</p>
          <p class="hero-intro">${escapeHtml(intro)}</p>

          <div class="hero-cta-row">
            ${
              id.cvUrl
                ? `<a href="${escapeHtml(id.cvUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold" id="hero-cv-btn">
                    <i class="fas fa-download"></i> ${escapeHtml(t('cta_download_cv'))}
                  </a>`
                : ''
            }
            <a href="${routeHref('articles')}" class="btn btn-cyan" data-link>
              <i class="fas fa-newspaper"></i> ${escapeHtml(t('cta_explore_articles'))} (${articles.length})
            </a>
            <a href="${routeHref('teachings')}" class="btn btn-glass" data-link>
              <i class="fas fa-tags"></i> ${escapeHtml(t('cta_explore_teachings'))}
            </a>
            <a href="${routeHref('contact')}" class="btn btn-glass" data-link>
              <i class="fas fa-envelope"></i> ${escapeHtml(t('cta_contact_me'))}
            </a>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
            ${(id.codeCard?.stack || [])
              .map((tech) => `<span class="chip chip-cyan">${escapeHtml(tech)}</span>`)
              .join('')}
          </div>

          <div class="hero-stats-row">
            ${statsItems
              .map(
                (st) => `
              <a href="${routeHref(st.href)}" class="stat-pill-card" data-link style="text-decoration:none; display:block;">
                <div class="stat-num text-gradient-gold" data-count-to="${st.count}" data-suffix="${escapeHtml(st.suffix)}">${st.count}${escapeHtml(st.suffix)}</div>
                <div class="stat-lbl">${escapeHtml(st.label)}</div>
              </a>`
              )
              .join('')}
          </div>
        </div>

        <div class="hero-visual-col">
          <div class="liquid-glass code-card" style="height:100%; display:flex; flex-direction:column; justify-content:space-between;">
            <div>
              <div class="code-card-bar">
                <div class="win-dots"><span></span><span></span><span></span></div>
                <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--text-muted);">${escapeHtml(id.codeCard?.filename || 'EngineerProfile.ts')}</span>
              </div>
              <pre><code>// Communications &amp; Electronics Engineer
interface EngineerProfile {
  name: "${escapeHtml(id.nameEn)}";
  role: "${escapeHtml(id.titleEn)}";
  gpa: "${escapeHtml(id.codeCard?.gpa || '3.58 / 4.0')}";
  location: "${escapeHtml(id.locationEn)}";
  military: "${escapeHtml(id.militaryEn || 'Exempted')}";
  articles: ${articles.length};
  teachingsAndCoupons: ${teachings.length};
}</code></pre>
            </div>
            <div style="margin-top:1.1rem; padding-top:0.9rem; border-top:1px solid var(--lg-border); display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center; justify-content:space-between;">
              <span style="font-size:0.82rem; color:var(--text-secondary);">
                <i class="fas fa-shield-alt" style="color:var(--accent-cyan-soft);"></i> ${escapeHtml(ar ? title : id.titleEn)}
              </span>
              <a href="${routeHref('about')}" class="btn btn-glass btn-sm" data-link>${escapeHtml(t('nav_about'))}</a>
            </div>
          </div>
        </div>
      </section>

      <section style="margin-top:1.5rem;">
        <div class="page-hero-header reveal-item" style="margin-bottom:1.75rem;">
          <span class="chip chip-gold"><i class="fas fa-compass"></i> MKS.Tech Ecosystem</span>
          <h2 class="page-title" style="font-size:clamp(1.45rem, 3vw, 2.1rem);">${escapeHtml(t('hub_title'))}</h2>
          <p class="page-subtitle">${escapeHtml(t('hub_subtitle'))}</p>
        </div>

        <div class="hub-grid">
          ${hubCards
            .map(
              (c) => `
            <a href="${routeHref(c.path)}" class="liquid-glass liquid-glass-interactive hub-card reveal-item" data-link>
              <div class="hub-card-top">
                <div class="hub-icon"><i class="${escapeHtml(c.icon)}"></i></div>
                ${c.badge ? `<span class="chip chip-cyan">${escapeHtml(c.badge)}</span>` : ''}
              </div>
              <h3>${escapeHtml(c.title)}</h3>
              <p>${escapeHtml(c.desc)}</p>
            </a>`
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  startTyping(container.querySelector('#mks-typed-target'), typingList);

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion) {
    container.querySelectorAll('[data-count-to]').forEach((el) => {
      const target = parseInt(el.dataset.countTo || '0', 10);
      const suffix = el.dataset.suffix || '';
      if (!target || target <= 1) return;
      const start = performance.now();
      const duration = 850;
      const step = (now) => {
        if (!document.body.contains(el)) return;
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = `${Math.round(target * eased)}${suffix}`;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  const cvBtn = container.querySelector('#hero-cv-btn');
  if (cvBtn && canEmbedInVault(id.cvUrl)) {
    cvBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openVault(id.cvUrl, t('cta_download_cv'));
    });
  }
}
