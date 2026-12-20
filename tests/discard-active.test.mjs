import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const watchSource = fs.readFileSync(path.join(__dirname, '../v3/data/inject/watch.js'), 'utf8');

function setupChromeMock({
  storageValues = {},
  windowTabs = [],
  windowType = 'normal'
} = {}) {
  const calls = {
    updated: [],
    created: [],
    discarded: []
  };

  globalThis.chrome = {
    runtime: {lastError: null},
    storage: {
      managed: {
        get: (prefs, cb) => cb(prefs)
      },
      local: {
        get: (prefs, cb) => cb({...prefs, ...storageValues})
      },
      session: {
        get: (prefs, cb) => cb(prefs)
      },
      onChanged: {
        addListener: () => {}
      }
    },
    tabs: {
      query: async () => windowTabs,
      update: async (id, props) => {
        calls.updated.push({id, props});
        return {id, ...props};
      },
      create: async props => {
        calls.created.push(props);
        return {id: 999, ...props};
      },
      discard: async id => {
        calls.discarded.push(id);
      },
      get: async id => ({id, favIconUrl: ''})
    },
    windows: {
      get: async () => ({type: windowType})
    },
    scripting: {
      executeScript: async () => []
    }
  };

  return calls;
}

test('discard.mjs skips active tab when discard-active is false', async () => {
  const calls = setupChromeMock({
    storageValues: {'discard-active': false, prepends: '', favicon: false}
  });
  const {discard} = await import(`../v3/worker/core/discard.mjs?case=1&t=${Date.now()}`);
  await discard({id: 1, windowId: 10, index: 0, active: true, discarded: false, url: 'https://example.com'});
  assert.equal(calls.updated.length, 0);
  assert.equal(calls.created.length, 0);
  assert.equal(calls.discarded.length, 0);
});

test('discard.mjs creates blank placeholder even when another loaded tab exists', async () => {
  const calls = setupChromeMock({
    storageValues: {'discard-active': true, './plugins/blank/core.js': true, prepends: '', favicon: false},
    windowTabs: [
      {id: 1, windowId: 10, index: 0, active: true, discarded: false, highlighted: false, status: 'complete'},
      {id: 2, windowId: 10, index: 1, active: false, discarded: false, highlighted: false, status: 'complete'}
    ],
    windowType: 'normal'
  });
  const {discard} = await import(`../v3/worker/core/discard.mjs?case=2&t=${Date.now()}`);
  await discard({
    id: 1, windowId: 10, index: 0, active: true, discarded: false,
    title: 'Docs', favIconUrl: '', url: 'https://example.com'
  });
  assert.equal(calls.created.length, 1);
  assert.equal(calls.created[0].active, false);
  assert.equal(calls.created[0].url.startsWith('/worker/plugins/blank/blank.html?'), true);
  assert.equal(calls.updated.length, 1);
  assert.equal(calls.updated[0].id, 999);
  assert.equal(calls.updated[0].props.active, true);
  assert.equal(calls.discarded.length, 1);
  assert.equal(calls.discarded[0], 1);
});

test('discard.mjs falls back to another loaded tab when blank plugin is disabled', async () => {
  const calls = setupChromeMock({
    storageValues: {'discard-active': true, './plugins/blank/core.js': false, prepends: '', favicon: false},
    windowTabs: [
      {id: 1, windowId: 10, index: 0, active: true, discarded: false, highlighted: false, status: 'complete'},
      {id: 2, windowId: 10, index: 1, active: false, discarded: false, highlighted: false, status: 'complete'}
    ]
  });
  const {discard} = await import(`../v3/worker/core/discard.mjs?case=2b&t=${Date.now()}`);
  await discard({id: 1, windowId: 10, index: 0, active: true, discarded: false, url: 'https://example.com'});
  assert.equal(calls.updated.length, 1);
  assert.equal(calls.updated[0].id, 2);
  assert.equal(calls.created.length, 0);
  assert.equal(calls.discarded.length, 1);
  assert.equal(calls.discarded[0], 1);
});

test('discard.mjs creates blank placeholder when no other loaded tab exists in normal window', async () => {
  const calls = setupChromeMock({
    storageValues: {'discard-active': true, './plugins/blank/core.js': true, prepends: '', favicon: false},
    windowTabs: [
      {id: 1, windowId: 10, index: 0, active: true, discarded: false, highlighted: false, status: 'complete'},
      {id: 2, windowId: 10, index: 1, active: false, discarded: true, highlighted: false, status: 'unloaded'}
    ],
    windowType: 'normal'
  });
  const {discard} = await import(`../v3/worker/core/discard.mjs?case=3&t=${Date.now()}`);
  await discard({
    id: 1, windowId: 10, index: 0, active: true, discarded: false,
    title: 'Docs', favIconUrl: '', url: 'https://example.com'
  });
  assert.equal(calls.created.length, 1);
  assert.equal(calls.created[0].active, false);
  assert.equal(calls.created[0].url.startsWith('/worker/plugins/blank/blank.html?'), true);
  assert.equal(calls.updated.length, 1);
  assert.equal(calls.updated[0].id, 999);
  assert.equal(calls.updated[0].props.active, true);
  assert.equal(calls.discarded.length, 1);
  assert.equal(calls.discarded[0], 1);
});

test('discard.mjs aborts gracefully for single-tab non-normal (app) window', async () => {
  const calls = setupChromeMock({
    storageValues: {'discard-active': true, './plugins/blank/core.js': true, prepends: '', favicon: false},
    windowTabs: [
      {id: 1, windowId: 10, index: 0, active: true, discarded: false, highlighted: false, status: 'complete'}
    ],
    windowType: 'app'
  });
  const {discard} = await import(`../v3/worker/core/discard.mjs?case=4&t=${Date.now()}`);
  await discard({
    id: 1, windowId: 10, index: 0, active: true, discarded: false,
    title: 'PWA', favIconUrl: '', url: 'https://example.com'
  });
  assert.equal(calls.created.length, 0);
  assert.equal(calls.discarded.length, 0);
});

test('watch.js updates window.lastVisit on trusted user interaction and ignores untrusted events', () => {
  const listeners = new Map();
  const windowObj = {lastVisit: 100};
  const context = {
    window: windowObj,
    document: {visibilityState: 'hidden'},
    addEventListener: (type, fn) => listeners.set(type, fn),
    Date,
    WeakMap,
    WeakSet,
    Set,
    HTMLMediaElement: class {}
  };
  vm.runInNewContext(watchSource, context, {filename: 'watch.js'});

  listeners.get('pointerdown')({isTrusted: false});
  assert.equal(windowObj.lastVisit, 100);

  listeners.get('mousemove')({isTrusted: true});
  assert.equal(windowObj.lastVisit > 100, true);
});

test('watch.js initializes window.lastVisit immediately when injected into a visible tab', () => {
  const windowObj = {};
  const context = {
    window: windowObj,
    document: {visibilityState: 'visible'},
    addEventListener: () => {},
    Date,
    WeakMap,
    WeakSet,
    Set,
    HTMLMediaElement: class {}
  };
  vm.runInNewContext(watchSource, context, {filename: 'watch.js'});
  assert.equal(typeof windowObj.lastVisit, 'number');
  assert.equal(windowObj.lastVisit > 0, true);
});
