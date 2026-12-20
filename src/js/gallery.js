ISE.PhotoGallery = {
  template: '#gallery-template',
  props: { item: Object },
  setup({ item }) {
    const photos = [...new Set([item.image, ...(item.photos || [])].map(ISE.api.webLink).filter(Boolean))];
    const index = Vue.ref(0);
    const touch = Vue.ref(0);
    const alt = ISE.translation(item.imageAlt || item.title, ISE.navigation.lang);
    function step(delta) {
      index.value = (index.value + delta + photos.length) % photos.length;
    }
    function swipe(event) {
      const dx = event.changedTouches[0].clientX - touch.value;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    }
    return { photos, index, alt, step, swipe, touch };
  },
};
