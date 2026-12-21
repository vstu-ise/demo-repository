(() => {
  const { computed } = Vue;
  Object.assign(ISE.widgets, {
    admission: {
      collections: config => config.apiBase && ISE.navigation.lang === 'ru' ? ['admission'] : [],
      setup: () => ({ enabled: Boolean(ISE.config.apiBase) && ISE.navigation.lang === 'ru' }),
    },
    'student-news': {
      directives: {
        'long-text': {
          mounted(el) {
            const [text, button] = el.children;
            function measure() {
              const limit = parseFloat(getComputedStyle(text).lineHeight) * 4;
              const open = button.getAttribute('aria-expanded') === 'true';
              button.hidden = text.scrollHeight <= Math.ceil(limit);
              text.style.maxHeight = (open ? text.scrollHeight : limit) + 'px';
              button.textContent = open ? button.dataset.less : button.dataset.more;
            }
            button.onclick = () => {
              button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true');
              measure();
            };
            el.observer = new ResizeObserver(measure);
            el.observer.observe(el.parentElement);
            measure();
          },
          unmounted(el) { el.observer.disconnect(); },
        },
      },
      collections: config => config.apiBase ? ['announcements'] : ['news'],
      setup: ({ content }) => ({
        fromApi: Boolean(ISE.config.apiBase),
        studentNews: computed(() => ISE.config.apiBase ? (content.announcements || []) : ISE.sortNews(content.news)
          .filter(item => item.forStudents || item.category === 'student-projects' || item.id === 'note').slice(0, 3)),
      }),
    },
    resources: {
      collections: config => config.enableResources ? ['resources'] : [],
      setup: () => ({ apiResourcesEnabled: Boolean(ISE.config.apiBase && ISE.config.enableResources) }),
    },
  });
})();
