(() => {
  const panel = document.querySelector('.cookies');
  if (ISE.config.cookiePolicyUrl) {
    const link = document.createElement('a');
    link.textContent = panel.querySelector('summary').textContent;
    link.href = ISE.config.cookiePolicyUrl;
    panel.querySelector('details').replaceWith(link);
  }
  try {
    panel.hidden = localStorage.getItem('ise-storage') === 'seen';
  } catch { panel.hidden = false; }
  panel.querySelector('button').onclick = () => {
    panel.hidden = true;
    try { localStorage.setItem('ise-storage', 'seen'); } catch { /* Хранилище отключено */ }
  };
})();
