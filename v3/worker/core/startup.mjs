import {prefs, storage} from './prefs.mjs';

const starters = {
  ready: false,
  cache: [],
  push(c) {
    if (starters.ready) {
      return c();
    }
    starters.cache.push(c);
  }
};

const cleanupBlankTabs = async () => {
  try {
    const baseUrl = chrome.runtime.getURL('/worker/plugins/blank/blank.html');
    const tabs = await chrome.tabs.query({url: baseUrl + '*'});
    const ids = tabs.map(t => t.id).filter(id => typeof id === 'number');
    if (ids.length) {
      await chrome.tabs.remove(ids);
    }
  }
  catch (e) {
    console.warn('Auto Tab Discard: failed to clean up blank tabs on startup', e);
  }
};

const injectFixedTitleTabs = async () => {
  if (!chrome.scripting?.executeScript) {
    return;
  }
  try {
    const tabs = await chrome.tabs.query({
      url: ['*://mail.google.com/*', '*://web.whatsapp.com/*', '*://gemini.google.com/*']
    });
    await Promise.all(tabs.filter(t => typeof t.id === 'number' && !t.discarded).map(t =>
      chrome.scripting.executeScript({
        target: {tabId: t.id},
        files: ['/data/inject/fixed-title.js'],
        world: 'MAIN'
      }).catch(() => {})
    ));
  }
  catch (e) {
    console.warn('Auto Tab Discard: failed to inject fixed-title script', e);
  }
};

{
  // preference are only up-to-date on the first run. For all other needs call storage().then()
  const once = () => storage(prefs).then(ps => {
    Object.assign(prefs, ps);

    starters.ready = true;
    starters.cache.forEach(c => c());
    starters.cache.length = 0;
  });

  chrome.runtime.onStartup.addListener(() => {
    once();
    cleanupBlankTabs();
  });
  chrome.runtime.onInstalled.addListener(() => {
    once();
    injectFixedTitleTabs();
  });
}

export {starters, cleanupBlankTabs, injectFixedTitleTabs};
