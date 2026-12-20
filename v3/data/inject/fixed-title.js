(() => {
  const FIXED_TITLES = Object.freeze({
    'mail.google.com': 'Posteingang',
    'web.whatsapp.com': 'WhatsApp',
    'gemini.google.com': 'Google Gemini'
  });

  const SLEEP_PREFIXES = ['[z] ', '\u{1F4A4} '];
  const target = FIXED_TITLES[location.hostname];
  if (!target) {
    return;
  }

  let titleObserver = null;
  let observedTitleEl = null;
  let headObserver = null;

  const isSleepTitle = title => SLEEP_PREFIXES.some(prefix => title.startsWith(prefix));

  const apply = () => {
    const current = document.title || '';
    if (current === target || isSleepTitle(current)) {
      return;
    }
    document.title = target;
  };

  const watchTitleElement = () => {
    const titleEl = document.querySelector('title');
    if (titleEl === observedTitleEl) {
      return;
    }
    if (titleObserver) {
      titleObserver.disconnect();
      titleObserver = null;
    }
    observedTitleEl = titleEl;
    if (!titleEl) {
      return;
    }
    titleObserver = new MutationObserver(() => apply());
    titleObserver.observe(titleEl, {
      childList: true,
      characterData: true,
      subtree: true
    });
  };

  const watchHead = () => {
    if (headObserver || !document.head) {
      return;
    }
    headObserver = new MutationObserver(() => {
      watchTitleElement();
      apply();
    });
    headObserver.observe(document.head, {childList: true});
    watchTitleElement();
  };

  apply();
  if (document.head) {
    watchHead();
  }
  else {
    document.addEventListener('DOMContentLoaded', () => {
      watchHead();
      apply();
    }, {once: true});
    const docObserver = new MutationObserver(() => {
      if (document.head) {
        docObserver.disconnect();
        watchHead();
        apply();
      }
    });
    if (document.documentElement) {
      docObserver.observe(document.documentElement, {childList: true});
    }
  }
})();
