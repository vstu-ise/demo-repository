(() => {
  const { href, lang, params } = ISE.navigation;
  const toggle = document.querySelector('#search-toggle');
  const box = document.querySelector('#search-box');
  const input = box.querySelector('input');
  const list = box.querySelector('ul');
  const empty = box.querySelector('[role=status]');
  const warning = box.querySelector('[role=alert]');
  const rows = new Map();
  const pending = new Set();
  const failed = new Set();
  const ready = new Set();

  function field(value) {
    const text = ISE.api.text(value).replace(/\s+/gu, ' ');
    return { text, key: ISE.searchText(text) };
  }

  function indexRow(id, title, headings, paragraphs) {
    const name = field(title);
    if (!name.text) return;
    rows.set(id, {
      id, title: name,
      headings: headings.map(field).filter(item => item.key && item.key !== name.key),
      paragraphs: paragraphs.flatMap(value => value?.[lang] ?? value).map(field)
        .filter(item => item.key && item.key !== name.key),
    });
  }

  function match(row, query) {
    const heading = row.headings.find(item => item.key.includes(query));
    const context = heading || row.paragraphs.find(item => item.key.includes(query));
    const rank = row.title.key === query ? 0 : row.title.key.includes(query) ? 1 :
      heading ? 2 : context ? 3 : -1;
    return { row, rank, context };
  }

  function snippet({ text, key }, query) {
    if (text.length <= 150) return text;
    const at = key.indexOf(query);
    // Сначала берём слова с совпадением целиком, затем добавляем контекст.
    const start = Math.max(0, Math.min(at - Math.floor((148 - query.length) / 2), text.length - 148));
    const firstWord = text.lastIndexOf(' ', at) + 1;
    const boundary = start ? text.indexOf(' ', start - 1) : -1;
    const left = start && boundary < 0 ? firstWord : Math.min(firstWord, boundary + 1);
    const end = text.indexOf(' ', at + query.length);
    const right = left + 148 >= text.length || end < 0 ? text.length :
      Math.max(end, text.lastIndexOf(' ', left + 148));
    return (left ? '…' : '') + text.slice(left, right) + (right < text.length ? '…' : '');
  }

  function highlight(element, { text, key }, query) {
    let from = 0;
    for (let at = key.indexOf(query); at !== -1; at = key.indexOf(query, from)) {
      const strong = document.createElement('strong');
      element.append(text.slice(from, at));
      from = at + query.length;
      strong.textContent = text.slice(at, from);
      element.append(strong);
    }
    element.append(text.slice(from));
  }

  function showResults() {
    const query = ISE.searchText(input.value);
    const focused = list.contains(document.activeElement) && document.activeElement.href;
    list.replaceChildren();
    const results = query ? [...rows.values()].map(row => match(row, query))
      .filter(result => result.rank >= 0).sort((a, b) => a.rank - b.rank) : [];
    for (const { row, context } of results.slice(0, 12)) {
      const link = document.createElement('a');
      link.href = href(row.id);
      highlight(link, row.title, query);
      if (context) {
        const small = document.createElement('small');
        highlight(small, field(snippet(context, query)), query);
        link.append(small);
      }
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
      if (link.href === focused) link.focus();
    }
    empty.hidden = !query || results.length > 0 || pending.size > 0;
    warning.hidden = failed.size === 0;
  }

  function loadPages() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = ISE.navigation.root + 'assets/js/index-' + lang + '.js?v=2';
      script.onload = () => resolve(ISE.index);
      script.onerror = reject;
      document.head.append(script);
    });
  }

  async function loadSource(key, type) {
    if (ready.has(key) || pending.has(key)) return;
    pending.add(key);
    try {
      if (key === 'pages') {
        const pages = await loadPages();
        for (const page of pages) indexRow(page.id, page.title, page.headings, page.paragraphs);
      } else {
        const items = ISE.config.apiBase ? await ISE.api.getCollection(key, { preview: false }) : ISE.demo[key];
        for (const item of items) {
          indexRow(type + ':' + item.id, item.title, [item.position, item.categoryName],
            [item.summary, item.body, item.interests, item.technology, item.venue, item.disciplines]);
        }
        if (items.partial) {
          failed.add(key);
          return;
        }
      }
      ready.add(key);
      failed.delete(key);
    } catch (error) {
      failed.add(key);
      console.warn('Search:', key, error);
    } finally {
      pending.delete(key);
      showResults();
    }
  }

  function loadMaterials() {
    loadSource('pages');
    loadSource('news', 'news');
    loadSource('projects', 'project');
    loadSource('teachers', 'teacher');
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
  toggle.onclick = () => {
    const opening = box.hidden;
    setOpen(opening);
    if (!opening) toggle.focus();
  };
  input.oninput = showResults;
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
