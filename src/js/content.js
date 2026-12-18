(() => {
  const { defineComponent, computed } = Vue;
  const { webLink } = ISE.api;
  const bilingual = (ru, en) => ({ ru, en });
  const translation = (value, lang) => typeof value === 'string' ? value : value?.[lang] ?? value?.ru ?? '';
  const categories = {};
  const category = (id, lang) => translation(categories[id], lang);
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
        const action = isNews ? bilingual('Читать →','Read →') : isTeacher ? bilingual('Подробнее →','Learn more →') : bilingual('Смотреть проект →','View project →');
        const meta = isNews ? [item.demo && (lang === 'ru' ? 'ДЕМО' : 'DEMO'), formatDate(item.date, lang), category(item.category, lang)]
          : isTeacher ? [item.demo && (lang === 'ru' ? 'ДЕМО' : 'DEMO'), translation(item.position, lang)]
          : [category(item.category, lang), translation(item.technology, lang)];
        const detail = props.url(detailKey(type, item.id));
        const synopsis = isTeacher ? translation(item.subjects, lang) : translation(item.summary, lang);
        const extra = isTeacher ? translation(item.interests, lang) : isNews ? '' : translation(item.client, lang);
        const image = webLink(item.image);
        return { title, isTeacher, isNews, action: translation(action, lang), meta: meta.filter(Boolean).join(' · '),
          detail, synopsis, extra, image, alt: translation(item.imageAlt, lang) };
      }) };
    },
  });
  Object.assign(ISE, { translation, category, categories, formatDate, ContentCard, widgets: {} });
})();
