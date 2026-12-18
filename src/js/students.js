(() => {
  const { computed } = Vue;
  Object.assign(ISE.widgets, {
    teachers: { collections: ['teachers'] },
    'teacher-detail': {
      collections: ['teachers'],
      setup: ({ detailFor }) => ({ detail: detailFor('teacher', 'teachers') }),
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
    feedback: { setup: ({ lang, localized }) => ISE.useFeedback(lang, localized) },
  });
})();
