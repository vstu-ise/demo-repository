(() => {
  const bilingual = (ru, en) => ({ ru, en });
  const topics = [
    ['admissions', 'Поступление', 'Admissions'], ['study', 'Учёба', 'Study'],
    ['partnerships', 'Сотрудничество', 'Partnerships'], ['other', 'Другое', 'Other'],
  ].map(([id, ru, en]) => ({ id, ru, en }));
  ISE.useFeedback = function (lang, localized) {
    const { ref, reactive } = Vue;
    const { config } = ISE;
    const emptyFeedback = () => ({ name: '', email: '', topic: '', message: '', consent: false });
    const feedback = reactive(emptyFeedback()), formStatus = ref('');
    const topic = ISE.navigation.params.get('topic');
    if (topics.some(item => item.id === topic)) feedback.topic = topic;
    async function submitFeedback() {
        if (formStatus.value === 'sending') return;
        if (!feedback.name || !feedback.message || !feedback.consent) { formStatus.value = 'failed'; return; }
        if (!config.feedbackPath || !config.apiBase) {
          const subject = localized(topics.find(topic => topic.id === feedback.topic));
          const body = [feedback.name, feedback.email, '', feedback.message].join('\n');
          location.href = 'mailto:' + ISE.department.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
          formStatus.value = 'email'; return;
        }
        formStatus.value = 'sending';
        try {
          await ISE.api.sendFeedback({ ...feedback, language: lang });
          Object.assign(feedback, emptyFeedback());
          formStatus.value = 'sent';
        } catch { formStatus.value = 'failed'; }
      }
    return { consentUrl: config.consentUrl, feedback, formStatus, topics, submitFeedback };
  };
})();
