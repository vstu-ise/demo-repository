(() => {
  const { pages, details } = ISE.routes;
  const legacy = {
    "404": "404",
    "home": "",
    "about": "about",
    "programs": "programmes",
    "program": "programmes/applied-informatics",
    "program-years": "programmes/applied-informatics/subjects",
    "program-career": "programmes/applied-informatics/careers",
    "business": "programmes/business-informatics",
    "apply": "admissions",
    "students": "students",
    "teachers": "faculty",
    "news": "news",
    "news-only": "news/category/news",
    "news-events": "news/category/events",
    "news-contests": "news/category/competitions",
    "news-projects": "news/category/student-projects",
    "news-empty": "news/empty",
    "calendar": "calendar",
    "projects": "projects",
    "projects-web": "projects/category/web",
    "projects-mobile": "projects/category/mobile",
    "projects-data": "projects/category/data",
    "projects-software": "projects/category/software",
    "contacts": "contacts",
    "search": "search",
    "feedback": "contact-form"
  };
  const newsFilters = {"news-only":"news","news-events":"events","news-contests":"contests","news-projects":"student-projects","news-empty":"empty"};
  const projectFilters = {"projects-web":"web","projects-mobile":"mobile","projects-data":"data","projects-software":"software"};
  const root = document.body.dataset.root;
  const lang = document.documentElement.lang;
  function href(target, language = lang, query = '') {
    const files = pages[language];
    const [type, id] = target.split(':');
    const params = new URLSearchParams();
    if (id && Object.hasOwn(details, type)) {
      return root + files[details[type]] + '?' + new URLSearchParams({ id });
    }
    if (Object.hasOwn(newsFilters, target)) { params.set('category', newsFilters[target]); target = 'news'; }
    if (Object.hasOwn(projectFilters, target)) { params.set('category', projectFilters[target]); target = 'projects'; }
    if (query) params.set('q', query);
    return root + (Object.hasOwn(files, target) ? files[target] : files['404']) + (params.size ? '?' + params : '');
  }
  // Старые закладки на страницы с # продолжают работать через главную.
  if (document.body.dataset.page === 'home' && location.hash.startsWith('#/')) {
    const [path, query] = location.hash.slice(2).split('?');
    const [language, ...segments] = path.split('/');
    const slug = segments.join('/');
    let target = Object.keys(legacy).find(key => legacy[key] === slug);
    if (!target && segments.length === 2) {
      const group = {news:'news',projects:'project',faculty:'teacher'}[segments[0]];
      if (group && /^[\w-]+$/.test(segments[1])) target = group + ':' + segments[1];
    }
    location.replace(href(target || '404', language === 'en' ? 'en' : 'ru', new URLSearchParams(query).get('q') || ''));
  }
  const params = new URLSearchParams(location.search);
  const languageLink = document.querySelector('[data-language]');
  if (languageLink) {
    const other = new URL(languageLink.href);
    for (const [key, value] of params) {
      if (['id', 'category', 'q', 'topic', 'search', 'view', 'slug'].includes(key)) other.searchParams.set(key, value);
    }
    const page = document.body.dataset.page;
    const token = params.get('preview_token');
    if (token) {
      other.searchParams.delete('preview_token');
      if (params.get('id') && ['article', 'project'].includes(page) &&
        other.origin === location.origin && other.pathname.endsWith('/' + page + '.html')) {
        other.searchParams.set('preview_token', token);
      }
    }
    languageLink.href = other.href;
    // Анимируем ползунок только при фактической смене языка.
    if (document.referrer && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const previous = new URL(document.referrer);
      const alternate = new URL(other.href);
      if (previous.origin === location.origin && previous.pathname === alternate.pathname) {
        languageLink.animate([
          { transform: lang === 'ru' ? 'translateX(100%)' : 'translateX(0)' },
          { transform: lang === 'ru' ? 'translateX(0)' : 'translateX(100%)' },
        ], { duration: 180, pseudoElement: '::before' });
      }
    }
  }
  const menu = document.querySelector('.menu-toggle');
  const nav = document.getElementById('primary-nav');
  menu.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? menu.dataset.close : menu.dataset.open);
  });
  ISE.navigation = { href, lang, root, params };
})();
