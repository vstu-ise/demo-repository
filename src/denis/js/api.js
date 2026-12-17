(() => {
  const { config } = ISE;
  const { root } = ISE.navigation;
  const webLink = image => {
    if (typeof image !== 'string' || !image.trim()) return '';
    if (/^assets\/images\/[\w.-]+$/.test(image)) return root + image;
    try {
      const url = new URL(image, location.href);
      return /^(https?:)$/.test(url.protocol) ? url.href : '';
    } catch { return ''; }
  };
  function apiUrl(path) { return config.apiBase.replace(/\/$/, '') + path; }
  async function getCollection(path) {
    const response = await fetch(apiUrl(path), { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    const list = Array.isArray(data) ? data : data.results;
    if (!Array.isArray(list)) throw new Error('Invalid collection');
    return list.filter(item => item && /^[\w-]+$/.test(String(item.id ?? '')) && item.title)
      .map(item => ({ ...item, id: String(item.id), image: webLink(item.image), url: webLink(item.url) }));
  }
  async function sendFeedback(values) {
    const response = await fetch(apiUrl(config.feedbackPath), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
  }
  ISE.api = { getCollection, sendFeedback, webLink };
})();
