// Subtle 3D pointer tilt for device mockups on fine-pointer desktops.
// Caches element bounds on pointerenter and batches style writes via rAF.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  for (const el of document.querySelectorAll('.phone, .tablet, .duo')) {
    const area = el.closest('.feature, .app-hero') || el;
    const maxY = el.classList.contains('duo') ? 7 : 10;
    const maxX = el.classList.contains('duo') ? 5 : 7;
    let rect = null;
    let raf = 0;
    let lastX = 0;
    let lastY = 0;

    const apply = () => {
      raf = 0;
      if (!rect || !rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (lastX - cx) / (rect.width * 0.65)));
      const ny = Math.max(-1, Math.min(1, (lastY - cy) / (rect.height * 0.65)));
      el.classList.add('is-tilting');
      el.style.setProperty('--ry', (nx * maxY).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-ny * maxX).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (((lastX - rect.left) / rect.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (((lastY - rect.top) / rect.height) * 100).toFixed(1) + '%');
    };

    area.addEventListener('pointerenter', () => { rect = el.getBoundingClientRect(); });
    area.addEventListener('pointermove', (e) => {
      if (!rect) rect = el.getBoundingClientRect();
      lastX = e.clientX;
      lastY = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    area.addEventListener('pointerleave', () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      rect = null;
      el.classList.remove('is-tilting');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--rx', '0deg');
    });
  }
})();
