(() => {
  const bilingual = (ru, en) => ({ ru, en });
  const sources = [
    ['teacher', 'Скитер Наталья Николаевна', 'Skiter Natalia Nikolaevna', false],
    ['teacher-demo', 'Алексей Иванов', 'Alexey Ivanov', true],
  ];
  const teachers = sources.map(([id, ru, en, demo]) => ({
    id, title: bilingual(ru, en), demo,
    position: demo ? bilingual('Преподаватель', 'Lecturer') : bilingual('Руководитель кафедры', 'Head of Department'),
    subjects: demo ? bilingual('Базы данных', 'Databases') : bilingual('Уточняются', 'To be confirmed'),
    interests: demo ? bilingual('Анализ данных', 'Data analysis') : bilingual('Уточняются', 'To be confirmed'),
  }));
  ISE.demo.teachers = teachers;
})();
