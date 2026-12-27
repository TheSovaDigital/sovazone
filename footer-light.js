// Floating gold particles in the space between the last section and the footer.
(() => {
  const canvas = document.querySelector('.svf-footer__light');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, time = 0, last = 0, frame = 0;
  let visible = !('IntersectionObserver' in window);

  const { sin, cos, PI } = Math;
  function fade(x) {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    // Leave a clear margin even at the widest point of each ripple.
    const span = Math.min(1270, width * .88);
    const left = (width - span) / 2;
    const scale = Math.min(1, span / 920);
    const cycles = 6.7 + 4.5 * scale;
    const t = time;
    const gold = ctx.createLinearGradient(left, 0, left + span, 0);
    gold.addColorStop(0, '#d99a56');
    gold.addColorStop(.30, '#ffe3a2');
    gold.addColorStop(.58, '#efb767');
    gold.addColorStop(.78, '#ffdfa2');
    gold.addColorStop(1, '#dfa263');

    // Diffuse spots of light travel with the brightest parts of the near layer.
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, 'rgba(255,183,80,.062)');
    glow.addColorStop(1, 'rgba(255,169,70,0)');
    const crest = ((.86 * t + 2.6) % (2 * PI)) / 9;
    for (let u = crest; u < 1; u += 2 * PI / 9) {
      const radius = Math.min(.15, u, 1 - u);
      if (radius < .01) continue;
      const y = .5 + .147 * sin(cycles * u - .68 * t) + .052 * sin(8 * u + .52 * t - .9);
      ctx.save();
      ctx.translate(left + span * u, height * y);
      ctx.scale(span * radius, height * .29);
      ctx.globalAlpha = fade(radius / .15);
      ctx.fillStyle = glow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    ctx.fillStyle = gold;

    function dot(x, y, radius, opacity) {
      const end = Math.min(x, span - x);
      const rim = Math.min(y, height - y);
      const alpha = opacity * fade(end / (span * .19)) * fade(rim / (height * .20));
      if (alpha < .008 || end < radius || rim < radius) return;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(left + x, y, radius, 0, PI * 2);
      ctx.fill();
    }

    // Two transparent fields with independent motion and changing depth.
    for (const far of [true, false]) {
      const cols = Math.ceil(span / (far ? 7 : 5.2 + scale * .8));
      const rows = far ? 8 : 11;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        const a = cycles * u - .68 * t + (far ? 2.55 + .23 * t : 0);
        const b = 8 * u + .52 * t + (far ? .8 : -.9);
        const center = .5 + .147 * sin(a) + .052 * sin(b);
        const spread = .225 + .079 * cos(a + .8 * sin(b));
        const light = (.5 + .5 * cos(9 * u - .86 * t - 2.6)) ** 3;
        for (let j = 0; j < rows; j++) {
          const v = (2 * j + 1) / rows - 1;
          const depth = 1 - v * v;
          const x = span * u + (5 + 5 * scale) * v * cos(b + v)
            + 3 * sin(a + 2 * v) + (j % 2) * 2.4;
          const y = height * (center + spread * v + .029 * sin(b + 2 * v));
          const shine = .5 + .5 * sin(17 * u - t + 2.5 * v);
          const radius = (far ? .55 : .68) + .22 * depth + .17 * light + .12 * shine;
          const opacity = (far ? .15 : .36) * depth * (.62 + .50 * shine + .45 * light);
          dot(x, y, radius, opacity);
        }
      }
    }

    // Sparse motes move continuously with stable spacing between frames.
    ctx.fillStyle = '#ffe6ae';
    const count = Math.ceil(span / 7);
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count;
      const offset = i * 2.39996 + sin(i * 3.81);
      const pulse = .5 + .5 * sin(i * 4.23 + t * .96);
      const x = u * span + 10 * cos(offset + t * .39);
      const y = height * (.5 + .37 * sin(offset + t * .25)
        + .1 * cos(13 * u - .58 * t));
      dot(x, y, .48 + .55 * pulse, .07 + .28 * pulse * pulse);
    }
  }

  function tick(now) {
    if (now - last >= 1000/30 - .5) {
      time += Math.min(now-last, 85) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !width || !height) return;
    draw();
    if (!reduced.matches) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    sync();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  if (reduced.addEventListener) reduced.addEventListener('change', sync);
  else reduced.addListener(sync);
  resize();
})();
