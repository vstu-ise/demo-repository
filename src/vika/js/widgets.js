(() => {
  const { computed } = Vue;
  Object.assign(ISE.widgets, {
    teachers: { collections: ['teachers'] },
    'teacher-detail': {
      collections: ['teachers'],
      setup: ({ detailFor }) => ({ detail: detailFor('teacher', 'teachers') }),
    },
    'student-news': {
      collections: ['news'],
      setup: ({ content }) => ({
        studentNews: computed(() => ISE.sortNews(content.news)
          .filter(item => item.forStudents || item.category === 'student-projects' || item.id === 'note').slice(0, 3)),
      }),
    },
    resources: { collections: config => config.enableResources ? ['resources'] : [] },
    search: {
      collections: ['news', 'projects', 'teachers'],
      setup: ({ content, localized, paragraphs }) => ISE.useSearch(content, localized, paragraphs),
    },
    feedback: { setup: ({ lang, localized }) => ISE.useFeedback(lang, localized) },
  });
})();
