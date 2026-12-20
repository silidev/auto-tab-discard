import {prefs, storage} from './prefs.mjs';
import {log} from './utils.mjs';
import {overlay} from './favicon.mjs';
import {getFixedTitle} from './fixed-titles.mjs';

// this list keeps ids of the tabs that are in progress of being discarded
const inprogress = new Set();

const deactivateTab = async (tab, prefs) => {
  if (prefs['./plugins/blank/core.js'] && tab.url?.startsWith('http')) {
    const win = await chrome.windows.get(tab.windowId);
    if (win?.type === 'normal') {
      const args = new URLSearchParams();
      args.set('title', tab.title || '');
      args.set('favicon', tab.favIconUrl || '');
      args.set('url', tab.url || '');
      const created = await chrome.tabs.create({
        openerTabId: tab.id,
        windowId: tab.windowId,
        url: '/worker/plugins/blank/blank.html?' + args.toString(),
        index: tab.index,
        active: false
      });
      await chrome.tabs.update(created.id, {active: true});
      return true;
    }
    log('cannot create blank placeholder in non-normal window', tab);
  }

  const tabs = await chrome.tabs.query({windowId: tab.windowId});
  const otab = tabs
    .filter(t => t.id !== tab.id && t.discarded === false && t.highlighted === false &&
      t.status !== 'unloaded' && inprogress.has(t.id) === false)
    .sort((a, b) => Math.abs(a.index - tab.index) - Math.abs(b.index - tab.index))
    .shift();

  if (otab) {
    await chrome.tabs.update(otab.id, {active: true});
    return true;
  }
  log('tab is active and cannot be deactivated', tab);
  return false;
};

const discard = tab => {
  if (inprogress.has(tab.id)) {
    return;
  }

  // https://github.com/rNeomy/auto-tab-discard/issues/248
  inprogress.add(tab.id);
  setTimeout(() => inprogress.delete(tab.id), 2000);

  if (tab.discarded) {
    log('already discarded', tab);
    return;
  }
  return storage(prefs).then(async prefs => {
    if (discard.count > prefs['simultaneous-jobs'] && discard.time + 5000 < Date.now()) {
      discard.count = 0;
    }
    if (discard.count > prefs['simultaneous-jobs']) {
      log('discarding queue for', tab.id, tab.url);
      discard.tabs.push(tab);
      return;
    }
    if (tab.active) {
      if (!prefs['discard-active']) {
        log('tab is active', tab);
        inprogress.delete(tab.id);
        return;
      }
      try {
        const deactivated = await deactivateTab(tab, prefs);
        if (!deactivated) {
          inprogress.delete(tab.id);
          return;
        }
      }
      catch (e) {
        log('failed to deactivate active tab', e);
        inprogress.delete(tab.id);
        return;
      }
    }

    return new Promise(resolve => {
      discard.count += 1;
      discard.time = Date.now();
      const next = () => {
        discard.perform(tab);

        discard.count -= 1;
        if (discard.tabs.length) {
          const tab = discard.tabs.shift();
          inprogress.delete(tab.id);
          discard(tab);
        }
        resolve();
      };
      // prepend a symbol to the tab title (e.g. 💤), so that discarded tabs can
      // be recognized at a glance. This step is kept separate from the favicon:
      // it only targets the top frame and is bounded by a timeout, so neither
      // slow sub-frames nor favicon failures can prevent the title from being
      // updated. On timeout the discarding still proceeds. There is no way to
      // mark tabs that are discarded by Firefox itself or restored lazily from
      // a session since they have no live DOM to modify
      const title = prefs.prepends ? Promise.race([
        new Promise(resolve => setTimeout(resolve, 1000)),
        chrome.scripting.executeScript({
          target: {
            tabId: tab.id
          },
          func: (symbol, t, fixed) => {
            window.stop();
            const title = fixed || document.title || t || location.href || '';
            if (title.startsWith(symbol) === false) {
              document.title = symbol + ' ' + title;
            }
          },
          args: [prefs.prepends, tab.title, getFixedTitle(tab.url)]
        })
      ]).catch(e => log('title change failed', e.message)) : Promise.resolve();

      title.then(() => {
        // replace the favicon with a dimmed version that has a gray dot.
        // The icon is rendered in the background which is not restricted by
        // the page's CORS (see core/favicon.mjs), then a tiny script swaps
        // the icon link elements. If the icon cannot be obtained for any
        // reason, the original favicon stays untouched

        const go = prefs.favicon ? chrome.tabs.get(tab.id).then(t => overlay(t.favIconUrl || '')).then(dataUrl => {
          return chrome.scripting.executeScript({
            target: {
              tabId: tab.id
            },
            func: href => {
              [...document.querySelectorAll('link[rel*="icon"]')].forEach(link => link.remove());

              document.querySelector('head').appendChild(Object.assign(document.createElement('link'), {
                rel: 'icon',
                type: 'image/png',
                href
              }));
            },
            args: [dataUrl]
          });
        }).then(() => {
          log('favicon overlay applied');
          // wait for favicon to get applied
          return new Promise(resolve => setTimeout(resolve, 1000));
        }) : Promise.resolve();

        // do not wait longer than 3 seconds for the icon; in case of any
        // failure, the tab is discarded with its original favicon
        const painting = Promise.race([
          new Promise(resolve => setTimeout(resolve, 3000)),
          go
        ]).then(() => next('one'), e => {
          log('favicon overlay skipped', e.message || e);
          next('one');
        });
        go.catch(() => {}); // the unobserved promise is not ours to handle
        return painting;
      });
    });
  });
};
discard.tabs = [];
discard.count = 0;
discard.perform = tab => {
  try {
    log('discarding', tab.id, tab.title, tab.url);
    chrome.tabs.discard(tab.id).catch(e => {});
  }
  catch (e) {
    log('discarding failed', e);
  }
};

export {discard, inprogress};
