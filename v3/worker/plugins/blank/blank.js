// localization
[...document.querySelectorAll('[data-i18n]')].forEach(e => {
  e[e.dataset.i18nValue || 'textContent'] = chrome.i18n.getMessage(e.dataset.i18n);
});

const FIXED_TITLES = Object.freeze({
  'mail.google.com': 'Posteingang',
  'web.whatsapp.com': 'WhatsApp',
  'gemini.google.com': 'Google Gemini'
});
function getFixedTitle(rawUrl) {
  if (!rawUrl) {
    return '';
  }
  try {
    return FIXED_TITLES[new URL(rawUrl).hostname] || '';
  }
  catch {
    return '';
  }
}

const args = new URLSearchParams(location.search);
const fixedTitle = getFixedTitle(args.get('url'));
const tabTitle = fixedTitle || (args.get('title') || '').trim();
document.title = tabTitle ? `[z] ${tabTitle}` : chrome.i18n.getMessage('blank_header');

const SLEEP_FAVICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
  '<rect width="32" height="32" rx="7" fill="#dc2626"/>' +
  '<text x="5" y="25" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#fff">Z</text>' +
  '<text x="16" y="17" font-family="Arial,sans-serif" font-weight="900" font-size="13" fill="#fff">Z</text>' +
  '</svg>';
const link = document.createElement('link');
link.setAttribute('rel', 'icon');
link.setAttribute('type', 'image/svg+xml');
link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(SLEEP_FAVICON_SVG)}`);
document.head.appendChild(link);

chrome.runtime.onMessage.addListener(request => {
  if (request.method === 'tab-is-active') {
    window.close();
  }
});
document.addEventListener('click', () => window.close());

// A minimized or backgrounded window also sets document.hidden.
// Only close this placeholder when a different tab becomes active.
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden) {
    return;
  }
  try {
    const tab = await chrome.tabs.getCurrent();
    if (tab?.active === false) {
      window.close();
    }
  }
  catch (e) {
    console.warn('Auto Tab Discard: cannot inspect active tab', e);
  }
});
