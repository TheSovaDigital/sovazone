(() => {
  const originals = [...document.querySelectorAll('link[rel="icon"]')];
  if (!originals.length) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/png';
  icon.sizes = '32x32';
  const sheet = new Image();
  const frames = [];
  let timer;

  function show(i) {
    if (!frames[i]) {
      ctx.drawImage(sheet, i * 32, 0, 32, 32, 0, 0, 32, 32);
      frames[i] = canvas.toDataURL();
    }
    icon.href = frames[i];
  }

  function sync() {
    clearInterval(timer);
    if (motion.matches || document.hidden) {
      show(27);
      return;
    }
    let i = 0;
    show(i);
    timer = setInterval(() => {
      i = (i + 1) % 60;
      show(i);
    }, 100);
  }

  sheet.onload = () => {
    if (sheet.naturalWidth !== 1920 || sheet.naturalHeight !== 32) return;
    sync();
    document.head.append(icon);
    originals.forEach(link => link.remove());
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    motion.addEventListener('change', sync);
  };
  sheet.src = '/owl-gold.png';
})();
