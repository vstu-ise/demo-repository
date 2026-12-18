(() => {
  ISE.useCalendar = function (news, lang) {
    const { ref, computed } = Vue;
    const { config, formatDate } = ISE;
    const calendarMonth = ref(config.apiBase ? new Date() : new Date(2026, 11, 1));
    const selectedDay = ref(config.apiBase ? new Date().getDate() : 18);
    const weekdays = computed(() => Array.from({length:7},(_,i) => new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,5+i)))));
    const firstWeekday = computed(() => (new Date(calendarMonth.value.getFullYear(),calendarMonth.value.getMonth(),1).getDay()+6)%7);
    const days = computed(() => new Date(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth()+1, 0).getDate());
    const monthLabel = computed(() => new Intl.DateTimeFormat(lang, { month:'long', year:'numeric' }).format(calendarMonth.value));
    const dayKey = day => [calendarMonth.value.getFullYear(), String(calendarMonth.value.getMonth()+1).padStart(2,'0'), String(day).padStart(2,'0')].join('-');
    const eventDays = computed(() => new Set(news().filter(item => item.eventDate?.slice(0,7) === dayKey(1).slice(0,7)).map(item => Number(item.eventDate.slice(8)))));
    const dayEvents = computed(() => news().filter(item => item.eventDate === dayKey(selectedDay.value)));
    const dateLabel = day => formatDate(dayKey(day), lang);
    function shiftMonth(direction) {
    calendarMonth.value = new Date(calendarMonth.value.getFullYear(), calendarMonth.value.getMonth()+direction, 1);
    selectedDay.value = 1;
    }
    return { monthLabel, days, weekdays, firstWeekday, selectedDay, dateLabel, eventDays, dayEvents, shiftMonth };
  };
})();
