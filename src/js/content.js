(() => {
  const { defineComponent, computed, ref, onMounted } = Vue;
  const { webLink } = ISE.api;
  const translation = (value, lang) => typeof value === 'string' ? value : value?.[lang] ?? value?.ru ?? '';
  const jobTitle = value => (value || '').split('/').map(part => {
    const text = part.trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }).join(' / ');
  const academicCredentials = value => {
    const [degree, ...title] = value.split('/');
    return { degree: jobTitle(degree), title: jobTitle(title.join('/')) };
  };
  const category = id => ISE.labels[id] || id;
  const formatDate = (date, lang) => {
    if (!date) return '';
    const value = new Date(date.length === 10 ? date + 'T12:00:00Z' : date);
    return Number.isNaN(value.getTime()) ? '' : new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { dateStyle: 'long', timeZone: 'Europe/Volgograd' }).format(value).replace(/\s+г\.$/u, '');
  };
  const detailKey = (type, id) => type + ':' + id;
  const ContentCard = defineComponent({
    props: {
  item: Object,
  type: String,
  lang: String,
  url: Function,
  showCover: Boolean,
  priority: {
    type: Boolean,
    default: false
  }
},
    template: '#content-card-template',
    setup(props) {
      const teacherEmail = ref('');
      onMounted(async () => {
        if (props.type !== 'teacher' || !ISE.config.apiBase || props.item.email) return;
        try {
          teacherEmail.value = await ISE.api.getTeacherEmail(props.item.id);
        } catch {
          // A failed profile request must leave the rest of the card available.
        }
      });
      return { card: computed(() => {
        const { item, lang, type } = props;
        const title = translation(item.title, lang);
        const isTeacher = type === 'teacher', isNews = type === 'news';
        const action = isNews ? ISE.labels.read : isTeacher ? ISE.labels.more : ISE.labels.view;
        const meta = isNews ? [item.demo && ISE.labels.demo, formatDate(item.date, lang), item.categoryName || category(item.category, lang)]
          : [item.categoryName || category(item.category, lang), translation(item.technology, lang)];
        const detail = props.url(detailKey(type, item.id));
        const synopsis = translation(item.summary, lang);
        const extra = isNews ? '' : translation(item.client, lang);
        const credentials = isTeacher ? academicCredentials(translation(item.degree, lang)) : null;
        const teacherDetails = isTeacher ? [
          jobTitle(translation(item.position, lang)),
          credentials.degree,
          credentials.title,
          item.email || teacherEmail.value,
        ].filter(Boolean) : [];
        const showCover = props.showCover && (isNews || type === 'project');
        const date = showCover ? formatDate(item.date, lang) : '';
        const coverCategory = showCover
          ? item.categoryName || category(item.category, lang)
          : '';

        const coverMeta = [date, coverCategory].filter(Boolean).join(' · ');
        let image = isTeacher ? ISE.api.teacherPhoto(item.image) : webLink(item.image);

        if ((isNews || type === 'project') && !image) {
          image = ISE.api.defaultCover(type, item);
        }
        return { title, isTeacher, isNews, showCover, coverMeta, action, demoLabel: item.demo ? ISE.labels.demo : '', meta: meta.filter(Boolean).join(' · '),
          detail, synopsis, extra, teacherDetails, image, alt: translation(item.imageAlt, lang) };
      }) };
    },
  });
  Object.assign(ISE, { translation, jobTitle, academicCredentials, category, formatDate, ContentCard, widgets: {} });
})();
