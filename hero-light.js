// Ambient light mesh for the home hero only.
(() => {
  const host = document.querySelector('.home-page .hero-split .hero-bg');
  if (!host || host.querySelector('canvas') || !window.ResizeObserver) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:screen';
  host.prepend(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, visible = false, frame = 0, last = 0, time = 0;

  function ribbon(top, small) {
    const span = width * (small ? 1 : top ? .33 : .56);
    const depth = small ? 61 : Math.min(height * (top ? .17 : .31), top ? 65 : 126);
    const phase = time * .37 + (top ? 2 : 0);
    const focus = .63 + .095 * Math.sin(phase);
    const rows = small ? 11 : top ? 12 : 21;
    const cols = Math.ceil(span / (small ? 5 : 6));
    ctx.save();
    ctx.translate(width - span, top ? 0 : height);
    ctx.scale(1, top ? 1 : -1);
    ctx.globalCompositeOperation = 'lighter';
    function edge(x) {
      return depth * (.035 + .23*x + .53*x*x + .065*Math.sin(6*x + phase));
    }
    // A moving fold brings the dot rows together along the light filament.
    ctx.fillStyle = '#ffb455';
    for (let i = 1; i < cols; i++) {
      const x = i / cols;
      const y = edge(x);
      const fold = x - focus;
      const fade = Math.min(1, (1-x)*7) * x;
      for (let j = 1; j <= rows; j++) {
        const v = j / rows;
        const py = y - depth*v*(2.25*fold + .33*v + .19*Math.sin(6*x+phase+v*2));
        if (py < 0) continue;
        ctx.globalAlpha = (top ? .48 : .80)*fade*(1-.8*v)*Math.min(1,py/14);
        ctx.beginPath();
        ctx.arc(span*(x + .052*v*Math.sin(3.14*x)),py,.42 + .76*v + .13*Math.cos(10*x+phase),0,Math.PI*2);
        ctx.fill();
      }
    }
    const light = ctx.createLinearGradient(0,0,span,0);
    light.addColorStop(0,'transparent');
    light.addColorStop(.33,'#ba70284d');
    light.addColorStop(focus-.09,'#ff982eaa');
    light.addColorStop(focus,'#ffe1a8');
    light.addColorStop(focus+.09,'#ff922d99');
    light.addColorStop(1,'transparent');
    ctx.strokeStyle = light;
    ctx.beginPath();
    for (let i=0; i<=cols; i++) ctx.lineTo(span*i/cols,edge(i/cols));
    for (const [size, intensity] of [[22,.024],[12,.055],[5,.13],[2,.25],[.85,.89]]) {
      ctx.lineWidth = size;
      ctx.globalAlpha = intensity * (top ? .49 : small ? .72 : .9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0,0,width,height);
    const small = window.innerWidth <= 680;
    if (!small) ribbon(true,false);
    ribbon(false,small);
  }
  function tick(now) {
    if (now-last >= 1000/25) {
      time += Math.min(65, now-last)/1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !width || !height) return;
    draw();
    if (!motion.matches) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(([entry]) => {
    ({width,height} = entry.contentRect);
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    sync();
  }).observe(host);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(host);
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
})();
