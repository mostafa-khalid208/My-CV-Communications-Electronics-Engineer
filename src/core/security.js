/**
 * Lightweight strict HTML sanitizer for rich articles, descriptions & embeds.
 * Prevents XSS (<script>, inline event handlers, javascript: URIs) while preserving
 * trusted engineering content, formatting tags, MathJax tokens, and trusted social iframes.
 */

const TRUSTED_IFRAME_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'player.vimeo.com',
  'www.facebook.com',
  'web.facebook.com',
  'm.facebook.com',
  'www.linkedin.com',
  'linkedin.com',
  'platform.twitter.com',
  'www.instagram.com',
  'instagram.com',
  'www.tiktok.com',
  'tiktok.com',
  'www.threads.net',
  'threads.net',
  'drive.google.com',
  'docs.google.com',
  'open.spotify.com',
  'w.soundcloud.com',
  'www.slideshare.net',
  'slideshare.net',
  'codepen.io'
]);

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'P', 'BR', 'HR', 'DIV', 'SPAN', 'SECTION',
  'STRONG', 'B', 'EM', 'I', 'U', 'S', 'MARK', 'SMALL', 'SUB', 'SUP',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE',
  'A', 'IMG', 'IFRAME',
  'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD'
]);

const ALLOWED_ATTRS = new Set([
  'href', 'src', 'alt', 'title', 'class', 'dir', 'width', 'height',
  'frameborder', 'allow', 'allowfullscreen', 'scrolling', 'loading',
  'referrerpolicy', 'target', 'rel', 'style', 'colspan', 'rowspan'
]);

export function isSafeUrl(url, allowMailTel = true) {
  if (!url) return false;
  const trimmed = String(url).trim();
  if (trimmed === '#' || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://example.com');
    const proto = parsed.protocol.toLowerCase();
    if (proto === 'https:' || proto === 'http:') return true;
    if (allowMailTel && (proto === 'mailto:' || proto === 'tel:')) return true;
    return false;
  } catch {
    return false;
  }
}

export function isTrustedIframeSrc(src) {
  if (!src) return false;
  try {
    const parsed = new URL(src, 'https://example.com');
    return parsed.protocol === 'https:' && TRUSTED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeRichHtml(dirtyHtml) {
  if (!dirtyHtml) return '';
  if (typeof DOMParser === 'undefined') return String(dirtyHtml);

  const parser = new DOMParser();
  const doc = parser.parseFromString(String(dirtyHtml), 'text/html');

  function cleanNode(node) {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const tag = child.tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'OBJECT' || tag === 'EMBED' || tag === 'FORM') {
        child.remove();
        continue;
      }

      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap unknown elements but keep safe text/children
        cleanNode(child);
        const frag = doc.createDocumentFragment();
        while (child.firstChild) frag.appendChild(child.firstChild);
        child.replaceWith(frag);
        continue;
      }

      if (tag === 'IFRAME') {
        const src = child.getAttribute('src') || '';
        if (!isTrustedIframeSrc(src)) {
          child.remove();
          continue;
        }
      }

      // Clean attributes
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || !ALLOWED_ATTRS.has(name)) {
          child.removeAttribute(attr.name);
          continue;
        }
        if (name === 'href' && !isSafeUrl(attr.value, true)) {
          child.removeAttribute(attr.name);
        } else if (name === 'src' && !isSafeUrl(attr.value, false)) {
          child.removeAttribute(attr.name);
        } else if (name === 'style') {
          // Strip dangerous CSS expressions/urls
          const cleanStyle = attr.value.replace(/expression\s*\(|javascript:|url\s*\(/gi, '');
          child.setAttribute('style', cleanStyle);
        }
      }

      if (tag === 'A' && child.getAttribute('target') === '_blank') {
        child.setAttribute('rel', 'noopener noreferrer');
      }
      if (tag === 'IMG' && !child.getAttribute('loading')) {
        child.setAttribute('loading', 'lazy');
      }

      cleanNode(child);
    }
  }

  cleanNode(doc.body);
  return doc.body.innerHTML;
}
