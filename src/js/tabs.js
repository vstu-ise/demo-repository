(() => {
  const { ref } = Vue;
  const keys = ['skills', 'subjects', 'careers'];
  const legacy = { 'program-years': 'subjects', 'program-career': 'careers' };

  const { field, list, names, text, webLink } = ISE.api;
  const sources = {
    skills: ['competencies', 'competences'],
    subjects: ['disciplines'],
    careers: ['professions', 'careers'],
  };
  const icons = {
    code: 'M7 6 1 12l6 6m10-12 6 6-6 6M14 3l-4 18',
    data: 'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',
    chart: 'M3 14h4v7H3zM10 9h4v12h-4zM17 3h4v18h-4z',
    system: 'M9 2h6v5H9zM2 16h6v5H2zm14 0h6v5h-6zM12 7v5m-7 4v-4h14v4',
    work: 'M2 7h20v14H2zM8 7V3h8v4M2 12h20m-10 0v3',
    people: 'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 21v-2a7 5 0 0 1 14 0v2zM19 5a4 4 0 0 1 0 7M5 5a4 4 0 0 0 0 7M1 19v-2q0-2 3-3m19 5v-2q0-2-3-3',
    screen: 'M2 3h20v14H2zM12 17v4m-5 0h10',
    book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
    layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    math: 'M19 4H5l8 8-8 8h14',
  };
  // Иконка — только оформление. Связи ниже строятся исключительно по данным API.
  function iconFor(row, title, key) {
    if (Object.hasOwn(icons, row.icon)) return icons[row.icon];
    if (/баз[аы] данных|database|sql|backend/i.test(title)) return icons.data;
    if (/анали[зт]|данны|analy|data/i.test(title)) return icons.chart;
    if (/команд|team/i.test(title)) return icons.people;
    if (/математ|math/i.test(title)) return icons.math;
    if (/систем|сет[ьи]|system|network/i.test(title)) return icons.system;
    if (/веб|web|информат|front|дизайн|design/i.test(title)) return icons.screen;
    if (/программ|разработ|programm|develop/i.test(title)) return icons.code;
    return { skills: icons.layers, subjects: icons.book, careers: icons.work }[key];
  }

  function recordsFor(row, key) {
    for (const name of sources[key]) {
      const entries = list(row[name]);
      if (entries.length) return entries;
    }
    return [];
  }
  // В Django career_prospects — текст. Отдельная строка «Название — описание»
  // становится карточкой, свободный текст остаётся доступен целиком.
  function careerEntry(value) {
    if (typeof value !== 'string') return value;
    const line = value.replace(/^\s*(?:[-•–]|\d+[.)])\s+/, '').trim();
    const pair = line.match(/^(.+?)(?:\s+[—–-]\s+|:\s+)(.+)$/);
    return pair ? { title: pair[1].trim(), description: pair[2].trim() } : { title: line };
  }

  function careerRows(program) {
    const value = program.career_prospects;
    if (Array.isArray(value) || Array.isArray(value?.results)) return list(value);
    const source = field(program, 'career_prospects');
    if (!source) return [];
    const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.some(line => careerEntry(line).description)) return lines;
    if (lines.length > 1 || source.includes(';')) return source.split(/[\r\n;]+/);
    if (/[.!?]$/.test(source)) return [];
    return source.split(/,\s*/);
  }

  function guideItem(raw, key, index) {
    const nested = raw.discipline || raw.competency || raw.competence || raw.profession;
    const entity = nested && typeof nested === 'object' ? { ...nested, ...raw } : raw;
    const short = field(raw, 'short_description') || field(nested, 'short_description');
    const description = key === 'subjects' ? short :
      field(raw, 'description') || field(nested, 'description') || short ||
      field(entity, 'annotation') || field(entity, 'summary') || field(entity, 'content');
    let title = field(entity, 'title') || field(entity, 'name') || field(entity, 'code') || text(entity);
    if (!title && typeof nested === 'string') title = nested;
    if (!title && key === 'skills') title = description;
    if (!title || typeof raw === 'number') return null;
    const semester = Number(entity.semester);
    const year = Number(entity.course || entity.year || entity.study_year) || Math.ceil(semester / 2);
    return {
      uid: key + '-' + index, key, raw: entity, title, icon: iconFor(entity, title, key),
      description: description !== title ? description : '',
      semester: Number.isInteger(semester) && semester > 0 ? semester : null,
      year: Number.isInteger(year) && year > 0 ? year : null,
      image: webLink(entity.illustration || entity.image),
      technologies: names(entity.technologies), skills: names(entity.skills),
      examples: names(entity.examples || entity.applications),
    };
  }
  function guideData(program) {
    const result = {};
    for (const key of keys) {
      let rows = recordsFor(program, key);
      if (key === 'skills' && !rows.length) {
        // Некоторые планы передают компетенции только внутри дисциплин.
        const nested = recordsFor(program, 'subjects').flatMap(course => recordsFor(course, 'skills'));
        const identified = nested.filter(entry => entry.id != null &&
          (field(entry, 'title') || field(entry, 'name') || field(entry, 'description') || entry.code));
        rows = [...new Map(identified.map(entry => [String(entry.id), entry])).values()];
      }
      if (key === 'careers') {
        if (!rows.length) rows = careerRows(program);
        rows = rows.map(careerEntry);
      }
      result[key] = rows.map((row, i) => guideItem(row, key, i)).filter(Boolean);
    }
    // Не сопоставляем сущности по похожему названию или позиции в массиве.
    for (const key of keys) {
      for (const item of result[key]) {
        item.links = {};
        for (const other of keys.filter(k => k !== key)) {
          const related = result[other].filter(target =>
            references(item, target) || references(target, item));
          if (related.length) item.links[other] = related;
        }
      }
    }
    return result;
  }
  function references(item, target) {
    const links = recordsFor(item.raw, target.key);
    return links.some(link => {
      const id = typeof link === 'object' ? link.id : link;
      return (id != null && target.raw.id != null && String(id) === String(target.raw.id)) ||
        (link.slug && link.slug === target.raw.slug);
    });
  }
  function byYear(items) {
    const years = new Map();
    for (const item of items) {
      if (!years.has(item.year)) years.set(item.year, []);
      years.get(item.year).push(item);
    }
    return [...years].sort(([a],[b]) => (a ?? Infinity) - (b ?? Infinity))
      .map(([year, entries]) => ({ year, entries }));
  }
  function trajectory(item) {
    if (!item || item.key !== 'careers') return [];
    const stages = list(item.raw.trajectory).map(stage => ({
      year: text(stage.year), title: field(stage, 'title'), description: field(stage, 'description'),
    })).filter(stage => stage.title || stage.description);
    if (stages.length) return stages;
    return byYear((item.links.subjects || []).filter(course => course.year))
      .map(group => ({ year: group.year, courses: group.entries }));
  }
  function useGuide(program, section, selectSection) {
    const data = Vue.computed(() => guideData(program.value || {}));
    const selected = Vue.reactive({ skills: '', subjects: '', careers: '' });
    const expanded = Vue.reactive(new Set());
    const current = Vue.computed(() => {
      const rows = data.value[section.value];
      return rows.find(item => item.uid === selected[section.value]) ||
        (section.value === 'subjects' ? null : rows[0]);
    });
    const groups = Vue.computed(() => {
      const rows = data.value[section.value];
      if (!rows.length) return [];
      const sections = section.value === 'subjects' ? byYear(rows) : [{ entries: rows }];
      return sections.map(({ year, entries }) => {
        const open = expanded.has(year);
        const visible = section.value === 'subjects' && !open ? entries.slice(0, 3) : entries;
        return { year, visible, open, total: entries.length,
          active: visible.includes(current.value) ? current.value : null };
      });
    });
    function toggleYear(group) {
      if (!group.open) expanded.add(group.year);
      else {
        if (group.active && group.visible.indexOf(group.active) >= 3) selected.subjects = '';
        expanded.delete(group.year);
      }
    }
    function choose(item) {
      const { key, uid } = item;
      selected[key] = key === 'subjects' && selected[key] === uid ? '' : uid;
    }
    let focusTarget = '';
    function follow(item) {
      selected[item.key] = item.uid;
      if (item.key === 'subjects') {
        const year = data.value.subjects.filter(course => course.year === item.year);
        if (year.indexOf(item) >= 3) expanded.add(item.year);
      }
      focusTarget = item.uid;
      selectSection(item.key);
    }
    function focusLinkedItem() {
      if (!focusTarget) return;
      const button = document.getElementById('guide-' + focusTarget);
      focusTarget = '';
      if (button) {
        button.focus({ preventScroll: true });
        button.scrollIntoView({ block: 'center' });
      }
    }
    return {
      field, groups, choose, follow, toggleYear, focusLinkedItem,
      prospects: Vue.computed(() => field(program.value, 'career_prospects')),
      stages: Vue.computed(() => trajectory(current.value)),
    };
  }

  // Две базовые страницы остаются доступными по прежним адресам.
  ISE.widgets.catalog = {
    collections: ['catalog'],
    setup({ content }) {
      const fullCatalog = document.body.dataset.page === 'programs';
      const extra = Vue.computed(() => fullCatalog
        ? content.catalog
        : content.catalog.filter(course =>
          !ISE.programCodes.includes(course.code) ||
          content.catalog.some(other => other.code === course.code && other.slug !== course.slug)));
      return { extra, fullCatalog, field };
    },
  };
  ISE.widgets['programme-sections'] = {
    collections: config => config.apiBase ? ['programs'] : [],
    setup({ href, lang, content }) {
      const program = Vue.computed(() => content.programs[0]);
      const language = document.querySelector('[data-language]');
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      const previousRoute = legacy[document.body.dataset.page];
      const fragment = location.hash.slice(1);
      const initial = previousRoute || (keys.includes(fragment) ? fragment : keys[0]);
      const section = ref(initial);
      const displayedSection = ref(initial);
      const guide = useGuide(program, section, selectSection);

      if (previousRoute) {
        try {
          history.replaceState(history.state, '', href('program') + '#' + previousRoute);
        } catch {
          // Local files can deny changes to the current pathname.
        }
      }

      function selectSection(key) {
        section.value = key;
        if (location.hash !== '#' + key && (location.hash || key !== 'skills')) {
          history.replaceState(null, '', '#' + key);
        }
        const route = previousRoute ? 'program' : document.body.dataset.page;
        const alternate = href(route, lang === 'ru' ? 'en' : 'ru');
        language.href = alternate + location.search + (key === keys[0] ? '' : '#' + key);
      }

      function onTabKey(event) {
        const tab = event.target.closest('[role="tab"]');
        if (!tab) return;
        const index = keys.indexOf(tab.dataset.section);
        const next = {
          ArrowRight: (index + 1) % keys.length,
          ArrowLeft: (index + keys.length - 1) % keys.length,
          Home: 0,
          End: keys.length - 1,
          ' ': index,
        }[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        const key = keys[next];
        selectSection(key);
        event.currentTarget.querySelector('#programme-tab-' + key).focus();
      }

      function lockHeight(el) {
        if (reducedMotion.matches) return;
        const panel = el.parentElement;
        panel.style.height = panel.getBoundingClientRect().height + 'px';
      }

      function fitHeight(el) {
        displayedSection.value = el.dataset.section;
        const panel = el.parentElement;
        if (!panel.style.height || reducedMotion.matches) return;
        panel.style.transition = 'height 120ms ease';
        panel.style.height = el.getBoundingClientRect().height + 'px';
      }

      function unlockHeight(el) {
        const panel = el.parentElement;
        panel.style.removeProperty('transition');
        panel.style.removeProperty('height');
        guide.focusLinkedItem();
      }

      selectSection(initial);
      return { program, ...guide, section, displayedSection, selectSection, onTabKey, lockHeight, fitHeight, unlockHeight };
    },
  };
})();
