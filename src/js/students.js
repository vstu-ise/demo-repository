(() => {
  const { computed } = Vue;
  Object.assign(ISE.widgets, {
    admission: {
      collections: config => config.apiBase && ISE.navigation.lang === 'ru' ? ['admission'] : [],
      setup: () => ({ enabled: Boolean(ISE.config.apiBase) && ISE.navigation.lang === 'ru' }),
    },
    'student-news': {
      collections: config => config.apiBase ? ['announcements'] : ['news'],
      setup: ({ content }) => ({
        fromApi: Boolean(ISE.config.apiBase),
        studentNews: computed(() => ISE.config.apiBase ? (content.announcements || []) : ISE.sortNews(content.news)
          .filter(item => item.forStudents || item.category === 'student-projects' || item.id === 'note').slice(0, 3)),
      }),
    },
    resources: { collections: config => config.enableResources ? ['resources'] : [] },
  });
})();
