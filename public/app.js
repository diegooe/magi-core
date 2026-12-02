/* Efectos compartidos: confeti, contadores animados, tarjetas con inclinación 3D y luz que sigue al mouse */
(function () {
  window.confetti = function () {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const W = c.width = innerWidth, H = c.height = innerHeight;
    const col = ['#7c5cff', '#22d3ee', '#ff4fd8', '#3ddc97', '#ffd166', '#ffffff'];
    const ps = Array.from({ length: 150 }, () => ({
      x: W / 2 + (Math.random() - .5) * 120, y: H * .55,
      vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 5,
      s: Math.random() * 7 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4,
      c: col[Math.floor(Math.random() * col.length)]
    }));
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / 2600;
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => {
        p.vy += .38; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - k); ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
      });
      if (k < 1) requestAnimationFrame(frame); else c.remove();
    })(t0);
  };

  window.countUp = function (el, to, o) {
    o = o || {};
    const dec = o.decimals || 0, pre = o.prefix || '', suf = o.suffix || '';
    const fmt = v => pre + v.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = o.duration || 1200;
    (function f(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(to * e);
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  };

  const sel = '.prod, .kpi, .chart-card, .seg-card';
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const c = e.target.closest && e.target.closest(sel);
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--mx', (x * 100) + '%');
    c.style.setProperty('--my', (y * 100) + '%');
    if (c.classList.contains('prod')) {
      c.style.setProperty('--rx', ((.5 - y) * 9) + 'deg');
      c.style.setProperty('--ry', ((x - .5) * 11) + 'deg');
    }
  });
  document.addEventListener('pointerout', e => {
    const c = e.target.closest && e.target.closest('.prod');
    if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
  });
})();
