(() => {
  const { computed, reactive, ref, onBeforeUnmount } = Vue;
  const sortNews = items => [...items].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  ISE.sortNews = sortNews;

  Object.assign(ISE.widgets, {
    news: {
      collections: ['news', 'newsCategories'],
      setup({ content, href, lang }) {
        const categories = computed(() => {
          const names = new Map(content.newsCategories
            .filter(item => item.slug && item.name)
            .map(item => [item.slug, item.name]));
          for (const item of content.news) {
            if (item.categorySlug && item.categoryName && !names.has(item.categorySlug)) {
              names.set(item.categorySlug, item.categoryName);
            }
          }
          return names;
        });
        const filters = computed(() => ['', ...categories.value.keys()]);
        const period = ref('');
        const now = ref(Date.now());
        const timer = setInterval(() => { now.value = Date.now(); }, 15000);
        onBeforeUnmount(() => clearInterval(timer));
        function phase(item) {
          const start = Date.parse(item.startsAt);
          const end = Date.parse(item.endsAt);
          if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
          if (end < now.value) return 'past';
          return start > now.value ? 'future' : 'current';
        }
        const byCategory = computed(() => sortNews(content.news).filter(item =>
          !selected.value || (item.categorySlug || item.category) === selected.value));
        const views = ['list', 'calendar'];
        const languageLink = document.querySelector('[data-language]');
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const isLegacyCalendar = document.body.dataset.page === 'calendar';
        const readParams = () => new URLSearchParams(location.search);
        const selected = ref(readParams().get('category') || '');
        Vue.watch(selected, () => { period.value = ''; });
        const view = ref(isLegacyCalendar || readParams().get('view') === 'calendar' ? 'calendar' : 'list');
        const isEventsCategory = computed(() => selected.value === 'events' ||
          /^(?:мероприятия|events)$/iu.test(categories.value.get(selected.value)?.trim() ?? ''));
        const showEventStatus = computed(() => view.value === 'list' && isEventsCategory.value);
        const calendar = ISE.useCalendar(() => content.news, lang);

        function linkForView(mode, key = selected.value, language = lang) {
          const query = new URLSearchParams();
          if (key) query.set('category', key);
          if (mode === 'calendar') query.set('view', 'calendar');
          return href('news', language) + (query.size ? '?' + query : '');
        }

        function updateLanguageLink() {
          languageLink.href = linkForView(view.value, selected.value, lang === 'ru' ? 'en' : 'ru');
        }

        function setLocation(method, target) {
          try {
            history[method](history.state, '', target);
          } catch {
            // Local files can deny changing the address. The view still switches in place.
          }
        }

        function activate(event, mode, key) {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
          event.preventDefault();
          if (view.value === mode && selected.value === key) return;
          setLocation('pushState', linkForView(mode, key));
          view.value = mode;
          selected.value = key;
          updateLanguageLink();
        }

        function selectFilter(event, key) {
          activate(event, 'list', key);
        }

        function selectView(event, mode) {
          activate(event, mode, selected.value);
        }

        function onHistoryChange() {
          const query = readParams();
          selected.value = query.get('category') || '';
          view.value = query.get('view') === 'calendar' || /\/calendar\.html$/.test(location.pathname)
            ? 'calendar' : 'list';
          updateLanguageLink();
        }

        function onFilterKey(event) {
          const links = [...event.currentTarget.querySelectorAll('a')];
          const index = links.indexOf(event.target.closest('a'));
          if (index < 0) return;
          if (event.key === ' ') {
            event.preventDefault();
            links[index].click();
            return;
          }
          const next = {
            ArrowRight: (index + 1) % links.length,
            ArrowLeft: (index + links.length - 1) % links.length,
            Home: 0,
            End: links.length - 1,
          }[event.key];
          if (typeof next !== 'number') return;
          event.preventDefault();
          links[next].focus();
          links[next].click();
        }

        function lockResults(el) {
          if (!reducedMotion.matches) el.parentElement.style.height = el.getBoundingClientRect().height + 'px';
        }

        function resizeResults(el) {
          const container = el.parentElement;
          if (!container.style.height || reducedMotion.matches) return;
          container.style.transition = 'height 120ms ease';
          container.style.height = el.getBoundingClientRect().height + 'px';
        }

        function releaseResults(el) {
          const container = el.parentElement;
          container.style.removeProperty('height');
          container.style.removeProperty('transition');
        }

        if (isLegacyCalendar) setLocation('replaceState', linkForView('calendar'));
        updateLanguageLink();
        window.addEventListener('popstate', onHistoryChange);
        onBeforeUnmount(() => window.removeEventListener('popstate', onHistoryChange));
        return {
          ...calendar,
          filters, selected, views, view, linkForView, selectFilter, selectView, onFilterKey,
          linkFor: key => linkForView('list', key),
          viewLabel: mode => mode === 'calendar' ? ISE.labels.calendar : ISE.labels.list,
          lockResults, resizeResults, releaseResults,
          filterLabel: key => key ? categories.value.get(key) : ISE.labels.all,
          period, showEventStatus,
          unknownDates: computed(() => byCategory.value.some(item => !phase(item))),
          filteredNews: computed(() => byCategory.value.filter(item =>
            !showEventStatus.value || !period.value || phase(item) === period.value)),
        };
      },
    },
    'news-detail': {
      collections: ['news'],
      setup: ({ content, detailFor, params }) => ({
        detail: detailFor('news', 'news'),
        relatedNews: computed(() => sortNews(content.news).filter(item => item.id !== params.get('id')).slice(0, 2)),
      }),
    },
    carousel: {
      collections: ['news'],
      components: { NewsCarousel: ISE.NewsCarousel },
      setup({ content }) {
        const prefs = reactive({ ...ISE.preferences });
        const update = () => Object.assign(prefs, ISE.preferences);
        document.addEventListener('accessibilitychange', update);
        onBeforeUnmount(() => document.removeEventListener('accessibilitychange', update));
        return {
          latestNews: computed(() => sortNews(content.news).slice(0, 6)),
          largeText: computed(() => prefs.access && prefs.scale > 100),
        };
      },
    },
  });
})();

if (ISE.NewsCarousel) {
  ISE.widgets['featured-projects'] = { ...ISE.widgets.carousel, collections: ['projects'] };
}
