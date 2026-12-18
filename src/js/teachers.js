Object.assign(ISE.widgets, {
    teachers: { collections: ['teachers'] },
    'teacher-detail': {
      collections: ['teachers'],
      setup: ({ detailFor }) => ({ detail: detailFor('teacher', 'teachers') }),
    },
});
