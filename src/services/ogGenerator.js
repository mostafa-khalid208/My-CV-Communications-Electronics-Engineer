import { CONFIG } from '../config.js';
import { escapeHtml } from '../core/i18n.js';

function stripHtmlTags(str) {
  return String(str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function buildBootScriptHtml(depth) {
  return `<script>
    (function () {
      var parts = (window.location.pathname || '/').split('/').filter(Boolean);
      if (parts.length && /\\.[a-z0-9]+$/i.test(parts[parts.length - 1])) parts.pop();
      var rootParts = parts.length >= ${depth} ? parts.slice(0, parts.length - ${depth}) : [];
      var base = rootParts.length ? '/' + rootParts.join('/') + '/' : '/';
      window.__MKS_BASE__ = base;
      var l1 = document.createElement('link'); l1.rel = 'stylesheet'; l1.href = base + 'src/styles/main.css'; document.head.appendChild(l1);
      var l2 = document.createElement('link'); l2.rel = 'manifest'; l2.href = base + 'manifest.webmanifest'; document.head.appendChild(l2);
      var l3 = document.createElement('link'); l3.rel = 'icon'; l3.type = 'image/png'; l3.href = base + 'assets/icons/favicon-64.png'; document.head.appendChild(l3);
      var l4 = document.createElement('link'); l4.rel = 'apple-touch-icon'; l4.href = base + 'assets/icons/apple-touch-icon.png'; document.head.appendChild(l4);
    })();
  </script>`;
}

export function buildStaticArticleHtml(article, siteBaseUrl = CONFIG.siteUrl) {
  const id = article.id;
  const titleAr = article.title?.ar || '';
  const titleEn = article.title?.en || '';
  const sumAr = stripHtmlTags(article.summary?.ar || '');
  const sumEn = stripHtmlTags(article.summary?.en || '');
  const mainTitle = titleAr || titleEn || `Article ${id}`;
  const mainSummary = sumAr || sumEn || '';
  const img = article.image && article.image !== '#' && /^https?:\/\//i.test(article.image)
    ? article.image
    : CONFIG.fallbackArticleImage;
  const canonical = `${siteBaseUrl}/articles/${id}`;
  const tagsStr = (article.tags || []).join(', ');
  const lang = titleAr ? 'ar' : 'en';
  const dir = titleAr ? 'rtl' : 'ltr';

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="mks-depth" content="2" />
  <title>${escapeHtml(mainTitle)} | MKS.Tech</title>
  <meta name="description" content="${escapeHtml(mainSummary)}" />
  <meta name="keywords" content="${escapeHtml(tagsStr)}" />
  <meta name="author" content="Eng. Mostafa Khalid Sallam" />
  <meta name="theme-color" content="#05070d" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />

  <meta property="og:type" content="article" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(mainTitle)}" />
  <meta property="og:description" content="${escapeHtml(mainSummary)}" />
  <meta property="og:image" content="${escapeHtml(img)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(img)}" />
  <meta property="og:site_name" content="${escapeHtml(CONFIG.siteName)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(mainTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(mainSummary)}" />
  <meta name="twitter:image" content="${escapeHtml(img)}" />

  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: mainTitle,
    image: [img],
    datePublished: article.date || '',
    author: { '@type': 'Person', name: 'Eng. Mostafa Khalid Sallam' },
    description: mainSummary
  })}</script>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Cinzel:wght@600;700;800&family=Cinzel+Decorative:wght@700;900&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
  ${buildBootScriptHtml(2)}
</head>
<body>
  <div id="mks-navbar"></div>
  <main id="mks-app" class="app-main"></main>
  <div id="mks-footer"></div>
  <script>
    (function(){var s=document.createElement('script');s.type='module';s.src=(window.__MKS_BASE__||'/')+'src/app.js';document.body.appendChild(s);})();
  </script>
</body>
</html>`;
}

export function buildStaticTeachingHtml(item, siteBaseUrl = CONFIG.siteUrl) {
  const id = item.id;
  const titleAr = item.title?.ar || '';
  const titleEn = item.title?.en || '';
  const sumAr = stripHtmlTags(item.summary?.ar || '');
  const sumEn = stripHtmlTags(item.summary?.en || '');
  let mainTitle = titleAr || titleEn || `Course ${id}`;
  let mainSummary = sumAr || sumEn || '';
  if (item.type === 'coupon' && item.couponCode) {
    mainTitle = `🎟️ كود خصم: ${item.couponCode} - ${mainTitle}`;
    mainSummary = `كود الكوبون: ${item.couponCode} | ${mainSummary}`;
  }
  const img = item.image && item.image !== '#' && /^https?:\/\//i.test(item.image)
    ? item.image
    : CONFIG.fallbackTeachingImage;
  const canonical = `${siteBaseUrl}/teachings/${id}`;
  const lang = titleAr ? 'ar' : 'en';
  const dir = titleAr ? 'rtl' : 'ltr';

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="mks-depth" content="2" />
  <title>${escapeHtml(mainTitle)} | MKS.Tech</title>
  <meta name="description" content="${escapeHtml(mainSummary)}" />
  <meta name="author" content="Eng. Mostafa Khalid Sallam" />
  <meta name="theme-color" content="#05070d" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />

  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(mainTitle)}" />
  <meta property="og:description" content="${escapeHtml(mainSummary)}" />
  <meta property="og:image" content="${escapeHtml(img)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(img)}" />
  <meta property="og:site_name" content="${escapeHtml(CONFIG.siteName)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(mainTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(mainSummary)}" />
  <meta name="twitter:image" content="${escapeHtml(img)}" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Cinzel:wght@600;700;800&family=Cinzel+Decorative:wght@700;900&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
  ${buildBootScriptHtml(2)}
</head>
<body>
  <div id="mks-navbar"></div>
  <main id="mks-app" class="app-main"></main>
  <div id="mks-footer"></div>
  <script>
    (function(){var s=document.createElement('script');s.type='module';s.src=(window.__MKS_BASE__||'/')+'src/app.js';document.body.appendChild(s);})();
  </script>
</body>
</html>`;
}
