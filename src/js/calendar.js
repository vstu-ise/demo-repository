(() => {
  ISE.useCalendar = function (news, lang) {
    const { ref, computed } = Vue;
    const { config, formatDate } = ISE;
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Volgograd' });
    const initial = config.apiBase ? new Date(today + 'T12:00:00') : new Date(2026, 11, 18);
    const calendarMonth = ref(initial);
    const selectedDay = ref(initial.getDate());
    const weekdays = computed(() => Array.from({length:7},(_,i) => new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,5+i)))));
    const firstWeekday = computed(() => (new Date(calendarMonth.value.getFullYear(),calendarMonth.value.getMonth(),1).getDay()+6)%7);
    const days = computed(() => new Date(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth()+1, 0).getDate());
    const monthLabel = computed(() => new Intl.DateTimeFormat(lang, { month:'long', year:'numeric' }).format(calendarMonth.value).replace(/\s+г\.$/u, ''));
    const dayKey = day => [calendarMonth.value.getFullYear(), String(calendarMonth.value.getMonth()+1).padStart(2,'0'), String(day).padStart(2,'0')].join('-');
    // Для многодневного события отмечаем все дни текущего месяца по времени Волгограда.
    const eventsByDay = computed(() => {
      const result = new Map();
      for (const item of news()) {
        if (!item.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(item.eventDate)) continue;
        const end = item.endsAt && new Date(item.endsAt);
        const last = end && Number.isFinite(end.getTime())
          ? end.toLocaleDateString('sv-SE', { timeZone: 'Europe/Volgograd' }) : item.eventDate;
        if (item.eventDate > dayKey(days.value) || (last < dayKey(1) && item.eventDate < dayKey(1))) continue;
        for (let day = 1; day <= days.value; day++) {
          const key = dayKey(day);
          if (key !== item.eventDate && (key < item.eventDate || key > last)) continue;
          if (!result.has(day)) result.set(day, []);
          result.get(day).push(item);
        }
      }
      return result;
    });
    const dayEvents = computed(() => eventsByDay.value.get(selectedDay.value) || []);
    const dateLabel = day => formatDate(dayKey(day), lang);
    function shiftMonth(direction) {
    calendarMonth.value = new Date(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth()+direction, 1);
    selectedDay.value = 1;
    }
    const defaultEventCover = ISE.api.webLink('assets/images/default-oblozhka-meropriyatie.jpg');
    const eventCover = event => ISE.api.webLink(event.image) || defaultEventCover;
    return { monthLabel, days, weekdays, firstWeekday, selectedDay, dayKey, dateLabel, eventDays: eventsByDay, dayEvents, shiftMonth, eventCover };
  };
})();
