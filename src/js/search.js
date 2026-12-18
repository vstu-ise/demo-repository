(() => {
  const { href, lang, params } = ISE.navigation;
  const toggle = document.querySelector('#search-toggle');
  const box = document.querySelector('#search-box');
  const input = box.querySelector('input');
  const list = box.querySelector('ul');
  const empty = box.querySelector('[role=status]');
  const rows = [];
  let timer;
  let loaded = false;

  function showResults() {
    const query = input.value.toLocaleLowerCase().trim();
    list.replaceChildren();
    for (const row of rows) {
      if (!query || !(row.title + ' ' + row.text).toLocaleLowerCase().includes(query)) continue;
      const link = document.createElement('a');
      link.href = href(row.id);
      link.textContent = row.title;
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
      if (list.children.length >= 12) break;
    }
    empty.hidden = !query || list.children.length > 0;
  }

  async function loadMaterials() {
    if (loaded) return;
    loaded = true;
    // Подгружаем индекс только при первом открытии. Работает и с file://.
    const script = document.createElement('script');
    script.src = ISE.navigation.root + 'assets/js/index-' + lang + '.js';
    script.onload = () => { rows.unshift(...ISE.index); showResults(); };
    script.onerror = () => { box.querySelector('[role=alert]').hidden = false; };
    document.head.append(script);
    const types = { news: 'news', projects: 'project', teachers: 'teacher' };
    for (const [key, type] of Object.entries(types)) {
      try {
        const items = ISE.config.apiBase ? await ISE.api.getCollection(key) : ISE.demo[key];
        if (items.partial) box.querySelector('[role=alert]').hidden = false;
        for (const item of items) {
          const local = value => value?.[lang] ?? value ?? '';
          rows.push({ id: type + ':' + item.id, title: local(item.title),
            text: [local(item.summary), local(item.body), local(item.interests)].join(' ') });
        }
        showResults();
      } catch { box.querySelector('[role=alert]').hidden = false; }
    }
  }

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open);
    box.hidden = !open;
    if (open) {
      input.focus();
      input.select();
      loadMaterials();
      showResults();
    }
  }
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'ArrowDown') showResults();
  });
  toggle.onclick = () => setOpen(box.hidden);
  box.querySelector('button').onclick = () => { setOpen(false); toggle.focus(); };
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(showResults, 180);
  };
  document.addEventListener('click', event => {
    if (!box.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (box.hidden) return;
    if (event.key === 'Escape') { setOpen(false); toggle.focus(); }
    if (!box.contains(event.target)) return;
    const options = [input, ...list.querySelectorAll('a')];
    if (event.key === 'Enter' && event.target === input) options[1]?.click();
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      options[(options.indexOf(event.target) + step + options.length) % options.length].focus();
    }
  });
  if (document.body.dataset.page === 'search') {
    location.replace(href('home') + '?search=1&q=' + encodeURIComponent(params.get('q') || ''));
  } else if (params.has('search')) {
    input.value = params.get('q') || '';
    setOpen(true);
  }
})();
