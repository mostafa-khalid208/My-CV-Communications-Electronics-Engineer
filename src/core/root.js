import { CONFIG } from '../config.js';

export function detectBasePath() {
  if (typeof window === 'undefined') return '/';
  if (window.__MKS_BASE__) return window.__MKS_BASE__;

  // 1. Depth meta tag embedded by static shells works on ANY domain & ANY subpath
  const depthMeta = document.querySelector('meta[name="mks-depth"]');
  const pathname = window.location.pathname || '/';
  if (depthMeta) {
    const depth = parseInt(depthMeta.getAttribute('content') || '0', 10);
    if (!Number.isNaN(depth)) {
      const parts = pathname.split('/').filter(Boolean);
      // If last segment looks like a file (e.g. index.html or article-1.html), drop it first
      if (parts.length && /\.[a-z0-9]+$/i.test(parts[parts.length - 1])) {
        parts.pop();
      }
      if (depth === 0) {
        return parts.length ? '/' + parts.join('/') + '/' : '/';
      }
      if (parts.length >= depth) {
        const rootParts = parts.slice(0, parts.length - depth);
        return rootParts.length ? '/' + rootParts.join('/') + '/' : '/';
      }
    }
  }

  // 2. Known subpaths (e.g. from 404.html)
  for (const prefix of CONFIG.knownSubpaths) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) {
      return prefix + '/';
    }
  }

  // 3. Generic GitHub Pages project repo heuristic (*.github.io/<repo>/...)
  if (window.location.hostname.endsWith('.github.io')) {
    const first = pathname.split('/').filter(Boolean)[0];
    const reservedTopRoutes = new Set([
      'about', 'specializations', 'experience', 'education', 'projects',
      'skills', 'training', 'courses', 'certificates', 'contact',
      'articles', 'teachings', 'studio', 'teaching-details'
    ]);
    if (first && !reservedTopRoutes.has(first) && !/\.[a-z0-9]+$/i.test(first)) {
      return '/' + first + '/';
    }
  }

  return '/';
}

export const BASE_PATH = detectBasePath();

export function resolveAsset(relativePath) {
  const clean = String(relativePath || '').replace(/^\/+/, '');
  return BASE_PATH + clean;
}

export function routeHref(routePath) {
  const clean = String(routePath || '/').replace(/^\/+/, '');
  if (!clean) return BASE_PATH;
  return BASE_PATH + clean;
}

export function stripBasePath(pathname) {
  const baseNoTrail = BASE_PATH.endsWith('/') ? BASE_PATH.slice(0, -1) : BASE_PATH;
  let path = pathname || '/';
  if (baseNoTrail && path.startsWith(baseNoTrail)) {
    path = path.slice(baseNoTrail.length) || '/';
  }
  if (!path.startsWith('/')) path = '/' + path;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path;
}

export function absoluteUrl(routePath) {
  if (typeof window === 'undefined') {
    const clean = String(routePath || '/').replace(/^\/+/, '');
    return `${CONFIG.siteUrl}/${clean}`;
  }
  const href = routeHref(routePath);
  return `${window.location.origin}${href}`;
}
