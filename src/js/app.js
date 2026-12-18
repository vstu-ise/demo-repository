(() => {
  const { createApp, reactive, computed, watch } = Vue;
  const { config, demo, translation, category, formatDate, ContentCard } = ISE;
  const { href, lang, params } = ISE.navigation;
  const t = (ru, en) => lang === 'ru' ? ru : en;
  const localized = value => translation(value, lang);
  const paragraphs = value => {
    const text = localized(value);
    return Array.isArray(text) ? text : typeof text === 'string' ? text.split(/\n(?:\s*\n)?/).filter(Boolean) : [];
  };

  const collections = config.apiBase
    ? Object.fromEntries(Object.keys(demo).map(key => [key, []]))
    : demo;
  const content = reactive({ announcements: [], ...collections });
  const requests = new Map();
  const status = reactive({});

  // Все блоки страницы используют один запрос к каждой коллекции.
  function load(key, retry = false) {
    if (!config.apiBase || (requests.has(key) && (!retry || status[key] !== 'failed'))) return;
    status[key] = 'loading';
    requests.set(key, ISE.api.getCollection(key).then(items => {
      content[key] = items;
      status[key] = 'ready';
    }).catch(() => { status[key] = 'failed'; }));
  }

  const categoryFilter = params.get('category');
  for (const nav of document.querySelectorAll('nav[data-filters]')) {
    const links = [...nav.querySelectorAll('a')];
    const selected = links.find(a => new URL(a.href).searchParams.get('category') === categoryFilter);
    if (!selected) continue;
    for (const link of links) {
      link.classList.toggle('primary', link === selected);
      if (link === selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function detailFor(type, collection) {
    const id = params.get('id');
    const detail = computed(() => {
      const item = content[collection].find(record => record.id === id);
      return item ? { type, item: { ...item, image: ISE.api.webLink(item.image) } } : null;
    });
    watch(detail, value => {
      if (value) document.title = localized(value.item.title) + ' · ' + t('Кафедра ИСЭ', 'ISE Department');
    }, { immediate: true });
    return detail;
  }

  for (const el of document.querySelectorAll('[data-widget]')) {
    const name = el.dataset.widget;
    const widget = ISE.widgets[name];
    if (!widget) throw new Error('Не зарегистрирован виджет: ' + name);
    const keys = typeof widget.collections === 'function'
      ? widget.collections(config)
      : widget.collections || [];
    keys.forEach(key => load(key));
    createApp({
      components: { ContentCard, ...widget.components },
      setup() {
        const context = {
          t, localized, paragraphs, category, formatDate, content, href, lang, params,
          categoryFilter, detailFor,
          refresh: () => keys.forEach(key => load(key, true)),
          loading: computed(() => keys.some(key => status[key] === 'loading')),
          loadError: computed(() => keys.some(key => status[key] === 'failed')),
        };
        return { ...context, ...widget.setup?.(context) };
      },
    }).mount(el);
    el.removeAttribute('v-cloak');
  }
})();
