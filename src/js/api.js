(() => {
  const { config } = ISE;
  const { root } = ISE.navigation;
  const webLink = image => {
    if (typeof image !== 'string' || !image.trim()) return '';
    const localImage = image.match(/^(?:\.\.\/)*(assets\/images\/[\w.-]+)$/);
    if (localImage) return root + localImage[1];
    try {
      const url = new URL(image, new URL(config.apiBase || location.href, location.href));
      return /^(https?:)$/.test(url.protocol) ? url.href : '';
    } catch { return ''; }
  };

  const teacherPhoto = image =>
  webLink(image) || webLink('assets/images/default-teacher-photo_m.jpg');

  function defaultCover(type, item) {
    const images = {
      events: 'default-oblozhka-meropriyatie.jpg',
      contests: 'default-oblozhka-konkurs.jpg',
      'student-projects': 'default-oblozhka-proekt.jpg',
    };
    const category = type === 'project' ? 'student-projects' : item.categorySlug || item.category;
    const isEvent = item.category === 'events' || Boolean(item.eventDate) || String(item.id).startsWith('event-');
    const filename = Object.hasOwn(images, category)
      ? images[category]
      : isEvent ? images.events : 'default-oblozhka-drugoe.jpg';
    return webLink('assets/images/' + filename);
  }
  function publicationMedia(item) {
    const attachments = Array.isArray(item.media) ? item.media : [];
    const photos = Array.isArray(item.photos) ? item.photos : [];
    const candidates = [
      { type: 'image', url: item.image },
      ...attachments,
      ...photos.map(url => ({ type: 'image', url })),
    ];
    const slides = new Map();
    for (const entry of candidates) {
      if (entry?.type !== 'image' && entry?.type !== 'video') continue;
      const src = webLink(entry.url);
      if (!src || slides.has(src)) continue;
      slides.set(src, { type: entry.type, src, poster: webLink(entry.poster), alt: entry.alt });
    }
    return [...slides.values()];
  }
  function apiUrl(path) { return config.apiBase.replace(/\/$/, '') + path; }
  const paths = {
    newsCategories: 'events/categories/', categories: 'science/categories/', catalog: 'education/programs/',
    news: 'events/articles/', events: 'events/events/', projects: 'science/projects/',
    teachers: 'department/teachers/', resources: 'education/resources/',
    announcements: 'education/announcements/',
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
    const prefix = key === 'events' ? 'event-' : '';
    const id = prefix + (row.slug || row.id);
    const date = row.starts_at && new Date(row.starts_at);
    const zone = { timeZone: 'Europe/Volgograd' };
    return {
      id, title: row.title || row.full_name, summary: row.excerpt || row.short_description,
      body: [row.content || row.bio || row.description, row.results].filter(Boolean).join("\n\n"), position: row.position,
      email: row.email?.trim(),
      disciplines: [...new Set((row.disciplines || []).map(course => course.title).filter(Boolean))],
      degree: row.academic_degree, interests: row.interests,
      category: key === 'events' && row.category?.slug !== 'contests' ? 'events' : row.category?.slug || 'news',
      categorySlug: row.category?.slug, categoryName: row.category?.name, startsAt: row.starts_at, endsAt: row.ends_at,
      image: webLink(row.photo || row.cover), imageAlt: row.title || row.full_name,
      media: row.media, photos: row.photos,
      projectCategoryName: row.project_category?.name,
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
    if (key === 'newsCategories' || key === 'categories' || key === 'catalog') return records(key);
    if (key === 'partners') {
      const info = await request(apiUrl('/site/info/'));
      return info.partners.map(item => ({ ...item, logo: webLink(item.logo), url: webLink(item.url) }));
    }
    if (key === 'admission') {
      const data = await request(apiUrl('/' + paths.admission));
      return [...data.sections, ...data.resources.map(item => ({ ...item, url: webLink(item.url) }))];
    }
    if (key === 'programs') {
      const slug = ISE.navigation.params.get('slug');
      if (document.body.dataset.page === 'program-detail') {
        if (!slug || !/^[\p{L}\p{N}_-]+$/u.test(slug)) return [];
        return [await request(apiUrl('/' + paths.programs + encodeURIComponent(slug) + '/'))];
      }
      const programs = await records(key);
      const code = document.querySelector('[data-code]').dataset.code;
      const matches = programs.filter(row => row.code === code);
      // Если код повторяется, конкретный план открывается из каталога по slug.
      if (matches.length !== 1) return [];
      return [await request(apiUrl('/' + paths.programs + encodeURIComponent(matches[0].slug) + '/'))];
    }
    const other = { news: 'events' }[key];
    if (!other) return collection(key);
    const results = await Promise.allSettled([collection(key), collection(other)]);
    if (results.every(r => r.status === 'rejected')) throw results[0].reason;
    const items = results.flatMap(r => r.value || []);
    if (results.some(r => r.status === 'rejected')) items.partial = true;
    return items;
  }
  async function getTeacherEmail(slug) {
    const row = await request(apiUrl('/' + paths.teachers + encodeURIComponent(slug) + '/'));
    return row.email?.trim() || '';
  }
  async function sendFeedback(values) {
    const response = await fetch(apiUrl(config.feedbackPath), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
  }
  ISE.api = { defaultCover, publicationMedia, getCollection, getTeacherEmail, sendFeedback, webLink, teacherPhoto };
})();
