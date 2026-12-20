const FIXED_TITLES = Object.freeze({
  'mail.google.com': 'Posteingang',
  'web.whatsapp.com': 'WhatsApp',
  'gemini.google.com': 'Google Gemini'
});

const getFixedTitle = rawUrl => {
  if (!rawUrl) {
    return '';
  }
  try {
    return FIXED_TITLES[new URL(rawUrl).hostname] || '';
  }
  catch {
    return '';
  }
};

export {FIXED_TITLES, getFixedTitle};
