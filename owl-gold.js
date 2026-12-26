(() => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const gold = '#ffb21c';
  function draw(size, phase) {
    canvas.width = canvas.height = size;
    ctx.scale(size/100, size/100);
    const glow = (1-Math.cos(phase*Math.PI*2))/2;
    const open = Math.min(1, Math.abs(phase-.65)*28);
    function fill(path, color) {
      ctx.fillStyle = color;
      ctx.fill(new Path2D(path));
    }
    function gradient(x,y,x2,y2,...colors) {
      const g = ctx.createLinearGradient(x,y,x2,y2);
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    }
    function oval(x,y,r,h,color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x,y,r,h,0,0,Math.PI*2);
      ctx.fill();
    }
    fill('M0 0H100V100H0Z','#050505');
    const halo = ctx.createRadialGradient(49,49,15,49,49,65);
    halo.addColorStop(0,'#000');
    halo.addColorStop(.73,'#402000');
    halo.addColorStop(1,'#a96608');
    ctx.globalAlpha = .3 + glow*.7;
    ctx.fillStyle = halo;
    ctx.fillRect(0,0,100,100);
    ctx.globalAlpha = 1;
    fill('M2 94 Q4 41 22 24 Q51 9 85 25 Q102 51 89 71 L68 92 L63 100 Q47 71 2 94',gradient(8,25,29,85,'#737373','#19191b','#020202'));
    fill('M9 32 Q1 85 54 82 L65 97 L67 81 Q99 75 94 33 L59 53Z',gradient(20,32,53,78,'#020202','#090909','#272728'));
    for (const [x,y,w,h] of [[39,51,13,13],[81,50,10,12]]) {
      ctx.shadowColor = '#ff9b00';
      ctx.shadowBlur = size*(.02+.115*glow);
      oval(x,y,w,h*open+.6,gradient(x,45,x,65,'#6a2f00',gold,'#fff6a1'));
      ctx.shadowBlur = 0;
      if (open>.1) {
        oval(x+1,y-2,w*.52,h*.64*open,'#080400');
        oval(x-w*.22,y-4,2.1,2*open,'#fff');
      }
    }
    fill('M2 4 Q16 25 55 27 Q71 32 67 73 Q53 50 25 44 Q5 40 2 4',gradient(38,21,29,47,'#777','#2b2b2d','#040404'));
    fill('M3 10 C20 38 43 28 67 73 Q49 50 25 44 Q5 40 3 10','#060607');
    fill('M66 73 Q68 31 76 26 Q94 20 98 6 Q97 34 85 43 Q72 53 66 73',gradient(73,26,92,44,'#050505','#353537','#050505'));
    fill('M19 18 Q47 13 68 22 Q82 26 66 69 Q54 35 19 18',gradient(61,14,54,52,'#7b7b7d','#252527','#060607'));
    ctx.shadowColor = '#ff9200';
    ctx.shadowBlur = size*(.025+.09*glow);
    const edge = gradient(0,0,0,33,'#fffbe4','#ffc232','#ff850000');
    fill('M1 2 Q11 18 40 22 Q12 22 5 15 L4 26Z',edge);
    fill('M99 3 Q94 19 72 23 Q90 23 95 15 L96 28Z',edge);
    fill('M66 66 Q76 76 65 90 Q67 83 59 79 Q60 72 66 66',gradient(58,75,72,78,'#6e3100','#ffb20b','#fff7af','#ce6800'));
    ctx.shadowBlur = 0;
    fill('M0 98 Q20 78 45 84 Q19 88 8 100 H0Z',gradient(21,82,23,99,'#494949','#040404'));
    return canvas.toDataURL();
  }

  const originals = document.querySelectorAll('link[rel="icon"]');
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/png';
  icon.sizes = '32x32';
  const frames = [];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  function show(i) {
    if (!frames[i]) frames[i] = draw(32,i/60);
    icon.href = frames[i];
  }
  function sync() {
    clearInterval(timer);
    if (document.hidden || motion.matches) return show(30);
    let i = 0;
    show(i);
    timer = setInterval(() => show(i = (i+1)%60),100);
  }
  sync();
  document.head.append(icon);
  originals.forEach(link => link.remove());
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  motion.addEventListener('change',sync);
})();
