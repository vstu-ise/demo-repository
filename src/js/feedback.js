(() => {
  const topics = ['admissions', 'study', 'partnerships', 'other']
    .map(id => ({ id, title: ISE.labels[id] }));
  function useFeedback(lang) {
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
          const subject = ISE.labels[feedback.topic];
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
  }
  ISE.widgets.feedback = { setup: ({ lang }) => useFeedback(lang) };
})();
