(() => {
  const { computed, onBeforeUnmount, ref } = Vue;
  Object.assign(ISE.widgets, {
    projects: {
      collections: ['projects', 'categories'],
      setup({ content, href, lang, category }) {
        const categories = computed(() => {
          const names = new Map(content.categories.map(item => [item.slug, item.name]));
          for (const project of content.projects) {
            if (project.category && !names.has(project.category)) {
              names.set(project.category, project.categoryName || category(project.category, lang));
            }
          }
          return names;
        });
        const filters = computed(() => ['', ...categories.value.keys()]);
        const readFilter = () => new URLSearchParams(location.search).get('category') || '';
        const selected = ref(readFilter());
        const languageLink = document.querySelector('[data-language]');
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const linkFor = (key, language = lang) =>
          href('projects', language) + (key ? '?' + new URLSearchParams({ category: key }) : '');

        function updateLanguageLink() {
          languageLink.href = linkFor(selected.value, lang === 'ru' ? 'en' : 'ru');
        }

        function selectFilter(event, key) {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
          event.preventDefault();
          if (selected.value === key) return;
          try {
            history.pushState(history.state, '', linkFor(key));
          } catch {
            // Local files may restrict URL updates. The filter still works.
          }
          selected.value = key;
          updateLanguageLink();
        }

        function onHistoryChange() {
          selected.value = readFilter();
          updateLanguageLink();
        }

        function onFilterKey(event) {
          const links = [...event.currentTarget.querySelectorAll('a')];
          const index = links.indexOf(event.target.closest('a'));
          if (index < 0) return;
          if (event.key === ' ') {
            event.preventDefault();
            links[index].click();
            return;
          }
          const next = {
            ArrowRight: (index + 1) % links.length,
            ArrowLeft: (index + links.length - 1) % links.length,
            Home: 0,
            End: links.length - 1,
          }[event.key];
          if (typeof next !== 'number') return;
          event.preventDefault();
          links[next].focus();
          links[next].click();
        }

        function lockResults(el) {
          if (!reducedMotion.matches) el.parentElement.style.height = el.getBoundingClientRect().height + 'px';
        }

        function resizeResults(el) {
          const results = el.parentElement;
          if (!results.style.height || reducedMotion.matches) return;
          results.style.transition = 'height 120ms ease';
          results.style.height = el.getBoundingClientRect().height + 'px';
        }

        function releaseResults(el) {
          el.parentElement.style.removeProperty('height');
          el.parentElement.style.removeProperty('transition');
        }

        updateLanguageLink();
        window.addEventListener('popstate', onHistoryChange);
        onBeforeUnmount(() => window.removeEventListener('popstate', onHistoryChange));
        return {
          filters, selected, linkFor, selectFilter, onFilterKey, lockResults, resizeResults, releaseResults,
          filterLabel: key => key ? categories.value.get(key) : ISE.labels.all,
          filteredProjects: computed(() => content.projects.filter(item => !selected.value || item.category === selected.value)),
        };
      },
    },
    'project-detail': {
      collections: ['projects'],
      setup: ({ detailFor }) => ({ detail: detailFor('project', 'projects') }),
    },
  });
})();
