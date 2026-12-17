(() => {
  const { computed } = Vue;
  Object.assign(ISE.categories, {
    software: { ru: 'Прикладное ПО', en: 'Application software' },
    web: { ru: 'Веб', en: 'Web' },
    data: { ru: 'Анализ данных', en: 'Data analysis' },
    mobile: { ru: 'Мобильные приложения', en: 'Mobile apps' },
  });
  Object.assign(ISE.widgets, {
    projects: {
      collections: ['projects'],
      setup: ({ content, categoryFilter }) => ({
        filteredProjects: computed(() => content.projects.filter(item => !categoryFilter || item.category === categoryFilter)),
      }),
    },
    'featured-projects': {
      collections: ['projects'],
      setup: ({ content }) => ({
        featuredProjects: computed(() => ISE.config.apiBase ? content.projects.slice(0, 2) :
          ['project', 'oldwhale'].map(id => content.projects.find(item => item.id === id)).filter(Boolean)),
      }),
    },
    'project-detail': {
      collections: ['projects'],
      setup: ({ detailFor }) => ({ detail: detailFor('project', 'projects') }),
    },
  });
})();