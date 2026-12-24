(() => {
  const { config } = ISE;
  const { root } = ISE.navigation;
  const webLink = image => {
    if (typeof image !== 'string' || !image.trim()) return '';
    const localImage = image.match(/^(?:\.\.?\/)*(assets\/images\/[\w.-]+)$/);
    if (localImage) return root + localImage[1];
    try {
      const url = new URL(image, new URL(config.apiBase || location.href, location.href));
      return /^(https?:)$/.test(url.protocol) ? url.href : '';
    } catch { return ''; }
  };

  function teacherPhoto(image, gender) {
    const code = text(gender?.value || gender?.code || gender).toLowerCase();
    const female = ['f', 'w', 'female', 'woman', 'ж', 'женский', 'женщина'].includes(code);
    return webLink(image) || webLink(female
      ? 'assets/images/default-teacher-photo_w.jpg'
      : 'assets/images/default-teacher-photo_m.jpg');
  }

  function fallbackTeacherPhoto(event, gender) {
    const img = event.currentTarget;
    const fallback = new URL(teacherPhoto(null, gender), location.href).href;
    if (img.src !== fallback) img.src = fallback;
  }

  function defaultCover(type, item) {
    const images = {
      news: 'default-oblozhka-novosti.jpg',
      events: 'default-oblozhka-meropriyatie.jpg',
      contests: 'default-oblozhka-konkurs.jpg',
      'student-projects': 'default-oblozhka-proekt.jpg',
    };
    const category = type === 'project' ? 'student-projects' : item.categorySlug || item.category;
    const isEvent = item.category === 'events' || Boolean(item.eventDate) || String(item.id).startsWith('event-');
    const key = isEvent && category === 'news' ? 'events' : category;
    const filename = Object.hasOwn(images, key) ? images[key] :
      isEvent ? images.events : 'default-oblozhka-drugoe.jpg';
    return webLink('assets/images/' + filename);
  }
  function mediaUrl(value) {
    const path = typeof value === 'string' ? value.trim() : value?.url;
    if (typeof path !== 'string' || !path.trim()) return '';
    return webLink(path.startsWith('media/') ? '/' + path : path);
  }

  function vkEmbedUrl(url) {
    if (url.protocol !== 'https:' || !['vkvideo.ru', 'vk.com', 'vk.ru'].includes(url.host)) return '';
    const match = url.pathname.match(/^\/video(-?\d+)_(\d+)\/?$/);
    const isEmbed = url.pathname === '/video_ext.php';
    const oid = match?.[1] || (isEmbed && url.searchParams.get('oid'));
    const id = match?.[2] || (isEmbed && url.searchParams.get('id'));
    if (!/^-?\d+$/.test(oid) || !/^\d+$/.test(id)) return '';
    const params = new URLSearchParams({ oid, id });
    const hash = url.searchParams.get('hash');
    if (hash && /^[\w-]+$/.test(hash)) params.set('hash', hash);
    return 'https://vkvideo.ru/video_ext.php?' + params;
  }

  function publicationMedia(item) {
    const slides = new Map();
    function add(type, value, caption, poster) {
      const src = mediaUrl(value);
      if (!src) return;
      const url = new URL(src, location.href);
      const key = url.href;
      const embed = vkEmbedUrl(url);
      if (embed) type = 'video';
      if (/\.(mp4|m4v|webm|ogv|ogg|mov)$/i.test(new URL(key).pathname)) type = 'video';
      const existing = slides.get(key);
      if (existing) {
        if (type === 'video') {
          existing.type = 'video';
          existing.poster ||= mediaUrl(poster);
        }
        if (caption && !existing.alt) existing.alt = caption;
        return;
      }
      slides.set(key, { type, src, embed, alt: caption, poster: mediaUrl(poster) });
    }

    add('image', item.image);
    const entries = [...list(item.media), ...list(item.photos)];
    entries.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const entry of entries) {
      if (typeof entry === 'string') {
        add('image', entry);
        continue;
      }
      const caption = field(entry, 'caption') || field(entry, 'alt');
      const file = entry.file || entry.file_url || entry.url;
      const mediaType = String(entry.type || entry.kind || '').toLowerCase();
      const mimeType = String(entry.mime_type || entry.content_type || entry.file?.mime_type || '').toLowerCase();
      const isVideo = mediaType === 'video' || mediaType.startsWith('video/') || mimeType.startsWith('video/');
      const video = entry.video_url || entry.video || (isVideo && file);
      const photo = entry.image || entry.photo;
      if (photo) add('image', photo, caption);
      if (video) add('video', video, caption, entry.poster || photo);
      else if (file) add('image', file, caption, entry.poster || photo);
    }
    return [...slides.values()];
  }
  function apiUrl(path) { return config.apiBase.replace(/\/$/, '') + path; }
  const paths = {
    newsCategories: 'events/categories/', categories: 'science/categories/', catalog: 'education/programs/',
    news: 'events/articles/', events: 'events/events/', projects: 'science/projects/',
    teachers: 'department/teachers/', resources: 'education/resources/',
    announcements: 'education/announcements/', documents: 'education/documents/',
    programs: 'education/programs/', admission: 'education/admission/',
  };
  async function request(url, options = {}) {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000), ...options });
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
      const page = data?.[key] ?? data?.results ?? data?.data ?? data;
      const items = Array.isArray(page) ? page : page?.results ?? page?.items;
      if (!Array.isArray(items)) throw new Error('Invalid collection: ' + key);
      rows.push(...items.filter(Boolean));
      const next = page.next || data.next;
      url = next && new URL(next, new URL(url, location.href)).href;
    }
    return rows;
  }

  // Поддерживаем и обычные строки Django, и локализованные значения.
  function text(value) {
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number') return String(value);
    return textValue(value?.[ISE.navigation.lang]) || textValue(value?.ru) || textValue(value?.en);
  }
  function textValue(value) {
    return typeof value === 'string' ? value.trim() : '';
  }
  function field(row, name) {
    return text(row?.[name + '_' + ISE.navigation.lang]) || text(row?.[name]) ||
      text(row?.[name + '_ru']) || text(row?.[name + '_en']);
  }
  function list(value) {
    return Array.isArray(value) ? value.filter(v => v != null) :
      Array.isArray(value?.results) ? list(value.results) : value == null ? [] : [value];
  }
  function names(value) {
    return list(value).map(v => field(v, 'title') || field(v, 'name') || text(v)).filter(Boolean);
  }
  function projectDate(row) {
    const format = value => {
      const raw = text(value);
      if (/^\d{4}$/.test(raw)) return raw;
      if (!/^\d{4}-\d\d-\d\d/.test(raw)) return '';
      return ISE.formatDate ? ISE.formatDate(raw, ISE.navigation.lang) : raw;
    };
    const period = [row.start_date || row.started_at, row.end_date || row.finished_at].map(format).filter(Boolean);
    return format(row.project_date) || [...new Set(period)].join(' – ') || format(row.project_year || row.year);
  }
  function admissionRows(data) {
    const groups = data?.sections != null || data?.resources != null
      ? [...list(data.sections), ...list(data.resources)] : list(data);
    return groups.map(item => ({
      title: field(item, 'title') || field(item, 'name'),
      text: field(item, 'content') || field(item, 'description') || text(item),
      url: webLink(item?.file || item?.url),
    })).filter(item => item.title || item.text || item.url);
  }

  function studentDocument(row) {
    // Django может прислать путь в хранилище или готовую ссылку.
    const file = row.file?.url || row.file;
    let path = file;
    if (typeof file === 'string') {
      if (file.startsWith('education/documents/')) path = '/media/' + file;
      if (file.startsWith('media/')) path = '/' + file;
    }
    const label = ISE.labels['document_' + row.category];
    const display = field(row, 'category_display');
    return {
      id: row.id, title: field(row, 'title'), url: webLink(path),
      categoryName: ISE.navigation.lang === 'en' ? label || display : display || label,
    };
  }

  function announcement(row, index) {
    const file = row.file || row.attachment;
    const url = webLink(file?.url || file || row.file_url || row.url || row.link);
    const title = field(row, 'title') || field(row, 'name') || field(row, 'heading');
    const body = field(row, 'content') || field(row, 'text') || field(row, 'body') ||
      field(row, 'message') || field(row, 'description') || field(row, 'short_description') || field(row, 'excerpt');
    return {
      id: row.id ?? row.slug ?? index, title, body, url,
      date: row.published_at || row.publish_date || row.date || row.created_at,
    };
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
      gender: row.gender || row.sex || row.gender_display,
      category: key === 'events' && row.category?.slug !== 'contests' ? 'events' : row.category?.slug || (key === 'projects' ? '' : 'news'),
      categorySlug: row.category?.slug, categoryName: row.category?.name, startsAt: row.starts_at, endsAt: row.ends_at,
      image: mediaUrl(row.photo || row.cover), imageAlt: row.title || row.full_name,
      media: row.media, photos: row.photos,
      projectCategoryName: row.project_category?.name,
      relatedProjectSlug: row.related_project?.slug || '',
      url: webLink(row.file || row.url || row.demo_url || row.repository_url),
      date: row.published_at || row.created_at, demo: row.is_demo,
      eventDate: date && date.toLocaleDateString('sv-SE', zone),
      time: date && date.toLocaleTimeString(ISE.navigation.lang, { ...zone, timeStyle: 'short' }),
      venue: row.location, team: row.members?.map(member => member.full_name).join(", "),
      ...(key === 'projects' && {
        title: field(row, 'title'), summary: field(row, 'excerpt') || field(row, 'short_description'),
        body: [field(row, 'content') || field(row, 'description'), field(row, 'results')].filter(Boolean).join("\n\n"),
        categoryName: field(row.category, 'name'),
        technology: names(row.technologies || row.technology || row.tech_stack).join(', '),
        projectDate: projectDate(row),
      }),
    };
  }

  async function collection(key) {
    const list = await records(key);
    const target = ISE.navigation.params.get('id');
    const page = document.body.dataset.page;
    const detail = { news: 'article', events: 'article', teachers: 'teacher', projects: 'project' };
    const index = detail[key] === page && target
      ? list.findIndex(row => normalize(key, row).id === target || String(row.id) === target) : -1;
    if (index >= 0) {
      const slug = encodeURIComponent(list[index].slug);
      const full = await request(apiUrl('/' + paths[key] + slug + '/'));
      list[index] = { ...list[index], ...full };
    }
    const items = list.map(row => normalize(key, row));
    if (index >= 0) items[index].id = target;
    return items;
  }

  async function getCollection(key, { preview = true } = {}) {
    const { params } = ISE.navigation;
    const token = params.get('preview_token');
    const id = params.get('id');
    const page = document.body.dataset.page;
    if (preview && token && id && ((page === 'article' && key === 'news') ||
      (page === 'project' && key === 'projects'))) {
      const isEvent = page === 'article' && id.startsWith('event-');
      const resource = isEvent ? 'events' : key;
      const slug = isEvent ? id.slice('event-'.length) : id;
      if (!/^[\p{L}\p{N}_-]+$/u.test(slug)) return [];
      const query = new URLSearchParams({ preview_token: token });
      const row = await request(apiUrl('/' + paths[resource] + encodeURIComponent(slug) + '/?' + query),
        { cache: 'no-store' });
      return [{ ...normalize(resource, row), id }];
    }

    if (key === 'newsCategories' || key === 'categories' || key === 'catalog') return records(key);
    if (key === 'documents') {
      const rows = await records(key);
      // Стабильная сортировка сохраняет порядок API при равных значениях.
      return rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(studentDocument);
    }
    if (key === 'announcements') {
      const rows = await records(key);
      return rows.map(announcement).filter(item => item.title || item.body || item.url);
    }
    if (key === 'partners') {
      const info = await request(apiUrl('/site/info/'));
      return list(info.partners).map(item => ({ ...item, logo: webLink(item.logo), url: webLink(item.url) }));
    }
    if (key === 'admission') {
      const data = await request(apiUrl('/' + paths.admission));
      return admissionRows(data);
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
  async function getTeacherProfile(slug) {
    const row = await request(apiUrl('/' + paths.teachers + encodeURIComponent(slug) + '/'));
    return normalize('teachers', row);
  }
  async function sendFeedback(values) {
    const response = await fetch(apiUrl(config.feedbackPath), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
  }
  ISE.api = { text, field, list, names, defaultCover, publicationMedia, getCollection, getTeacherProfile, fallbackTeacherPhoto, sendFeedback, webLink, teacherPhoto };
})();
