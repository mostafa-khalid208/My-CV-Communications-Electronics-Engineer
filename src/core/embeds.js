import { sanitizeRichHtml, isSafeUrl } from './security.js';
import { escapeHtml } from './i18n.js';

let mathJaxPromise = null;

function ensureMathJax() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.MathJax && window.MathJax.typesetPromise) return Promise.resolve();
  if (!mathJaxPromise) {
    window.MathJax = {
      tex: {
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        displayMath: [['$$', '$$'], ['\\[', '\\]']],
        processEscapes: true,
        processEnvironments: true
      },
      options: {
        skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      }
    };
    mathJaxPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-mml-chtml.js';
      script.async = true;
      script.onload = resolve;
      script.onerror = resolve;
      document.head.appendChild(script);
    });
  }
  return mathJaxPromise;
}

export async function typesetMathIfPresent(container) {
  if (!container) return;
  const text = container.textContent || '';
  if (!text.includes('$') && !text.includes('\\(') && !text.includes('\\[')) return;
  await ensureMathJax();
  if (window.MathJax && window.MathJax.typesetPromise) {
    try {
      await window.MathJax.typesetPromise([container]);
    } catch (err) {
      console.warn('MathJax typeset skipped:', err);
    }
  }
}

export function detectEmbedPlatform(rawInput) {
  const s = (rawInput || '').trim().toLowerCase();
  if (!s) return 'Empty';
  if (/youtube\.com|youtu\.be/.test(s)) return 'YouTube';
  if (/facebook\.com|fb\.watch/.test(s)) return 'Facebook';
  if (/linkedin\.com|urn:li:/.test(s)) return 'LinkedIn';
  if (/tiktok\.com/.test(s)) return 'TikTok';
  if (/instagram\.com/.test(s)) return 'Instagram';
  if (/twitter\.com|x\.com/.test(s)) return 'X / Twitter';
  if (/vimeo\.com/.test(s)) return 'Vimeo';
  if (/drive\.google\.com|docs\.google\.com|\.pdf(\?|$)/.test(s)) return 'Drive / PDF';
  if (/udemy\.com/.test(s)) return 'Udemy';
  if (/^<iframe\b/.test(s)) return 'Iframe';
  return 'Web Link';
}

/**
 * Converts a pasted social/video URL or raw iframe snippet into safe embed HTML.
 * Used BOTH by the Owner Studio Embed Builder and live article/teaching rendering!
 */
export function buildEmbedHtml(rawInput) {
  const input = (rawInput || '').trim();
  if (!input) return '';

  // If user pasted an actual <iframe> snippet, sanitize & wrap cleanly
  if (/^<iframe\b/i.test(input)) {
    const clean = sanitizeRichHtml(input);
    if (!clean.includes('<iframe')) return '';
    return `<div class="embed-frame-card">${clean}</div>`;
  }

  // Extract first URL
  const urlMatch = input.match(/https?:\/\/[^\s"'<>]+/i);
  const url = urlMatch ? urlMatch[0] : (input.startsWith('urn:li:') ? input : '');
  if (!url) return '';

  // 1. YouTube & Shorts & Live
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  if (ytMatch) {
    return `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://www.youtube-nocookie.com/embed/${ytMatch[1]}" title="YouTube Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe></div></div>`;
  }

  // 2. Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?([0-9]+)/i);
  if (vimeoMatch) {
    return `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}" title="Vimeo Video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></div>`;
  }

  // 3. LinkedIn (urn:li:activity / urn:li:share / urn:li:ugcPost / activity-{id} / ugcPost-{id})
  const liUrnMatch = url.match(/urn:li:(?:share|activity|ugcPost):[0-9]+/i);
  const liActivityMatch = url.match(/linkedin\.com\/.*?(?:activity|ugcPost)-([0-9]{10,})/i);
  if (liUrnMatch || liActivityMatch) {
    const urn = liUrnMatch ? liUrnMatch[0] : `urn:li:activity:${liActivityMatch[1]}`;
    return `<div class="embed-frame-card"><iframe src="https://www.linkedin.com/embed/feed/update/${encodeURIComponent(urn)}" height="520" title="LinkedIn Embedded Post" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if (/linkedin\.com\//i.test(url)) {
    return `<div class="embed-frame-card" style="padding:1rem; text-align:center;"><p style="margin-bottom:0.6rem;"><strong><i class="fab fa-linkedin" style="color:#0a66c2;"></i> LinkedIn Post / Profile</strong></p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm"><i class="fab fa-linkedin"></i> Open on LinkedIn</a></div>`;
  }

  // 4. TikTok Videos
  const tkMatch = url.match(/tiktok\.com\/@[^/]+\/video\/([0-9]+)/i) || url.match(/tiktok\.com\/embed\/v2\/([0-9]+)/i);
  if (tkMatch) {
    return `<div class="embed-frame-card"><iframe src="https://www.tiktok.com/embed/v2/${tkMatch[1]}" height="580" title="TikTok Video" allow="encrypted-media;" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if (/tiktok\.com\//i.test(url)) {
    return `<div class="embed-frame-card" style="padding:1rem; text-align:center;"><p style="margin-bottom:0.6rem;"><strong><i class="fab fa-tiktok"></i> TikTok Video</strong></p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">Open on TikTok</a></div>`;
  }

  // 5. Instagram Posts / Reels
  const igMatch = url.match(/instagram\.com\/(p|reel|tv)\/([a-zA-Z0-9_-]+)/i);
  if (igMatch) {
    return `<div class="embed-frame-card"><iframe src="https://www.instagram.com/${igMatch[1].toLowerCase()}/${igMatch[2]}/embed" height="540" title="Instagram Post" scrolling="no" allowfullscreen loading="lazy"></iframe></div>`;
  }

  // 6. Facebook Videos / Reels / Watch
  if (/(?:m\.|web\.|www\.)?facebook\.com\/.*\/videos\/[0-9]+/i.test(url) || /(?:m\.|web\.|www\.)?facebook\.com\/watch/i.test(url) || /fb\.watch\//i.test(url) || /(?:m\.|web\.|www\.)?facebook\.com\/reel\//i.test(url)) {
    const cleanFb = url.replace(/\/\/(?:m|web)\.facebook\.com/i, '//www.facebook.com');
    return `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(cleanFb)}&show_text=true" scrolling="no" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy"></iframe></div></div>`;
  }

  // 7. Facebook Posts / Permalinks / Stories / Photos
  if (/(?:m\.|web\.|www\.)?facebook\.com\/[^/]+\/posts\//i.test(url) || /facebook\.com\/permalink\.php/i.test(url) || /facebook\.com\/story\.php/i.test(url) || /facebook\.com\/photo/i.test(url)) {
    const cleanFb = url.replace(/\/\/(?:m|web)\.facebook\.com/i, '//www.facebook.com');
    return `<div class="embed-frame-card"><iframe src="https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(cleanFb)}&show_text=true&width=500" height="460" scrolling="no" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy"></iframe></div>`;
  }
  if (/facebook\.com\/share\//i.test(url)) {
    return `<div class="embed-frame-card" style="padding:1rem; text-align:center;"><p style="margin-bottom:0.6rem;"><strong><i class="fab fa-facebook" style="color:#1877f2;"></i> Facebook Post</strong></p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm"><i class="fab fa-facebook"></i> Open on Facebook</a></div>`;
  }

  // 8. Twitter / X
  const xMatch = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/([0-9]+)/i);
  if (xMatch) {
    return `<div class="embed-frame-card" style="padding:1rem; text-align:center;"><p style="margin-bottom:0.6rem;"><strong><i class="fab fa-x-twitter"></i> Post by @${escapeHtml(xMatch[1])}</strong></p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">View Post on X</a></div>`;
  }

  // 9. Google Drive / Docs Preview
  const gdMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (gdMatch) {
    return `<div class="embed-frame-card"><iframe src="https://drive.google.com/file/d/${gdMatch[1]}/preview" height="480" title="Google Drive Preview" allow="autoplay" allowfullscreen loading="lazy"></iframe></div>`;
  }

  // 10. Udemy Course Card
  if (/udemy\.com\/course\//i.test(url)) {
    return `<div class="embed-frame-card" style="padding:1.2rem; text-align:center;"><i class="fas fa-graduation-cap" style="font-size:2rem; color:var(--accent-gold); margin-bottom:0.5rem;"></i><p style="margin-bottom:0.6rem;"><strong>Udemy Course</strong></p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">View Course on Udemy</a></div>`;
  }

  // 11. Generic safe link card
  if (isSafeUrl(url, false)) {
    return `<div class="embed-frame-card" style="padding:0.9rem 1.1rem; display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap;"><span><i class="fas fa-link" style="color:var(--accent-cyan-soft);"></i> ${escapeHtml(url)}</span><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">Open Link</a></div>`;
  }

  return '';
}

/**
 * Enhances raw article/teaching HTML content:
 * 1) Converts bare video/social URLs outside existing <a> or <iframe> attributes into responsive embeds
 * 2) Wraps any existing standalone <iframe> tags into responsive .embed-frame-card containers
 * 3) Sanitizes final HTML strictly for security
 */
export function renderRichContent(rawHtml) {
  if (!rawHtml) return '';
  let content = String(rawHtml);

  // Protect existing <a>...</a> and <iframe>...</iframe> blocks before bare-URL matching
  const protectedBlocks = [];
  content = content.replace(/<(a|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const ph = `___MKS_PROT_${protectedBlocks.length}___`;
    protectedBlocks.push(match);
    return ph;
  });

  // Convert bare YouTube URLs
  content = content.replace(
    /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[^\s<"']*)/gi,
    (_, vid) => `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://www.youtube-nocookie.com/embed/${vid}" title="YouTube Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></div>`
  );

  // Convert bare Facebook video/watch URLs
  content = content.replace(
    /https?:\/\/(?:www\.)?(?:facebook\.com\/[^/\s<"']+\/videos\/[0-9]+|fb\.watch\/[a-zA-Z0-9_-]+)/gi,
    (m) => `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(m)}&show_text=false" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy"></iframe></div></div>`
  );

  // Convert bare Vimeo URLs
  content = content.replace(
    /https?:\/\/(?:www\.)?vimeo\.com\/([0-9]+)/gi,
    (_, id) => `<div class="embed-frame-card"><div class="embed-video-16-9"><iframe src="https://player.vimeo.com/video/${id}" allowfullscreen loading="lazy"></iframe></div></div>`
  );

  // Convert bare Udemy course URLs
  content = content.replace(
    /https?:\/\/(?:www\.)?udemy\.com\/course\/([^\s"'<>]+)/gi,
    (m) => `<div class="embed-frame-card" style="padding:1.2rem; text-align:center;"><i class="fas fa-graduation-cap" style="font-size:2rem; color:var(--accent-gold); margin-bottom:0.5rem;"></i><p style="margin-bottom:0.6rem;"><strong>Udemy Course</strong></p><a href="${escapeHtml(m)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">View Course on Udemy</a></div>`
  );

  // Restore protected blocks, wrapping standalone iframes neatly
  protectedBlocks.forEach((orig, idx) => {
    let block = orig;
    if (/^<iframe\b/i.test(block)) {
      const isVideo = /youtube|youtu\.be|vimeo|facebook\.com\/plugins\/video/i.test(block);
      block = isVideo
        ? `<div class="embed-frame-card"><div class="embed-video-16-9">${block}</div></div>`
        : `<div class="embed-frame-card">${block}</div>`;
    }
    content = content.replace(`___MKS_PROT_${idx}___`, block);
  });

  return sanitizeRichHtml(content);
}
