import { resolveAsset } from './root.js';
import {
  fetchLivePortfolio,
  fetchLiveArticles,
  fetchLiveArticle,
  fetchLiveTeachings,
  fetchLiveOrders
} from '../services/firebaseService.js';

const cache = {
  portfolio: null,
  articlesSummary: null,
  teachings: null,
  orders: null,
  articlesById: new Map()
};

async function fetchJson(relPath, bypassCache = false) {
  const sep = bypassCache ? `?t=${Date.now()}` : '';
  const url = resolveAsset(relPath) + sep;
  const res = await fetch(url, { cache: bypassCache ? 'no-store' : 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${relPath}`);
  return res.json();
}

export function invalidateCache(scope = 'all') {
  if (scope === 'all' || scope === 'portfolio') cache.portfolio = null;
  if (scope === 'all' || scope === 'orders') cache.orders = null;
  if (scope === 'all' || scope === 'articles') {
    cache.articlesSummary = null;
    cache.articlesById.clear();
  }
  if (scope === 'all' || scope === 'teachings') cache.teachings = null;
}

export async function getLiveOrders(force = false) {
  if (!force && cache.orders !== null) return cache.orders;
  const orders = await fetchLiveOrders();
  cache.orders = orders || {};
  return cache.orders;
}

function applyCustomOrder(items, orderIds, fallbackCompare) {
  if (!Array.isArray(orderIds) || !orderIds.length) {
    return fallbackCompare ? [...items].sort(fallbackCompare) : items;
  }
  const rankMap = new Map(orderIds.map((id, idx) => [String(id), idx]));
  return [...items].sort((a, b) => {
    const ra = rankMap.get(String(a.id));
    const rb = rankMap.get(String(b.id));
    if (ra !== undefined && rb !== undefined) return ra - rb;
    // Newly published items not yet in saved order sit cleanly at the top
    if (ra === undefined && rb !== undefined) return -1;
    if (rb === undefined && ra !== undefined) return 1;
    return fallbackCompare ? fallbackCompare(a, b) : 0;
  });
}

export async function getPortfolio(force = false) {
  if (!force && cache.portfolio) return cache.portfolio;
  const [baseData, liveData] = await Promise.all([
    fetchJson('data/portfolio.json', force),
    fetchLivePortfolio()
  ]);

  const merged = liveData ? { ...baseData, ...liveData } : baseData;
  cache.portfolio = merged;
  return merged;
}

export async function getArticlesSummary(force = false) {
  if (!force && cache.articlesSummary) return cache.articlesSummary;
  const [baseList, liveResult, liveOrders] = await Promise.all([
    fetchJson('data/articles-summary.json', force),
    fetchLiveArticles(),
    getLiveOrders(force)
  ]);

  const deletedSet = new Set(liveResult.deletedIds || []);
  const byId = new Map();

  for (const item of baseList) {
    const k = String(item.id);
    if (!deletedSet.has(k)) byId.set(k, item);
  }

  for (const liveArt of liveResult.items || []) {
    const k = String(liveArt.id);
    if (!deletedSet.has(k)) {
      byId.set(k, {
        id: liveArt.id,
        category: liveArt.category || 'other',
        image: liveArt.image || '#',
        link: liveArt.link || '#',
        date: liveArt.date || '',
        tags: liveArt.tags || [],
        title: liveArt.title || { ar: '', en: '' },
        summary: liveArt.summary || { ar: '', en: '' }
      });
      cache.articlesById.set(k, liveArt);
    }
  }

  const naturalCompare = (a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (da !== db) return db.localeCompare(da);
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  };

  const merged = applyCustomOrder(Array.from(byId.values()), liveOrders?.articlesOrder, naturalCompare);
  cache.articlesSummary = merged;
  return merged;
}

export async function getArticleById(id, force = false) {
  const key = String(id);
  if (!force && cache.articlesById.has(key)) return cache.articlesById.get(key);

  const live = await fetchLiveArticle(key);
  if (live && live._deleted) return null;
  if (live) {
    cache.articlesById.set(key, live);
    return live;
  }

  try {
    const staticArt = await fetchJson(`data/articles/${encodeURIComponent(key)}.json`, force);
    cache.articlesById.set(key, staticArt);
    return staticArt;
  } catch {
    return null;
  }
}

export async function getTeachings(force = false) {
  if (!force && cache.teachings) return cache.teachings;
  const [baseList, liveResult, liveOrders] = await Promise.all([
    fetchJson('data/teachings.json', force),
    fetchLiveTeachings(),
    getLiveOrders(force)
  ]);

  const deletedSet = new Set(liveResult.deletedIds || []);
  const orderKeys = [];
  const byId = new Map();

  for (const liveItem of liveResult.items || []) {
    const k = String(liveItem.id);
    if (!deletedSet.has(k)) {
      byId.set(k, liveItem);
      orderKeys.push(k);
    }
  }

  for (const item of baseList) {
    const k = String(item.id);
    if (!deletedSet.has(k) && !byId.has(k)) {
      byId.set(k, item);
      orderKeys.push(k);
    }
  }

  const naturalList = orderKeys.map((k) => byId.get(k));
  const merged = applyCustomOrder(naturalList, liveOrders?.teachingsOrder, null);
  cache.teachings = merged;
  return merged;
}
