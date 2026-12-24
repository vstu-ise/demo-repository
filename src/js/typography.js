(() => {
  const nbsp = '\u00a0';
  // Keep URLs, e-mail addresses, file paths and inline code literal.
  const literals = /(`[^`\r\n]+`|\[\[[^\r\n]+?\]\]|(?:https?:\/\/|www\.|mailto:)[^\s<>"«»]+|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|(?:[a-z]:\\|[.]{0,2}\/)[^\s<>"«»]+|(?<!\p{L})(?:км\/ч|м\/с(?:²)?|Мбит\/с|Кбит\/с|МБ\/с|в\/ч|б\/у)(?!\p{L})|\b[\w.-]+(?:[/\\][\w.-]+)+\b|\b[\w.-]+\.(?:ru|com|org|net|pdf|docx?|xlsx?|html?|json|js|css)\b)/giu;
  const wordsWithYo = new Map([
    ['ученая', 'учёная'], ['ученое', 'учёное'], ['ученой', 'учёной'], ['ученого', 'учёного'],
    ['ученые', 'учёные'], ['прием', 'приём'], ['приема', 'приёма'], ['приеме', 'приёме'],
    ['расчет', 'расчёт'], ['расчета', 'расчёта'], ['отчет', 'отчёт'], ['отчета', 'отчёта'],
  ]);
  const units = /(?<=\d)[ \t]+(?=(?:₽|%|гг?\.|(?:руб\.|кг|мг|г|км|см|мм|м²|м³|м|л|Вт|кВт|ч|мин|с|лет|год[а-яё]*|курс[а-яё]*|мест[а-яё]*|бюджетн[а-яё]+)(?![\p{L}\p{N}])))/gu;
  function prose(value, lang) {
    let result = value.replace(/(?<=\S)[ \t]{2,}(?=\S)/gu, ' ')
      .replace(/(?<=\S)[ \t]+(?=[,.;:!?])/gu, '')
      .replace(/([«(\[])[ \t]+/gu, '$1')
      .replace(/[ \t]+([»)\]])/gu, '$1')
      .replace(/(?<=[\p{L}\p{N}₽%»)\]])([,;:!?])(?=\p{L})/gu, '$1 ')
      .replace(/(?<=\p{L}{3})\.(?=[А-ЯЁ][а-яё]|[A-Z][a-z])/gu, '. ')
      .replace(/!{2,}/gu, '!')
      .replace(/(?<=\d)[ \t]+(?=\d{3}(?:[^\d]|$))/gu, nbsp)
      .replace(/(?<=\d)[ \t]+(?=[₽$€£])/gu, nbsp);
    if (lang !== 'ru') return result;
    result = result
      .replace(/(?<![\p{L}\p{N}.,+\-])\d{5,}(?=[ \t\u00a0\u202f]*(?:₽|руб\.|кг|км)(?!\p{L}))/gu,
        digits => digits.replace(/\B(?=(?:\d{3})+$)/g, nbsp))
      .replace(/(?<=\d)[ 	]*(?=₽)/gu, nbsp)
      .replace(/(?<!\p{L})[А-ЯЁа-яё]+(?!\p{L})/gu, word => {
        const corrected = wordsWithYo.get(word.toLowerCase());
        if (!corrected) return word;
        if (word === word.toUpperCase()) return corrected.toUpperCase();
        if (word[0] === word[0].toUpperCase()) return corrected[0].toUpperCase() + corrected.slice(1);
        return corrected;
      })
      .replace(/"([^"\r\n]+)"/gu, (_, content) => '«' + content.trim() + '»')
      .replace(/(?<=[А-ЯЁа-яё])[ \t]*\/[ \t]*(?=[А-ЯЁа-яё])/gu, ' / ')
      .replace(/(?<=\S)[ \t]+[-–—][ \t]+(?=\S)/gu, nbsp + '— ')
      .replace(/(?<=[А-ЯЁа-яё])-(?=[А-ЯЁа-яё])/gu, '\u2011')
      .replace(/(?<=IT)-(?=[А-ЯЁа-яё])/gu, '\u2011')
      .replace(/(?<=[А-ЯЁ]\.)[ \t]*(?=[А-ЯЁ]\.)(?<!\p{L}{2}\.[ \t]*)/gu, nbsp)
      .replace(/(?<!\p{L})([А-ЯЁ]\.)[ \t]+(?=[А-ЯЁ][а-яё])/gu, '$1' + nbsp)
      .replace(/(?<=[«(])\s*(?=\S)/gu, '')
      .replace(units, nbsp)
      .replace(/(?<=\d)[ \t]+(?=(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L}))/gu, nbsp)
      .replace(/(?<![\p{L}\p{N}.‑-])([А-ЯЁа-яё]{1,2})[ \t]+(?=[«(]?[\p{L}\p{N}])/gu, '$1' + nbsp);
    return result;
  }

  function typography(value, lang) {
    return value.split(literals).map((part, index) => index % 2 ? part : prose(part, lang)).join('');
  }

  ISE.typography = typography;
  ISE.searchText = value => String(value).toLocaleLowerCase()
    .replace(/ё/gu, 'е').replace(/\u2011/gu, '-').replace(/\s+/gu, ' ').trim();

  document.addEventListener('DOMContentLoaded', () => {
    const app = document.querySelector('#app');
    if (!app) return;
    const lang = document.documentElement.lang;
    const ignored = 'script, style, code, pre, kbd, samp, textarea, input, [contenteditable]';

    function formatNode(node) {
      const parent = node.parentElement;
      if (!parent || !node.data.trim() || parent.closest(ignored)) return;
      let text = typography(node.data, lang);
      if (parent.closest('.guide--subjects')) {
        text = text.replace(/\u00ad/gu, '')
          .replace(/(?<=[\p{L}\p{N}])[-\u2010](?=[\p{L}\p{N}])/gu, '\u2011');
        if (lang === 'ru') {
          text = text.replace(/(?<![\p{L}\p{N}‑-])(без|близ|в|во|вместо|вне|внутри|вокруг|для|до|за|из|изо|из‑за|из‑под|к|ко|меж|между|на|над|надо|о|об|обо|около|от|ото|перед|по|под|подо|после|при|про|ради|с|со|сквозь|среди|у|через|и|а|но|или|либо)[ \t]+(?=[«(]?[\p{L}\p{N}])/giu, '$1' + nbsp);
        }
      }
      if (parent.matches('h1,h2,h3,h4,h5,h6') && !node.nextSibling) {
        text = text.replace(/(?<=\p{Ll}{3})\.(?=\s*$)/u, '');
      }
      if (text !== node.data) node.data = text;
    }

    function formatTree(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        formatNode(node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) formatNode(walker.currentNode);
      }
    }

    formatTree(app);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') formatNode(record.target);
        else for (const node of record.addedNodes) formatTree(node);
      }
    }).observe(app, { subtree: true, childList: true, characterData: true });
  });
})();
