import { CONFIG } from '../config.js';
import { buildStaticArticleHtml, buildStaticTeachingHtml } from './ogGenerator.js';

const GH_SETTINGS_KEY = 'mks_studio_sync_settings';
const GH_SESSION_SECRETS_KEY = 'mks_studio_session_secrets';

export function getSyncSettings() {
  try {
    const raw = localStorage.getItem(GH_SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const secRaw = sessionStorage.getItem(GH_SESSION_SECRETS_KEY);
    const secrets = secRaw ? JSON.parse(secRaw) : {};
    const remember = Boolean(parsed.rememberTokens);
    return {
      repoOwner: parsed.repoOwner || CONFIG.repoOwner,
      repoName: parsed.repoName || CONFIG.repoName,
      branch: parsed.branch || CONFIG.repoBranch,
      rememberTokens: remember,
      githubToken: secrets.githubToken || (remember ? parsed.githubToken || '' : ''),
      imgbbApiKey: secrets.imgbbApiKey || (remember ? parsed.imgbbApiKey || '' : '')
    };
  } catch {
    return {
      repoOwner: CONFIG.repoOwner,
      repoName: CONFIG.repoName,
      branch: CONFIG.repoBranch,
      rememberTokens: false,
      githubToken: '',
      imgbbApiKey: ''
    };
  }
}

export function saveSyncSettings(settings) {
  const remember = Boolean(settings.rememberTokens);
  const secrets = {
    githubToken: settings.githubToken || '',
    imgbbApiKey: settings.imgbbApiKey || ''
  };
  sessionStorage.setItem(GH_SESSION_SECRETS_KEY, JSON.stringify(secrets));

  const publicSettings = {
    repoOwner: settings.repoOwner || CONFIG.repoOwner,
    repoName: settings.repoName || CONFIG.repoName,
    branch: settings.branch || CONFIG.repoBranch,
    rememberTokens: remember
  };
  if (remember) {
    publicSettings.githubToken = secrets.githubToken;
    publicSettings.imgbbApiKey = secrets.imgbbApiKey;
  }
  localStorage.setItem(GH_SETTINGS_KEY, JSON.stringify(publicSettings));
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function ghRequest(path, token, options = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GitHub API (${res.status}): ${errText || res.statusText}`);
  }
  return res.json();
}

/**
 * Atomic multi-file commit via GitHub Git Data API (1 commit for JSON + OG HTML!).
 * fileChanges: [{ path: 'articles/408/index.html', content: '...' | { base64: '...' } }]
 */
export async function commitFilesToGitHub(fileChanges, commitMessage) {
  const cfg = getSyncSettings();
  if (!cfg.githubToken) throw new Error('GitHub Fine-Grained Token is not set in Studio Settings.');
  const base = `/repos/${cfg.repoOwner}/${cfg.repoName}`;

  const refData = await ghRequest(`${base}/git/ref/heads/${cfg.branch}`, cfg.githubToken);
  const latestCommitSha = refData.object.sha;

  const commitData = await ghRequest(`${base}/git/commits/${latestCommitSha}`, cfg.githubToken);
  const baseTreeSha = commitData.tree.sha;

  const treeEntries = await Promise.all(
    fileChanges.map(async (fc) => {
      const contentB64 = typeof fc.content === 'string' ? toBase64Utf8(fc.content) : fc.content.base64;
      const blob = await ghRequest(`${base}/git/blobs`, cfg.githubToken, {
        method: 'POST',
        body: JSON.stringify({ content: contentB64, encoding: 'base64' })
      });
      return {
        path: fc.path,
        mode: '100644',
        type: 'blob',
        sha: blob.sha
      };
    })
  );

  const newTree = await ghRequest(`${base}/git/trees`, cfg.githubToken, {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
  });

  const newCommit = await ghRequest(`${base}/git/commits`, cfg.githubToken, {
    method: 'POST',
    body: JSON.stringify({
      message: commitMessage,
      tree: newTree.sha,
      parents: [latestCommitSha]
    })
  });

  await ghRequest(`${base}/git/refs/heads/${cfg.branch}`, cfg.githubToken, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha })
  });

  return newCommit.sha;
}

export async function syncArticleStaticOgToGitHub(article, allSummary) {
  const cfg = getSyncSettings();
  const siteUrl = `https://${cfg.repoOwner}.github.io/${cfg.repoName}`;
  const updatedSummary = [
    {
      id: article.id,
      category: article.category || 'other',
      image: article.image || '#',
      link: article.link || '#',
      date: article.date || '',
      tags: article.tags || [],
      title: article.title || { ar: '', en: '' },
      summary: article.summary || { ar: '', en: '' }
    },
    ...allSummary.filter((a) => String(a.id) !== String(article.id))
  ];

  return commitFilesToGitHub(
    [
      { path: `data/articles/${article.id}.json`, content: JSON.stringify(article, null, 2) },
      { path: 'data/articles-summary.json', content: JSON.stringify(updatedSummary, null, 2) },
      { path: `articles/${article.id}/index.html`, content: buildStaticArticleHtml(article, siteUrl) }
    ],
    `chore(content): sync article #${article.id} & OG preview page`
  );
}

export async function syncTeachingStaticOgToGitHub(item, allTeachings) {
  const cfg = getSyncSettings();
  const siteUrl = `https://${cfg.repoOwner}.github.io/${cfg.repoName}`;
  const updated = [item, ...allTeachings.filter((t) => String(t.id) !== String(item.id))];

  return commitFilesToGitHub(
    [
      { path: 'data/teachings.json', content: JSON.stringify(updated, null, 2) },
      { path: `teachings/${item.id}/index.html`, content: buildStaticTeachingHtml(item, siteUrl) }
    ],
    `chore(teachings): sync teaching/coupon #${item.id} & OG preview`
  );
}

export async function syncPortfolioToGitHub(portfolio) {
  return commitFilesToGitHub(
    [{ path: 'data/portfolio.json', content: JSON.stringify(portfolio, null, 2) }],
    'chore(portfolio): update portfolio data from Owner Studio'
  );
}

/**
 * Resizes an image file in-browser via Canvas and uploads either to ImgBB (if key set)
 * OR directly to GitHub repo `assets/uploads/...` (if GitHub token set).
 */
export async function compressAndUploadImage(file, targetName = '') {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const maxDim = 1400;
  let w = img.width;
  let h = img.height;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.86);
  const base64Only = jpegDataUrl.split(',')[1];
  const cfg = getSyncSettings();

  if (cfg.imgbbApiKey) {
    const form = new FormData();
    form.append('image', base64Only);
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(cfg.imgbbApiKey)}`, {
      method: 'POST',
      body: form
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error?.message || 'ImgBB upload failed');
    return json.data.url;
  }

  if (cfg.githubToken) {
    const safeName = (targetName || `img-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const relPath = `assets/uploads/${safeName}.jpg`;
    await commitFilesToGitHub([{ path: relPath, content: { base64: base64Only } }], `chore(media): upload ${safeName}.jpg`);
    return `https://${cfg.repoOwner}.github.io/${cfg.repoName}/${relPath}`;
  }

  throw new Error('To upload local images directly, add a free ImgBB API Key or GitHub Token in Studio Settings (or paste an image URL).');
}

function renderSizedPngFromImg(imgEl, size, padBg = null) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (padBg) {
    ctx.fillStyle = padBg;
    ctx.fillRect(0, 0, size, size);
    const inner = Math.round(size * 0.78);
    const pad = Math.round((size - inner) / 2);
    ctx.drawImage(imgEl, pad, pad, inner, inner);
  } else {
    ctx.drawImage(imgEl, 0, 0, size, size);
  }
  const dataUrl = canvas.toDataURL('image/png');
  return { dataUrl, base64: dataUrl.split(',')[1] };
}

export function loadImageElementFromFileOrUrl(fileOrUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load icon image (if using a remote URL, upload the file locally or pick a CORS-enabled image).'));

    if (typeof fileOrUrl === 'string') {
      img.src = fileOrUrl;
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(fileOrUrl);
    }
  });
}

export function buildCompactIconDataUrl(imgEl, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imgEl, 0, 0, size, size);
  return canvas.toDataURL('image/webp', 0.88);
}

export function buildDownloadableIcon512(imgEl) {
  return renderSizedPngFromImg(imgEl, 512, null).dataUrl;
}

export async function syncSiteIconsAndBrandToGitHub(fileOrUrl, portfolio) {
  const cfg = getSyncSettings();
  if (!cfg.githubToken) throw new Error('GitHub Fine-Grained Token is not set in Studio Settings.');

  const changes = [];
  if (fileOrUrl) {
    const imgEl = await loadImageElementFromFileOrUrl(fileOrUrl);
    changes.push(
      { path: 'assets/images/icon.png', content: { base64: renderSizedPngFromImg(imgEl, 512, null).base64 } },
      { path: 'assets/icons/icon-512.png', content: { base64: renderSizedPngFromImg(imgEl, 512, null).base64 } },
      { path: 'assets/icons/icon-192.png', content: { base64: renderSizedPngFromImg(imgEl, 192, null).base64 } },
      { path: 'assets/icons/icon-maskable-512.png', content: { base64: renderSizedPngFromImg(imgEl, 512, '#05070d').base64 } },
      { path: 'assets/icons/icon-maskable-192.png', content: { base64: renderSizedPngFromImg(imgEl, 192, '#05070d').base64 } },
      { path: 'assets/icons/apple-touch-icon.png', content: { base64: renderSizedPngFromImg(imgEl, 180, '#05070d').base64 } },
      { path: 'assets/icons/favicon-64.png', content: { base64: renderSizedPngFromImg(imgEl, 64, null).base64 } }
    );
  }

  try {
    const mRes = await fetch(`${window.__MKS_BASE__ || '/'}manifest.webmanifest`);
    if (mRes.ok) {
      const mf = await mRes.json();
      const meta = portfolio?.meta || {};
      const shortName = `${meta.brandPrefix || 'MKS'}${meta.brandSuffix !== undefined ? meta.brandSuffix : '.Tech'}`;
      mf.name = meta.siteTitle || mf.name;
      mf.short_name = shortName;
      changes.push({ path: 'manifest.webmanifest', content: JSON.stringify(mf, null, 2) });
    }
  } catch {}

  changes.push({ path: 'data/portfolio.json', content: JSON.stringify(portfolio, null, 2) });
  return commitFilesToGitHub(changes, 'chore(brand): update site name, favicon & PWA icon set');
}
