(() => {
  const { lang, href, params } = ISE.navigation;
  const searches = {
    ru: {
      about: 'кафедра информатика экономика партнёры обучение',
      programs: 'прикладная информатика бизнес-информатика бакалавриат',
      apply: 'поступление информатика абитуриент приёмная комиссия бюджет',
      students: 'документы практика учебные ресурсы расписание',
      teachers: 'преподаватели дисциплины кафедра',
      news: 'новости мероприятия календарь',
      projects: 'проекты программирование анализ данных',
      contacts: 'адрес телефон почта сотрудничество',
    },
    en: {
      about: 'department informatics economics partners study',
      programs: 'applied informatics business informatics degree courses',
      apply: 'application informatics applicants admissions places',
      students: 'documents placements learning resources timetable',
      teachers: 'faculty staff subjects',
      news: 'news events calendar',
      projects: 'projects software data analysis',
      contacts: 'address phone email partnerships',
    },
  };
  ISE.useSearch = function (content, localized, paragraphs) {
    const { ref, computed, onMounted, onBeforeUnmount } = Vue;
    const readQuery = () => (new URLSearchParams(location.search).get('q') || '').slice(0, 200);
    const searchTerm = ref(params.get('q')?.slice(0, 200) || '');
    const submittedQuery = ref(searchTerm.value);
    const english = lang === 'en';
    const sections = [...document.querySelectorAll('#primary-nav a')].map(link => {
      const id = link.dataset.route;
      return { id, title: link.textContent.trim(), label: english ? 'Site section' : 'Раздел сайта', body: searches[lang][id] || '' };
    });
    const staticIndex = ref(sections);
    function loadStaticText() {
      if (location.protocol === 'file:') return;
      Promise.all(sections.map(async section => {
        try {
          const response = await fetch(href(section.id));
          if (!response.ok) return section;
          const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
          doc.querySelectorAll('main [data-widget]').forEach(widget => widget.remove());
          return { ...section, body: doc.querySelector('main')?.textContent || section.body };
        } catch { return section; }
      })).then(records => { staticIndex.value = records; });
    }
    const results = computed(() => {
      if (!submittedQuery.value.trim()) return [];
      const words = submittedQuery.value.toLocaleLowerCase(lang).trim().split(/\s+/);
      const entries = [...staticIndex.value];
      const groups = [
        ['news', content.news, english ? 'News' : 'Новость'],
        ['project', content.projects, english ? 'Project' : 'Проект'],
        ['teacher', content.teachers, english ? 'Faculty member' : 'Преподаватель'],
      ];
      for (const [type, records, label] of groups) {
        for (const item of records) entries.push({
          id: type + ':' + item.id, title: localized(item.title), label,
          body: [localized(item.summary), ...paragraphs(item.body)].join(' '),
        });
      }
      return entries.filter(item => words.every(word => (item.title + ' ' + item.body).toLocaleLowerCase(lang).includes(word)));
    });
    function updateLanguageLink(query) {
      document.querySelector('[data-language]').href = href('search', lang === 'ru' ? 'en' : 'ru', query);
    }
    function updateQuery() {
      searchTerm.value = submittedQuery.value = readQuery();
      updateLanguageLink(submittedQuery.value);
    }
    function submitSearch() {
      const query = searchTerm.value.trim();
      if (!query) return;
      try { history.pushState({}, '', href('search', lang, query)); }
      catch { location.href = href('search', lang, query); return; }
      submittedQuery.value = query;
      updateLanguageLink(query);
    }
    onMounted(() => { loadStaticText(); window.addEventListener('popstate', updateQuery); });
    onBeforeUnmount(() => window.removeEventListener('popstate', updateQuery));
    return { searchTerm, submittedQuery, results, submitSearch };
  };
})();
