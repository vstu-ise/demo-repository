(() => {
  const { createApp, reactive, computed, watch } = Vue;
  const { config, demo, translation, category, formatDate, ContentCard } = ISE;
  const { href, lang, params } = ISE.navigation;
  const localized = value => translation(value, lang);
  const paragraphs = value => {
    const text = localized(value);
    return Array.isArray(text) ? text : typeof text === 'string' ? text.split(/\n(?:\s*\n)?/).filter(Boolean) : [];
  };

  const collections = config.apiBase
    ? Object.fromEntries(Object.keys(demo).map(key => [key, []]))
    : demo;
  const content = reactive({ newsCategories: [], partners: [], catalog: [], categories: [], programs: [], admission: [], announcements: [], ...collections });
  const requests = new Map();
  const status = reactive({});

  // Все блоки страницы используют один запрос к каждой коллекции.
  function load(key, retry = false) {
    if (!config.apiBase || (requests.has(key) && (!retry || !['failed', 'partial'].includes(status[key])))) return;
    status[key] = 'loading';
    requests.set(key, ISE.api.getCollection(key).then(items => {
      content[key] = items;
      status[key] = items.partial ? 'partial' : 'ready';
    }).catch(() => { status[key] = 'failed'; }));
  }

  function detailFor(type, collection) {
    const id = params.get('id');
    const detail = computed(() => {
      const item = content[collection].find(record => record.id === id);
      if (!item) return null;
        const image = type === 'teacher'
          ? ISE.api.teacherPhoto(item.image)
          : ISE.api.webLink(item.image);

        const coverPlaceholder = (type === 'news' || type === 'project') && !image && !item.photos?.length
        ? ISE.api.defaultCover(type, item)
        : '';
      return { type, item: { ...item, image }, coverPlaceholder };
      });
    watch(detail, value => {
      if (value) document.title = localized(value.item.title) + ' · ' + ISE.labels.department;
    }, { immediate: true });
    return detail;
  }

  ISE.widgets.partners = { collections: ['partners'] };
  for (const el of document.querySelectorAll('[data-widget]')) {
    const name = el.dataset.widget;
    const widget = ISE.widgets[name];
    if (!widget) throw new Error('Не зарегистрирован виджет: ' + name);
    const keys = typeof widget.collections === 'function'
      ? widget.collections(config)
      : widget.collections || [];
    keys.forEach(key => load(key));
    createApp({
      directives: widget.directives || {},
      components: { ContentCard, PhotoGallery: ISE.PhotoGallery, ...widget.components },
      setup() {
        const context = {
          localized, paragraphs, category, formatDate, content, href, lang, params,
          detailFor,
          refresh: () => keys.forEach(key => load(key, true)),
          loading: computed(() => keys.some(key => status[key] === 'loading')),
          partial: computed(() => keys.some(key => status[key] === 'partial')),
          loadError: computed(() => keys.some(key => status[key] === 'failed')),
        };
        return { ...context, ...widget.setup?.(context) };
      },
    }).mount(el);
    el.removeAttribute('v-cloak');
  }
})();
