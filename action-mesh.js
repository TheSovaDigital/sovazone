(() => {
  const row = document.querySelector('.home-page .hero-actions-row');
  if (!row || !window.ResizeObserver || !window.IntersectionObserver) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.style.cssText = 'position:absolute;left:0;z-index:-1;pointer-events:none;width:100%;';
  row.prepend(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let w, h, above, below, gradient, visible = false, frame, last, time = 0;

  function draw() {
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = gradient;
    const phase = time * .86;
    const sweep = .5 - .39 * Math.cos(time * .7);
    for (const upper of [false,true]) {
      const depth = upper ? above : below;
      const rows = upper ? 7 : 10;
      const cols = Math.ceil(w / 5.5);
      if (depth < 8) continue;
      ctx.save();
      ctx.translate(0,upper ? above : h-below);
      ctx.scale(1,upper ? -1 : 1);
      for (let i=0; i<cols; i++) {
        const u = i/cols;
        const pulse = Math.exp(-65*(u-sweep)**2);
        const fade = Math.sin(Math.PI*u)**.85;
        const angle = u*7.8 - phase + (upper ? .85 : 0);
        for (let j=0; j<rows; j++) {
          const v = j/(rows-1) - .5;
          const y = depth*((upper ? .34 : .49) + .15*Math.sin(angle + v*1.7)
                    + v*(.63 + .18*Math.cos(5*u+phase*.65)) + .045*Math.sin(13*u+phase));
          if (y<1 || y>depth-1) continue;
          const x = w*u + 6*v*Math.sin(angle*.8) + (j%2)*2.5 + 1.6*Math.sin(phase+u*4);
          const edge = Math.min(1,y/6,(depth-y)/10);
          const strength = upper ? .42*(1-y/depth) : .79;
          ctx.globalAlpha = Math.min(1,strength*fade*edge*(1.04-1.48*Math.abs(v))*(.8+.85*pulse));
          ctx.beginPath();
          ctx.arc(x,y,.78+.34*pulse+.21*Math.cos(v*5),0,Math.PI*2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  function tick(now) {
    if (now-last >= 33) {
      time += Math.min(64,now-last)/1000;
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !w) return;
    draw();
    last=performance.now();
    if (!reduce.matches) frame=requestAnimationFrame(tick);
  }
  function layout() {
    const box=row.getBoundingClientRect();
    const text=row.previousElementSibling.getBoundingClientRect();
    const next=document.querySelector('.section-usernames-showcase .section-head');
    above=Math.max(0,Math.min(50,box.top-text.bottom+16));
    below=Math.max(0,Math.min(54,next ? next.getBoundingClientRect().top-box.bottom-6 : 32));
    w=box.width;
    h=above+box.height+below;
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    canvas.style.top=-above+'px';
    canvas.style.height=h+'px';
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    gradient=ctx.createLinearGradient(0,0,w,0);
    gradient.addColorStop(0,'#915dff');
    gradient.addColorStop(.34,'#cf8aff');
    gradient.addColorStop(.64,'#ff86b7');
    gradient.addColorStop(.92,'#ffc276');
    sync();
  }
  const observer=new ResizeObserver(layout);
  observer.observe(row);
  observer.observe(row.closest('.hero-split'));
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  }).observe(canvas);
  reduce.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
})();
