/**
 * Public Content Privacy & Anti-Inspect Deterrence
 * Blocks casual right-click Inspect, source shortcuts, dragging, and text copy for public visitors,
 * while permitting full editing inside Owner Studio (/studio), form inputs, and explicit Share/Copy buttons.
 */

export function initContentPrivacy() {
  const isOwnerEditTarget = (target) => {
    if (document.body.classList.contains('mks-studio-mode')) return true;
    return Boolean(target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]'));
  };

  document.addEventListener('contextmenu', (e) => {
    if (isOwnerEditTarget(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener('dragstart', (e) => {
    if (isOwnerEditTarget(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener('copy', (e) => {
    if (isOwnerEditTarget(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener('cut', (e) => {
    if (isOwnerEditTarget(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    // Preserve Ctrl+Shift+L discreet shortcut to enter Owner Studio
    if (e.ctrlKey && e.shiftKey && key === 'l') return;

    // Allow full keyboard editing & shortcuts inside Owner Studio and form fields
    if (isOwnerEditTarget(e.target)) return;

    // Block DevTools / View-Source / Save / Select-All / Copy shortcuts
    const blockedDevTools =
      key === 'f12' ||
      (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
      (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key)) ||
      (ctrlOrMeta && ['u', 's', 'c', 'x', 'a'].includes(key));

    if (blockedDevTools) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
}
