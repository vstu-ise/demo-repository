Object.assign(ISE.widgets, {
    teachers: { collections: ['teachers'] },
    'teacher-detail': {
      collections: ['teachers'],
      setup({ detailFor, localized }) {
        const detail = detailFor('teacher', 'teachers');
        const interestList = Vue.computed(() => {
          const value = localized(detail.value?.item.interests);
          return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        });
        return { detail, interestList, jobTitle: ISE.jobTitle };
      },
    },
});
