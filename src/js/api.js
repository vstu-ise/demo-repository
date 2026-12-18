(() => {
  const { config } = ISE;
  const { root } = ISE.navigation;
  const webLink = image => {
    if (typeof image !== 'string' || !image.trim()) return '';
    if (/^assets\/images\/[\w.-]+$/.test(image)) return root + image;
    try {
      const url = new URL(image, new URL(config.apiBase || location.href, location.href));
      return /^(https?:)$/.test(url.protocol) ? url.href : '';
    } catch { return ''; }
  };
  function apiUrl(path) { return config.apiBase.replace(/\/$/, '') + path; }
  const paths = {
    news: 'events/articles/', events: 'events/events/', projects: 'science/projects/',
    teachers: 'department/teachers/', resources: 'education/resources/',
    documents: 'education/documents/', announcements: 'education/announcements/',
    programs: 'education/programs/', admission: 'education/admission/',
  };
  async function request(url) {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }

  // Django отдаёт список постранично, полная запись доступна по slug.
  async function records(key) {
    let url = apiUrl('/' + paths[key]);
    const rows = [];
    const visited = new Set();
    while (url) {
      if (visited.has(url) || new URL(url, location.href).origin !== new URL(config.apiBase, location.href).origin)
        throw new Error('Invalid pagination');
      visited.add(url);
      const data = await request(url);
      rows.push(...(Array.isArray(data) ? data : data.results));
      url = data.next && new URL(data.next, new URL(url, location.href)).href;
    }
    return rows;
  }

  function normalize(key, row) {
    const prefix = { events: 'event-', documents: 'doc-' }[key] || '';
    const id = prefix + (row.slug || row.id);
    const date = row.starts_at && new Date(row.starts_at);
    const zone = { timeZone: 'Europe/Volgograd' };
    return {
      id, title: row.title || row.full_name, summary: row.excerpt || row.short_description,
      body: [row.content || row.bio || row.description, row.results].filter(Boolean).join("\n\n"), position: row.position,
      degree: row.academic_degree, interests: row.interests,
      category: key === 'events' ? 'events' : row.category?.slug || row.category || 'news',
      image: webLink(row.photo || row.cover), imageAlt: row.title || row.full_name,
      url: webLink(row.file || row.url || row.demo_url || row.repository_url),
      date: row.published_at || row.created_at, demo: row.is_demo,
      eventDate: date && date.toLocaleDateString('sv-SE', zone),
      time: date && date.toLocaleTimeString(ISE.navigation.lang, { ...zone, timeStyle: 'short' }),
      venue: row.location, team: row.members?.map(member => member.full_name).join(", "),
    };
  }

  async function collection(key) {
    const list = await records(key);
    const target = ISE.navigation.params.get('id');
    const page = document.body.dataset.page;
    const detail = { news: 'article', events: 'article', teachers: 'teacher', projects: 'project' };
    const index = list.findIndex(row => normalize(key, row).id === target || String(row.id) === target);
    if (detail[key] === page && index >= 0) {
      const slug = encodeURIComponent(list[index].slug);
      list[index] = await request(apiUrl('/' + paths[key] + slug + '/'));
    }
    const items = list.map(row => normalize(key, row));
    if (detail[key] === page && index >= 0) items[index].id = target;
    return items;
  }

  async function getCollection(key) {
    if (key === 'admission') {
      const data = await request(apiUrl('/' + paths.admission));
      return [...data.sections, ...data.resources.map(item => ({ ...item, url: webLink(item.url) }))];
    }
    if (key === 'programs') {
      const programs = await records(key);
      const code = document.querySelector('[data-code]').dataset.code;
      const matches = programs.filter(row => row.code === code);
      // Без профиля и года в списке нельзя произвольно выбирать один из нескольких планов.
      if (matches.length !== 1) return [];
      return [await request(apiUrl('/' + paths.programs + encodeURIComponent(matches[0].slug) + '/'))];
    }
    const other = { news: 'events', resources: 'documents' }[key];
    if (!other) return collection(key);
    const results = await Promise.allSettled([collection(key), collection(other)]);
    if (results.every(r => r.status === 'rejected')) throw results[0].reason;
    const items = results.flatMap(r => r.value || []);
    if (results.some(r => r.status === 'rejected')) items.partial = true;
    return items;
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
