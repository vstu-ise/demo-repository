(() => {
  const { computed, reactive, onBeforeUnmount } = Vue;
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
      setup: ({ content, categoryFilter }) => ({
        filteredNews: computed(() => sortNews(content.news).filter(item => !categoryFilter || item.category === categoryFilter)),
      }),
    },
    'news-detail': {
      collections: ['news'],
      setup: ({ content, detailFor, params }) => ({
        detail: detailFor('news', 'news'),
        relatedNews: computed(() => sortNews(content.news).filter(item => item.id !== params.get('id')).slice(0, 2)),
      }),
    },
    calendar: {
      collections: ['news'],
      setup: ({ content, lang }) => ISE.useCalendar(() => content.news, lang),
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
