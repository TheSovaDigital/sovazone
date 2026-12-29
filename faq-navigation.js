(() => {
  const directory = document.querySelector('.guide-directory');
  if (!directory) return;
  function openQuestion(hash) {
    const panel = document.getElementById(hash.slice(1));
    if (!panel?.matches('details.faq-item')) return;
    panel.open = true;
    directory.open = false;
    panel.querySelector('summary').focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }
  directory.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#q"]');
    if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0)
      openQuestion(link.hash);
  });
  window.addEventListener('hashchange', () => openQuestion(location.hash));
  if (location.hash) openQuestion(location.hash);
})();
