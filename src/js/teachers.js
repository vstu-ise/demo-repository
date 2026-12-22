Object.assign(ISE.widgets, {
    teachers: { collections: ['teachers'] },
    'teacher-detail': {
      collections: ['teachers'],
      setup({ detailFor, localized, paragraphs }) {
        const detail = detailFor('teacher', 'teachers');
        const interestList = Vue.computed(() => {
          const value = localized(detail.value?.item.interests);
          return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        });
        const biography = Vue.computed(() => {
          const item = detail.value?.item;
          return [...paragraphs(item?.summary), ...paragraphs(item?.body)]
            .map(line => line.replace(/([^\s])[^\S\r\n]+(г\.)(?=$|\s|[,;)])/gu, '$1\u00a0$2'));
        });
        const credentials = Vue.computed(() =>
          ISE.academicCredentials(localized(detail.value?.item.degree))
        );
        return { fallbackTeacherPhoto: ISE.api.fallbackTeacherPhoto, detail, biography, credentials, interestList, jobTitle: ISE.jobTitle };
      },
    },
});
