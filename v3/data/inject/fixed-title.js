(() => {
  if (globalThis.__atdFixedTitleActive) {
    return;
  }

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
  globalThis.__atdFixedTitleActive = true;

  const isSleepTitle = title => SLEEP_PREFIXES.some(prefix => title.startsWith(prefix));
  const titleDescriptor = typeof Document === 'function'
    ? Object.getOwnPropertyDescriptor(Document.prototype, 'title')
    : null;

  const getRawTitle = () => (titleDescriptor?.get ? titleDescriptor.get.call(document) : document.title) || '';
  const setRawTitle = value => {
    if (titleDescriptor?.set) {
      titleDescriptor.set.call(document, value);
    }
    else {
      document.title = value;
    }
  };

  if (titleDescriptor?.configurable && titleDescriptor.set) {
    Object.defineProperty(Document.prototype, 'title', {
      configurable: true,
      enumerable: titleDescriptor.enumerable ?? true,
      get() {
        return getRawTitle();
      },
      set(value) {
        const next = String(value ?? '');
        setRawTitle(isSleepTitle(next) ? next : target);
      }
    });
  }

  let titleObserver = null;
  let observedTitleEl = null;
  let headObserver = null;

  const apply = () => {
    const current = getRawTitle();
    if (current === target || isSleepTitle(current)) {
      return;
    }
    setRawTitle(target);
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
