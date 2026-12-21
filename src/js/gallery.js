ISE.PhotoGallery = {
  template: '#gallery-template',
  props: { item: Object, slides: Array },
  setup({ item, slides }) {
    const { computed, ref } = Vue;
    const index = ref(0);
    const video = ref(null);
    const touchStartX = ref(null);
    const lang = ISE.navigation.lang;
    const title = ISE.translation(item.title, lang);
    const active = computed(() => slides[index.value]);
    const alt = computed(() => ISE.translation(active.value.alt || item.imageAlt || title, lang));

    function step(delta) {
      if (slides.length < 2) return;
      video.value?.pause();
      index.value = (index.value + delta + slides.length) % slides.length;
    }

    function onKeydown(event) {
      if (event.target.closest('video, dialog')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (slides.length < 2) return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }

    function startSwipe(event) {
      touchStartX.value = event.target.closest('video, dialog') ? null : event.touches[0].clientX;
    }

    function finishSwipe(event) {
      if (touchStartX.value === null) return;
      const distance = event.changedTouches[0].clientX - touchStartX.value;
      touchStartX.value = null;
      if (Math.abs(distance) > 40) step(distance < 0 ? 1 : -1);
    }

    return { active, alt, finishSwipe, index, onKeydown, startSwipe, step, title, video };
  },
};
