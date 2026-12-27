// Ambient light mesh for the home hero only.
(() => {
  const host = document.querySelector('.home-page');
  if (!host || host.querySelector('.page-light') || !window.ResizeObserver) return;
  const hero = host.querySelector('.hero-split');
  const actions = hero?.querySelector('.hero-actions-row');
  const catalog = host.querySelector('.section-usernames-showcase');
  if (!actions || !catalog) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'page-light';
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;z-index:0;pointer-events:none;mix-blend-mode:screen';
  host.prepend(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, gutter, gap, visible = false, frame = 0, last = 0, time = 0;

  function ribbon(top, small) {
    // Keep the brighter part at the viewport edge, clear of the owl.
    const span = top ? gutter + Math.min(190, width*.21) :
      small ? width : gutter + heroWidth*.69;
    const depth = top ? Math.min(150, 32 + gutter*.44) :
      small ? Math.min(67,gap) : Math.min(195, gap*.9 + gutter*.42);
    const phase = time * .37 + (top ? 2 : 0);
    const focus = (top ? .81 : .66) + .055 * Math.sin(phase);
    const rows = small ? 11 : top ? 12 : 21;
    const cols = Math.ceil(span / (small ? 5 : 6));
    ctx.save();
    ctx.translate(top ? width - span : span, top ? 0 : height);
    ctx.scale(top ? 1 : -1, top ? 1 : -1);
    ctx.globalCompositeOperation = 'lighter';
    function edge(x) {
      return depth * (.055 + .12*x + .69*x*x*x + .038*Math.sin(6*x + phase));
    }
    // A moving fold brings the dot rows together along the light filament.
    ctx.fillStyle = '#ffb455';
    for (let i = 1; i < cols; i++) {
      const x = i / cols;
      const y = edge(x);
      const fold = x - focus;
      const fade = Math.min(1,x*1.8) * (top ? x : .45+.55*x);
      for (let j = 1; j <= rows; j++) {
        const v = j / rows;
        const py = y - depth*v*(2.25*fold + .33*v + .19*Math.sin(6*x+phase+v*2));
        const clearance = (top ? 30 : gap) + Math.max(0,gutter - span*(1-x));
        if (py < 0 || py >= clearance) continue;
        ctx.globalAlpha = (top ? .57 : .87)*fade*(1-.8*v)*Math.min(1,py/14,(clearance-py)/22);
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
    light.addColorStop(1,'#db84375c');
    ctx.strokeStyle = light;
    ctx.beginPath();
    for (let i=0; i<=cols; i++) ctx.lineTo(span*i/cols,edge(i/cols));
    for (const [size, intensity] of [[22,.024],[12,.055],[5,.13],[2,.25],[.85,.89]]) {
      ctx.lineWidth = size;
      ctx.globalAlpha = intensity * (top ? .63 : small ? .72 : .9);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Distance from the outside edge, with the fold kept inside the free space.
  function desktopWave(top) {
    const span = gutter + heroWidth * (top ? .38 : .83);
    const room = top ? 28 : Math.min(88, gap);
    if (room < 12) return;
    const phase = time*.27 + (top ? 1.6 : 0);
    const fold = (top ? .25 : .42) + .065*Math.sin(phase);
    const rows = top ? 9 : 12;
    const steps = Math.ceil(span/6);
    const lift = Math.min(top ? 94 : 88, gutter*.32);
    const limit = x => room + lift*Math.pow(Math.max(0,1-span*x/Math.max(1,gutter)),2);
    function line(x) {
      const sway = .07*Math.sin(6*x+phase);
      return room*(.23 + .32*(1-x) + sway) + limit(x)-room;
    }
    ctx.save();
    ctx.translate(top ? width : 0,top ? 0 : height);
    ctx.scale(top ? -1 : 1, top ? 1 : -1);
    const color = ctx.createLinearGradient(0,0,span,0);
    color.addColorStop(0,'#dc9559');
    color.addColorStop(fold,'#ffd696');
    color.addColorStop(.69,'#c98172');
    color.addColorStop(1,'#9966bd');
    ctx.fillStyle = color;
    for (let i=0;i<steps;i++) {
      const x=i/steps;
      const y=line(x);
      const envelope = Math.min(1,(1-x)*2)**2;
      for (let j=1;j<=rows;j++) {
        const v=j/rows;
        const px=x*span+v*22*Math.sin(5*x+phase)+2.8*(j%2);
        const py=y + limit(px/span)*v*(.72*Math.sin(5*(x-fold)+.46*v)+.11*Math.sin(9*x-phase));
        const fade=Math.min(1,py/15,(limit(px/span)-py)/16);
        if (fade<=0) continue;
        ctx.globalAlpha=(top ? .43:.56)*fade*envelope*(1-.88*v*v);
        ctx.beginPath();
        ctx.arc(px,py,.54+.48*v,0,Math.PI*2);
        ctx.fill();
      }
    }
    const glint=ctx.createLinearGradient(0,0,span,0);
    glint.addColorStop(0,'#e2975666');
    glint.addColorStop(fold-.11,'#ffb963aa');
    glint.addColorStop(fold,'#ffe2ac');
    glint.addColorStop(fold+.12,'#ec9e65a6');
    glint.addColorStop(.76,'#d37d9438');
    glint.addColorStop(1,'#a86cc100');
    ctx.strokeStyle=glint;
    ctx.beginPath();
    for (let i=0;i<=steps;i++) ctx.lineTo(span*i/steps,line(i/steps));
    for (const [size,alpha] of [[16,.025],[7,.05],[2.5,.11],[.95,.68]]) {
      ctx.globalAlpha=alpha*(top ? .76:1);
      ctx.lineWidth=size;
      ctx.stroke();
    }
    ctx.restore();
  }

  let heroWidth;
  function draw() {
    ctx.clearRect(0,0,width,height);
    const small = window.innerWidth <= 680;
    if (small) {
      if (gap > 8) ribbon(false,true);
    } else {
      desktopWave(true);
      desktopWave(false);
    }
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
  function layout() {
    const bounds = host.getBoundingClientRect();
    const box = hero.getBoundingClientRect();
    width = bounds.width;
    heroWidth = box.width;
    gutter = Math.max(0, box.left - bounds.left);
    height = Math.max(0, catalog.getBoundingClientRect().top - bounds.top - 6);
    gap = Math.max(0,height - (actions.getBoundingClientRect().bottom - bounds.top));
    canvas.style.height = height+'px';
    const ratio = Math.min(devicePixelRatio || 1, width > 1400 ? 1.5 : 2);
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    sync();
  }
  const resize = new ResizeObserver(layout);
  [host,hero,actions,catalog].forEach(el => resize.observe(el));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
})();
