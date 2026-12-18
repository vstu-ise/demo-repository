(() => {
  const { defineComponent, computed } = Vue;
  const { webLink } = ISE.api;
  const translation = (value, lang) => typeof value === 'string' ? value : value?.[lang] ?? value?.ru ?? '';
  const category = id => ISE.labels[id] || id;
  const formatDate = (date, lang) => {
    if (!date) return '';
    const value = new Date(date.length === 10 ? date + 'T12:00:00Z' : date);
    return Number.isNaN(value.getTime()) ? '' : new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { dateStyle: 'long', timeZone: 'Europe/Volgograd' }).format(value);
  };
  const detailKey = (type, id) => type + ':' + id;
  const ContentCard = defineComponent({
    props: {
  item: Object,
  type: String,
  lang: String,
  url: Function,
  priority: {
    type: Boolean,
    default: false
  }
},
    template: '#content-card-template',
    setup(props) {
      return { card: computed(() => {
        const { item, lang, type } = props;
        const title = translation(item.title, lang);
        const isTeacher = type === 'teacher', isNews = type === 'news';
        const action = isNews ? ISE.labels.read : isTeacher ? ISE.labels.more : ISE.labels.view;
        const meta = isNews ? [item.demo && ISE.labels.demo, formatDate(item.date, lang), category(item.category, lang)]
          : isTeacher ? [item.demo && ISE.labels.demo, translation(item.position, lang)]
          : [category(item.category, lang), translation(item.technology, lang)];
        const detail = props.url(detailKey(type, item.id));
        const synopsis = isTeacher ? translation(item.subjects, lang) : translation(item.summary, lang);
        const extra = isTeacher ? translation(item.interests, lang) : isNews ? '' : translation(item.client, lang);
        const image = webLink(item.image);
        return { title, isTeacher, isNews, action, meta: meta.filter(Boolean).join(' · '),
          detail, synopsis, extra, image, alt: translation(item.imageAlt, lang) };
      }) };
    },
  });
  Object.assign(ISE, { translation, category, formatDate, ContentCard, widgets: {} });
})();
