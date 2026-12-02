import { getTheme } from './theme.js';

export function initAmbientBackground() {
  if (!document.querySelector('.ambient-stage')) {
    const stage = document.createElement('div');
    stage.className = 'ambient-stage';
    stage.innerHTML = `
      <div class="ambient-orb ambient-orb-gold"></div>
      <div class="ambient-orb ambient-orb-cyan"></div>
      <div class="ambient-orb ambient-orb-indigo"></div>
    `;
    document.body.prepend(stage);
  }

  if (!document.getElementById('mks-reading-progress')) {
    const bar = document.createElement('div');
    bar.id = 'mks-reading-progress';
    bar.className = 'reading-progress-bar';
    document.body.prepend(bar);
    window.addEventListener(
      'scroll',
      () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(Math.max((window.scrollY / max) * 100, 0), 100) : 0;
        bar.style.width = `${pct.toFixed(2)}%`;
      },
      { passive: true }
    );
  }

  let canvas = document.getElementById('ambient-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'ambient-canvas';
    document.body.prepend(canvas);
  }

  // Pointer-tracking Liquid Glass specular highlight + subtle 3D micro-tilt
  let rafScheduled = false;
  let lastCard = null;
  let lastX = 0;
  let lastY = 0;

  document.addEventListener(
    'pointermove',
    (e) => {
      const card = e.target.closest('.liquid-glass');
      if (lastCard && lastCard !== card) {
        lastCard.style.removeProperty('--rx');
        lastCard.style.removeProperty('--ry');
      }
      if (!card) {
        lastCard = null;
        return;
      }
      lastCard = card;
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafScheduled) {
        rafScheduled = true;
        requestAnimationFrame(() => {
          rafScheduled = false;
          if (!lastCard) return;
          const rect = lastCard.getBoundingClientRect();
          const lx = lastX - rect.left;
          const ly = lastY - rect.top;
          lastCard.style.setProperty('--mx', `${lx}px`);
          lastCard.style.setProperty('--my', `${ly}px`);
          if (lastCard.classList.contains('liquid-glass-interactive') && rect.width > 0 && rect.height > 0) {
            const nx = (lx / rect.width - 0.5) * 2;
            const ny = (ly / rect.height - 0.5) * 2;
            lastCard.style.setProperty('--rx', `${(-ny * 2.2).toFixed(2)}deg`);
            lastCard.style.setProperty('--ry', `${(nx * 2.4).toFixed(2)}deg`);
          }
        });
      }
    },
    { passive: true }
  );

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let visible = !document.hidden;
  let mouse = { x: -9999, y: -9999 };

  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
  });

  window.addEventListener(
    'pointermove',
    (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    },
    { passive: true }
  );

  function setupParticles() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = width < 480 ? 22 : width < 960 ? 38 : 56;
    particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: 1.2 + Math.random() * 1.9,
      gold: idx % 2 === 0
    }));
  }

  setupParticles();

  let resizeTimer;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(setupParticles, 150);
    },
    { passive: true }
  );

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;

    ctx.clearRect(0, 0, width, height);
    const dark = getTheme() === 'dark';
    const linkDist = width < 640 ? 90 : 125;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      // Subtle pointer attraction/constellation
      const mdx = mouse.x - p.x;
      const mdy = mouse.y - p.y;
      const md2 = mdx * mdx + mdy * mdy;
      if (md2 < 180 * 180) {
        const md = Math.sqrt(md2) || 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.strokeStyle = dark
          ? `rgba(0, 240, 255, ${(1 - md / 180) * 0.16})`
          : `rgba(2, 132, 199, ${(1 - md / 180) * 0.12})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Inter-particle constellation lines
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          const alpha = (1 - Math.sqrt(d2) / linkDist) * (dark ? 0.13 : 0.09);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = p.gold
            ? `rgba(212, 175, 55, ${alpha})`
            : `rgba(56, 189, 248, ${alpha})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? dark
          ? 'rgba(212, 175, 55, 0.52)'
          : 'rgba(184, 134, 11, 0.28)'
        : dark
          ? 'rgba(56, 189, 248, 0.45)'
          : 'rgba(2, 132, 199, 0.24)';
      ctx.fill();
    }
  }

  requestAnimationFrame(frame);
}

/**
 * Attaches staggered scroll-triggered reveal animations to cards & sections
 */
export function observeReveals(root = document) {
  const targets = root.querySelectorAll('.reveal-item, .liquid-glass, .hub-card, .timeline-row, .stat-pill-card');
  if (!targets.length) return;

  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const vh = window.innerHeight || 800;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '60px 0px 60px 0px' }
  );

  targets.forEach((el, idx) => {
    if (!el.classList.contains('reveal-item')) {
      el.classList.add('reveal-item');
      el.style.setProperty('--reveal-delay', `${Math.min(idx % 6, 5) * 35}ms`);
    }
    const rect = el.getBoundingClientRect();
    if (rect.top <= vh + 40 && rect.bottom >= -40) {
      el.classList.add('is-visible');
    } else {
      io.observe(el);
    }
  });
}
