(() => {
  const { computed, reactive, ref, onBeforeUnmount } = Vue;
  Object.assign(ISE.categories, {
    news: { ru: 'Новости', en: 'News' },
    events: { ru: 'Мероприятия', en: 'Events' },
    contests: { ru: 'Конкурсы', en: 'Competitions' },
    'student-projects': { ru: 'Студенческие проекты', en: 'Student projects' },
  });
  const sortNews = items => [...items].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  ISE.sortNews = sortNews;

  Object.assign(ISE.widgets, {
    news: {
      collections: ['news'],
      setup({ content, href, lang, t, category }) {
        const filters = ['', 'news', 'events', 'contests', 'student-projects'];
        const views = ['list', 'calendar'];
        const languageLink = document.querySelector('[data-language]');
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const isLegacyCalendar = document.body.dataset.page === 'calendar';
        const readParams = () => new URLSearchParams(location.search);
        const selected = ref(readParams().get('category') || '');
        const view = ref(isLegacyCalendar || readParams().get('view') === 'calendar' ? 'calendar' : 'list');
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
          viewLabel: mode => mode === 'calendar' ? t('Календарь', 'Calendar') : t('Список', 'List'),
          lockResults, resizeResults, releaseResults,
          filterLabel: key => key ? category(key, lang) : t('Все', 'All'),
          filteredNews: computed(() => sortNews(content.news)
            .filter(item => !selected.value || item.category === selected.value)),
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
          newsAutoplay: computed(() => prefs.newsAutoplay),
          largeText: computed(() => prefs.access && prefs.scale > 100),
        };
      },
    },
  });
})();
