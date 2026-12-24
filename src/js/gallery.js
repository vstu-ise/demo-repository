ISE.PhotoGallery = {
  template: '#gallery-template',
  props: { item: Object, slides: Array, deferVideo: Boolean },
  setup(props) {
    const { computed, ref, watch } = Vue;
    const index = ref(0);
    const video = ref(null);
    const viewer = ref(null);
    const expanded = ref(false);
    const failed = ref(false);
    const touch = ref(null);
    const lang = ISE.navigation.lang;
    const title = computed(() => ISE.translation(props.item.title, lang));
    const active = computed(() => props.slides[index.value]);
    const alt = computed(() => ISE.translation(active.value.alt || props.item.imageAlt, lang) || title.value);

    watch(() => props.slides, () => {
      index.value = 0;
      failed.value = false;
    });

    function step(delta) {
      const count = props.slides.length;
      if (count < 2) return;
      video.value?.pause();
      failed.value = false;
      index.value = (index.value + delta + count) % count;
    }

    function openViewer() {
      expanded.value = true;
      viewer.value.showModal();
    }

    function closeViewer() {
      video.value?.pause();
      expanded.value = false;
    }

    function onKeydown(event) {
      if (event.target.closest('video') || props.slides.length < 2) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }

    function startSwipe(event) {
      touch.value = null;
      if (event.touches.length !== 1 || event.target.closest('video, .gallery-controls')) return;
      const point = event.touches[0];
      touch.value = { x: point.clientX, y: point.clientY };
    }

    function finishSwipe(event) {
      const start = touch.value;
      touch.value = null;
      if (!start || !event.changedTouches.length) return;
      const point = event.changedTouches[0];
      const dx = point.clientX - start.x;
      const dy = point.clientY - start.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    }

    return { active, alt, closeViewer, expanded, failed, finishSwipe, index, onKeydown,
      openViewer, startSwipe, step, title, touch, video, viewer };
  },
};
