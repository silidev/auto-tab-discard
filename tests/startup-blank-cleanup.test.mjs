import {test} from 'node:test';
import assert from 'node:assert/strict';

function setupChromeMock({
  blankTabs = [],
  removeError = null
} = {}) {
  const listeners = {
    onStartup: [],
    onInstalled: []
  };
  const calls = {
    queries: [],
    removed: []
  };

  globalThis.chrome = {
    runtime: {
      lastError: null,
      getURL: p => `chrome-extension://cgkigoccdmpmbhnhobappdbebohakgpk${p}`,
      onStartup: {
        addListener: fn => listeners.onStartup.push(fn)
      },
      onInstalled: {
        addListener: fn => listeners.onInstalled.push(fn)
      }
    },
    storage: {
      managed: {get: (prefs, cb) => cb(prefs)},
      local: {get: (prefs, cb) => cb(prefs)},
      session: {get: (prefs, cb) => cb(prefs)},
      onChanged: {addListener: () => {}}
    },
    tabs: {
      query: async q => {
        calls.queries.push(q);
        return blankTabs;
      },
      remove: async ids => {
        if (removeError) {
          throw removeError;
        }
        calls.removed.push(ids);
      }
    }
  };

  return {listeners, calls};
}

let importCounter = 0;
async function loadStartupModule() {
  importCounter += 1;
  return import(`../v3/worker/core/startup.mjs?t=${importCounter}`);
}

test('onStartup removes leftover blank.html tabs from previous session', async () => {
  const {listeners, calls} = setupChromeMock({
    blankTabs: [
      {id: 101, url: 'chrome-extension://cgkigoccdmpmbhnhobappdbebohakgpk/worker/plugins/blank/blank.html?title=Gmail'},
      {id: 202, url: 'chrome-extension://cgkigoccdmpmbhnhobappdbebohakgpk/worker/plugins/blank/blank.html'}
    ]
  });

  await loadStartupModule();
  assert.equal(listeners.onStartup.length, 1);

  listeners.onStartup[0]();
  await new Promise(resolve => setTimeout(resolve, 20));

  assert.deepEqual(calls.queries, [
    {url: 'chrome-extension://cgkigoccdmpmbhnhobappdbebohakgpk/worker/plugins/blank/blank.html*'}
  ]);
  assert.deepEqual(calls.removed, [[101, 202]]);
});

test('onStartup does not call tabs.remove when no blank.html tabs exist', async () => {
  const {listeners, calls} = setupChromeMock({blankTabs: []});

  await loadStartupModule();
  listeners.onStartup[0]();
  await new Promise(resolve => setTimeout(resolve, 20));

  assert.deepEqual(calls.queries, [
    {url: 'chrome-extension://cgkigoccdmpmbhnhobappdbebohakgpk/worker/plugins/blank/blank.html*'}
  ]);
  assert.deepEqual(calls.removed, []);
});

test('onInstalled does not close existing blank.html tabs', async () => {
  const {listeners, calls} = setupChromeMock({
    blankTabs: [{id: 101}]
  });

  await loadStartupModule();
  assert.equal(listeners.onInstalled.length, 1);

  listeners.onInstalled[0]();
  await new Promise(resolve => setTimeout(resolve, 20));

  assert.deepEqual(calls.queries, []);
  assert.deepEqual(calls.removed, []);
});

test('cleanupBlankTabs handles tabs.remove failures gracefully', async () => {
  setupChromeMock({
    blankTabs: [{id: 101}],
    removeError: new Error('No tab with id: 101')
  });

  const {cleanupBlankTabs} = await loadStartupModule();
  await assert.doesNotReject(() => cleanupBlankTabs());
});
