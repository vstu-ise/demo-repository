(() => {
  const root = document.documentElement;
  const panel = document.querySelector('.access-bar');
  const toggles = [...document.querySelectorAll('[data-access]')];
  const sizes = [...panel.querySelectorAll('[data-size]')];
  const colours = [...panel.querySelectorAll('[data-colour]')];
  const prefs = { access: false, scale: 100, theme: 'light' };
  try {
    const saved = JSON.parse(localStorage.getItem('ise-accessibility'));
    if (saved) {
      prefs.access = saved.access === true;
      prefs.scale = saved.scale;
      prefs.theme = saved.theme;
    }
  } catch {}
  if (!sizes.some(button => Number(button.dataset.size) === prefs.scale)) prefs.scale = 100;
  if (!colours.some(button => button.dataset.colour === prefs.theme)) prefs.theme = 'light';
  function apply() {
    root.style.fontSize = prefs.access ? prefs.scale + '%' : '';
    root.classList.toggle('large-text', prefs.access && prefs.scale > 100);
    if (prefs.access) root.dataset.theme = prefs.theme;
    else delete root.dataset.theme;
    panel.hidden = !prefs.access;
    for (const button of toggles) button.setAttribute('aria-pressed', Boolean(prefs.access));
    for (const button of sizes) button.setAttribute('aria-pressed', Number(button.dataset.size) === prefs.scale);
    for (const button of colours) button.setAttribute('aria-pressed', button.dataset.colour === prefs.theme);
    try { localStorage.setItem('ise-accessibility', JSON.stringify(prefs)); } catch {}
    document.dispatchEvent(new Event('accessibilitychange'));
  }
  for (const button of toggles) button.addEventListener('click', () => {
    prefs.access = !prefs.access;
    apply();
  });
  for (const button of sizes) button.addEventListener('click', () => { prefs.scale = Number(button.dataset.size); apply(); });
  for (const button of colours) button.addEventListener('click', () => { prefs.theme = button.dataset.colour; apply(); });
  ISE.preferences = prefs;
  apply();
})();
