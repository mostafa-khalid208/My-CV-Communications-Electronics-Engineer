import { routeHref, stripBasePath, resolveAsset } from './root.js';
import { CONFIG } from '../config.js';
import { t, getLang } from './i18n.js';

let dynamicBrand = {
  brandPrefix: 'MKS',
  brandSuffix: '.Tech',
  siteTitle: CONFIG.siteName,
  siteTitleAr: 'م. مصطفى خالد سلام | MKS.Tech',
  siteIconUrl: ''
};

export function setDynamicBrandMeta(meta = {}) {
  if (!meta) return;
  dynamicBrand = {
    brandPrefix: meta.brandPrefix || 'MKS',
    brandSuffix: meta.brandSuffix !== undefined ? meta.brandSuffix : '.Tech',
    siteTitle: meta.siteTitle || CONFIG.siteName,
    siteTitleAr: meta.siteTitleAr || meta.siteTitle || CONFIG.siteName,
    siteIconUrl: meta.siteIconUrl || ''
  };
  applyDynamicFavicon(dynamicBrand.siteIconUrl);
}

function applyDynamicFavicon(iconUrl) {
  const iconHref = iconUrl ? iconUrl : resolveAsset('assets/icons/favicon-64.png');
  const appleHref = iconUrl ? iconUrl : resolveAsset('assets/icons/apple-touch-icon.png');
  let fav = document.querySelector('link[rel="icon"]');
  if (!fav) {
    fav = document.createElement('link');
    fav.rel = 'icon';
    fav.type = 'image/png';
    document.head.appendChild(fav);
  }
  fav.href = iconHref;

  let touch = document.querySelector('link[rel="apple-touch-icon"]');
  if (!touch) {
    touch = document.createElement('link');
    touch.rel = 'apple-touch-icon';
    document.head.appendChild(touch);
  }
  touch.href = appleHref;
}

const routeListeners = new Set();
let currentRoute = { name: 'home', path: '/', params: {} };

/**
 * Resolves legacy URLs (?id=, article-X.html, teaching-X.html, ?p=/..., index.html)
 * into clean extensionless routes (/articles/407, /teachings/40, etc.).
 */
export function normalizeIncomingUrl() {
  const url = new URL(window.location.href);
  const search = url.searchParams;

  // 1. Handle 404.html SPA redirect format: ?p=/articles/408&q=...
  if (search.has('p')) {
    const p = search.get('p') || '/';
    const q = search.get('q') ? '?' + search.get('q').replace(/~and~/g, '&') : '';
    const cleanP = p.startsWith('/') ? p : '/' + p;
    const target = routeHref(cleanP.slice(1)) + q + url.hash;
    window.history.replaceState(null, '', target);
    return;
  }

  let path = stripBasePath(url.pathname);

  // 2. Legacy index.html
  if (path === '/index.html') {
    const section = search.get('section');
    const targetRoute = section ? section.replace('-section', '').replace('work-experiences', 'experience') : '';
    window.history.replaceState(null, '', routeHref(targetRoute === 'home' ? '' : targetRoute));
    return;
  }

  // 3. Legacy article.html?id=... or articles/?id=... or articles/article-123.html
  if ((path === '/article.html' || path === '/articles') && search.has('id')) {
    const id = search.get('id');
    window.history.replaceState(null, '', routeHref(`articles/${encodeURIComponent(id)}`));
    return;
  }
  const legacyArtMatch = path.match(/^\/articles\/article-([^/]+)\.html$/i);
  if (legacyArtMatch) {
    window.history.replaceState(null, '', routeHref(`articles/${encodeURIComponent(legacyArtMatch[1])}`));
    return;
  }

  // 4. Legacy teachings.html or teaching-details/?id=... or teaching-details/teaching-40.html
  if (path === '/teachings.html') {
    window.history.replaceState(null, '', routeHref('teachings'));
    return;
  }
  if ((path === '/teaching-details.html' || path === '/teaching-details') && search.has('id')) {
    const id = search.get('id');
    window.history.replaceState(null, '', routeHref(`teachings/${encodeURIComponent(id)}`));
    return;
  }
  const legacyTeachMatch = path.match(/^\/teaching-details\/teaching-([^/]+)\.html$/i);
  if (legacyTeachMatch) {
    window.history.replaceState(null, '', routeHref(`teachings/${encodeURIComponent(legacyTeachMatch[1])}`));
    return;
  }

  // 5. Strip trailing .html from any direct hit
  if (path.endsWith('.html')) {
    const clean = path.replace(/\.html$/i, '').replace(/\/index$/i, '') || '/';
    window.history.replaceState(null, '', routeHref(clean === '/' ? '' : clean.slice(1)));
  }
}

export function matchRoute(pathname = window.location.pathname) {
  const path = stripBasePath(pathname);

  if (path === '/' || path === '') return { name: 'home', path: '/', params: {} };
  if (path === '/about') return { name: 'about', path, params: {} };
  if (path === '/specializations') return { name: 'specializations', path, params: {} };
  if (path === '/experience') return { name: 'experience', path, params: {} };
  if (path === '/education') return { name: 'education', path, params: {} };
  if (path === '/projects') return { name: 'projects', path, params: {} };
  if (path === '/skills') return { name: 'skills', path, params: {} };
  if (path === '/training') return { name: 'training', path, params: {} };
  if (path === '/courses') return { name: 'courses', path, params: {} };
  if (path === '/certificates') return { name: 'certificates', path, params: {} };
  if (path === '/contact') return { name: 'contact', path, params: {} };
  if (path === '/studio' || path === '/admin') return { name: 'studio', path: '/studio', params: {} };

  if (path === '/articles') return { name: 'articles', path, params: {} };
  const artMatch = path.match(/^\/articles\/([^/]+)$/);
  if (artMatch) return { name: 'article-detail', path, params: { id: decodeURIComponent(artMatch[1]) } };

  if (path === '/teachings') return { name: 'teachings', path, params: {} };
  const teachMatch = path.match(/^\/teachings\/([^/]+)$/);
  if (teachMatch) return { name: 'teaching-detail', path, params: { id: decodeURIComponent(teachMatch[1]) } };

  return { name: 'not-found', path, params: {} };
}

export function getCurrentRoute() {
  return currentRoute;
}

export function navigate(routePath, { replace = false } = {}) {
  const clean = String(routePath || '/');
  const dest = clean === '/' ? routeHref('') : routeHref(clean.replace(/^\/+/, ''));
  if (replace) {
    window.history.replaceState(null, '', dest);
  } else if (window.location.pathname !== dest) {
    window.history.pushState(null, '', dest);
  }
  currentRoute = matchRoute(window.location.pathname);
  window.scrollTo({ top: 0, behavior: 'instant' });
  routeListeners.forEach((fn) => fn(currentRoute));
}

export function onRouteChange(fn) {
  routeListeners.add(fn);
  return () => routeListeners.delete(fn);
}

export function initRouter(renderCallback) {
  normalizeIncomingUrl();
  currentRoute = matchRoute(window.location.pathname);

  onRouteChange(renderCallback);

  // Intercept internal <a> clicks with [data-link] or same-origin internal paths
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    if (link.hasAttribute('download') || link.getAttribute('target') === '_blank') return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    let parsed;
    try {
      parsed = new URL(href, window.location.href);
    } catch {
      return;
    }

    if (parsed.origin !== window.location.origin) return;
    const matched = matchRoute(parsed.pathname);
    if (matched.name !== 'not-found') {
      e.preventDefault();
      navigate(matched.path);
    }
  });

  window.addEventListener('popstate', () => {
    currentRoute = matchRoute(window.location.pathname);
    routeListeners.forEach((fn) => fn(currentRoute));
  });

  renderCallback(currentRoute);
}

export function updateRouteHead({ title, description, image, isHome = false }) {
  const brandShort = `${dynamicBrand.brandPrefix || 'MKS'}${dynamicBrand.suffix !== undefined ? dynamicBrand.suffix : dynamicBrand.brandSuffix || '.Tech'}`;
  const lang = getLang();
  let computedTitle;
  if (isHome) {
    computedTitle = (lang === 'ar' ? dynamicBrand.siteTitleAr : dynamicBrand.siteTitle) || `${title} | ${brandShort}`;
  } else {
    computedTitle = title ? `${title} | ${brandShort}` : dynamicBrand.siteTitle || CONFIG.siteName;
  }
  document.title = computedTitle;
  const setMeta = (attr, name, value) => {
    if (!value) return;
    let el = document.querySelector(`meta[${attr}="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', value);
  };
  if (description) {
    setMeta('name', 'description', description);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:description', description);
  }
  if (computedTitle) {
    setMeta('property', 'og:title', computedTitle);
    setMeta('name', 'twitter:title', computedTitle);
  }
  if (image) {
    setMeta('property', 'og:image', image);
    setMeta('name', 'twitter:image', image);
  }
  setMeta('property', 'og:url', window.location.href);
  document.documentElement.lang = lang;
  applyDynamicFavicon(dynamicBrand.siteIconUrl);
}

export function getPageLabelForRoute(routeName) {
  const found = CONFIG.routeMeta.find((r) => r.id === routeName);
  return found ? t(found.labelKey) : t('nav_home');
}
