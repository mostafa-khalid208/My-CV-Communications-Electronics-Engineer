let currentTheme = 'dark';
try {
  const saved = localStorage.getItem('mks_theme') || localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') currentTheme = saved;
} catch {}

const listeners = new Set();

export function getTheme() {
  return currentTheme;
}

export function applyTheme() {
  document.documentElement.setAttribute('data-theme', currentTheme);
  document.body.classList.toggle('dark', currentTheme === 'dark');

  const meta = document.querySelector('meta[name="theme-color"]:not([media])') || document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', currentTheme === 'dark' ? '#05070d' : '#f4f7fb');
  }
}

export function setTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') return;
  currentTheme = theme;
  try {
    localStorage.setItem('mks_theme', theme);
    localStorage.setItem('theme', theme);
  } catch {}
  applyTheme();
  listeners.forEach((fn) => fn(theme));
}

export function toggleTheme() {
  setTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
