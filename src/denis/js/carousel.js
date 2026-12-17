(() => {
  const { defineComponent, ref, computed, watch, nextTick, onMounted, onBeforeUnmount } = Vue;
  const { config, translation, ContentCard } = ISE;
  const NewsCarousel = defineComponent({
    components: { ContentCard },
    props: { items: Array, lang: String, url: Function, autoplay: Boolean, single: Boolean },
    template: '#carousel-template',
    setup(props) {
      const hover = ref(false), focus = ref(false), edge = ref(null), start = ref(null);
      const active = ref(0), direction = ref(0), announcement = ref('');
      let nextIndex = 0, queuedDirection = 0, slideTimeout;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const viewportWidth = ref(window.innerWidth);
      const visibleCount = computed(() => Math.max(1, Math.min(props.items.length,
        props.single || viewportWidth.value <= 700 ? 1 : viewportWidth.value <= 1020 ? 2 : 3)));
      const track = computed(() => {
        const firstIndex = direction.value === -1 ? nextIndex : active.value;
        const length = visibleCount.value + (direction.value ? 1 : 0);
        return Array.from({ length }, (_, index) => props.items[(firstIndex + index) % props.items.length]);
      });
      const bufferIndex = computed(() => direction.value === -1 ? 0 : direction.value === 1 ? visibleCount.value : -1);
      function resizeCarousel() {
        viewportWidth.value = window.innerWidth;
        finishStep();
      }
      const label = (ru, en) => props.lang === 'ru' ? ru : en;
      function step(delta, automatic = false) {
        if (props.items.length < 2) return;
        if (direction.value) {
          if (!automatic) queuedDirection = delta;
          return;
        }
        nextIndex = (active.value + delta + props.items.length) % props.items.length;
        if (!automatic) announcement.value = translation(props.items[nextIndex].title, props.lang);
        if (reduced.matches) {
          active.value = nextIndex;
          return;
        }
        direction.value = delta;
        slideTimeout = setTimeout(finishStep, 500);
      }
      function finishStep() {
        if (!direction.value) return;
        clearTimeout(slideTimeout);
        active.value = nextIndex;
        direction.value = 0;
        const queued = queuedDirection;
        queuedDirection = 0;
        if (queued) nextTick(() => step(queued));
      }
      function trackPointer(event) {
        if (event.pointerType !== 'mouse') return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const position = event.clientX - left;
        const zone = Math.min(width * .32, 280);
        edge.value = position <= zone ? 'left' : position >= width - zone ? 'right' : null;
      }
      function touchStart(event) {
        const touch = event.touches[0];
        start.value = { x: touch.clientX, y: touch.clientY };
      }
      function touchEnd(event) {
        if (!start.value) return;
        const touch = event.changedTouches[0];
        const deltaX = touch.clientX - start.value.x, deltaY = touch.clientY - start.value.y;
        start.value = null;
        if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) step(deltaX < 0 ? 1 : -1);
      }
      let timer;
      onMounted(() => {
        window.addEventListener('resize', resizeCarousel);
        timer = setInterval(() => {
          if (props.autoplay && !hover.value && !focus.value && !start.value && !document.hidden && !reduced.matches) step(1, true);
        }, Math.max(2500, Number(config.newsInterval) || 5500));
      });
      onBeforeUnmount(() => {
        window.removeEventListener('resize', resizeCarousel);
        clearInterval(timer);
        clearTimeout(slideTimeout);
      });
      watch(() => props.items.map(slide => slide.id).join(','), () => {
        clearTimeout(slideTimeout);
        active.value = 0;
        direction.value = 0;
        queuedDirection = 0;
      });
      return { track, visibleCount, bufferIndex, hover, focus, edge, trackPointer, start, direction, announcement, label, step, finishStep, touchStart, touchEnd };
    },
  });
  ISE.NewsCarousel = NewsCarousel;
})();
