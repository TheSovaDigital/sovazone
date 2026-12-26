(() => {
  const portrait = new Image();
  portrait.onload = () => {
    function draw(size, phase) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(portrait, 0, 0, size, size);
      ctx.scale(size, size);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = .34 * (1 - Math.cos(phase * Math.PI * 2));
      for (const [x,y,r] of [[.47,.46,.13],[.83,.46,.11],[.134,.05,.12],[.914,.07,.12]]) {
        const glow = ctx.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0, '#ffca54');
        glow.addColorStop(1, 'rgba(255,145,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0,0,1,1);
      }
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
      if (document.hidden || motion.matches) return show(0);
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
  };
  portrait.src = '/owl-portrait.png?v=portrait-2';
})();
