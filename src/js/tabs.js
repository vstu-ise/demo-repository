(() => {
  const { ref } = Vue;
  const keys = ['skills', 'subjects', 'careers'];
  const legacy = { 'program-years': 'subjects', 'program-career': 'careers' };

  ISE.widgets['programme-sections'] = {
    collections: config => config.apiBase && ISE.navigation.lang === 'ru' ? ['programs'] : [],
    setup({ href, lang, content }) {
      const program = Vue.computed(() => content.programs[0]);
      const semesters = Vue.computed(() => {
        const groups = {};
        for (const course of program.value?.disciplines || []) {
          (groups[course.semester] ||= []).push(course.title);
        }
        return groups;
      });
      const language = document.querySelector('[data-language]');
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      const previousRoute = legacy[document.body.dataset.page];
      const fragment = location.hash.slice(1);
      const initial = previousRoute || (keys.includes(fragment) ? fragment : keys[0]);
      const section = ref(initial);
      const displayedSection = ref(initial);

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
        const route = document.body.dataset.page === 'business' ? 'business' : 'program';
        const alternate = href(route, lang === 'ru' ? 'en' : 'ru');
        language.href = alternate + (key === keys[0] ? '' : '#' + key);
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
      }

      selectSection(initial);
      return { program, semesters, section, displayedSection, selectSection, onTabKey, lockHeight, fitHeight, unlockHeight };
    },
  };
})();
