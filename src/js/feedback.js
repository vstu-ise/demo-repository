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
    const errors = reactive({});
    function validate({ target, type }) {
      // The select model updates on change. Updating errors on input can
      // rerender the form before that selected value reaches Vue.
      if (!target.name || (target.name === 'topic' && type === 'input')) return;
      const empty = target.type === 'checkbox' ? !target.checked : !target.value.trim();
      errors[target.name] = empty ? ISE.labels['required_' + target.name]
        : target.validity.typeMismatch ? ISE.labels.bad_email : '';
    }
    async function submitFeedback(event) {
        const form = event.currentTarget;
        for (const target of form.elements) validate({ target });
        const invalid = [...form.elements].find(field => errors[field.name]);
        if (invalid || !form.checkValidity()) {
          invalid?.focus();
          return;
        }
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
    return { errors, validate, consentUrl: config.consentUrl, feedback, formStatus, topics, submitFeedback };
  }
  ISE.widgets.feedback = { setup: ({ lang }) => useFeedback(lang) };
})();
