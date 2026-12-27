// A low, translucent ribbon, confined to the bottom of the footer.
(() => {
  const canvas = document.querySelector('.svf-footer__light');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, phase = 0, last = 0, frame = 0;
  let visible = !('IntersectionObserver' in window);

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const compact = width <= 620;
    const columns = Math.ceil(width / (compact ? 5 : 6));
    const rows = compact ? 9 : 12;
    const focus = .21 + .075 * Math.sin(phase);
    const edgeFalloff = compact ? 2.4 : 6;
    const amplitude = compact ? 4 : 7.5;
    const lift = compact ? 10 : 13;
    const light = ctx.createLinearGradient(0, 0, width, 0);
    light.addColorStop(0, '#cb8c40');
    light.addColorStop(focus, '#ffe0a0');
    light.addColorStop(.5, '#a77842');
    light.addColorStop(1 - focus, '#f9cf82');
    light.addColorStop(1, '#c28541');
    ctx.fillStyle = light;
    ctx.strokeStyle = light;
    const curve = new Path2D();
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const edge = Math.pow(Math.abs(2*u - 1), edgeFalloff);
      const base = lift + edge*height*(.42 + .09*Math.cos(7*u + phase));
      const wave = (compact ? 10 : 13)*u - phase;
      curve.lineTo(u*width, height - base - amplitude*Math.sin(wave));
      const spread = (compact ? 13 : 18) + edge*height*.57;
      const bend = Math.cos(2*Math.PI*(u - .08*Math.sin(phase)));
      for (let j = 1; j <= rows; j++) {
        const v = j / rows;
        const x = width*u + 5*v*Math.sin(8*u+phase) + (j%2)*2;
        const rise = base + amplitude*Math.sin(wave + v*1.8)
          - spread*v*(bend + .4*Math.sin(9*u + 2*v + phase));
        const fade = Math.min(1, rise/6, (height-rise)/16);
        if (fade <= 0) continue;
        ctx.globalAlpha = fade*(.46 + .2*edge)*(1-.92*v);
        ctx.beginPath();
        ctx.arc(x, height-rise, .58 + .48*v, 0, 2*Math.PI);
        ctx.fill();
      }
    }
    for (const [size, alpha] of [[16,.026], [7,.055], [2,.11], [.85,.55]]) {
      ctx.lineWidth = size;
      ctx.globalAlpha = alpha;
      ctx.stroke(curve);
    }
  }

  function tick(now) {
    if (now - last >= 1000/24) {
      phase += Math.min(now-last, 85)*.00046;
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
