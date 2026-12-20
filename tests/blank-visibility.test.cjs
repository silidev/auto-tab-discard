const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the actual extension placeholder script, not a reimplementation.
const source = fs.readFileSync(path.join(__dirname, '../v3/worker/plugins/blank/blank.js'), 'utf8');

function fixture({hidden = false, active = true, tabExists = true, getCurrentError = null, search = ''} = {}) {
  const listeners = new Map();
  const warnings = [];
  let closeCount = 0;
  let currentActive = active;
  let currentHidden = hidden;

  const appendedLinks = [];
  const document = {
    get hidden() {return currentHidden;},
    title: '',
    querySelectorAll: () => [],
    addEventListener(name, listener) {listeners.set(name, listener);},
    head: {appendChild(el) {appendedLinks.push(el);}},
    createElement: () => {
      const attrs = {};
      return {
        attrs,
        setAttribute(k, v) {attrs[k] = v;}
      };
    }
  };
  const chrome = {
    i18n: {getMessage: name => name},
    runtime: {onMessage: {addListener: fn => listeners.set('message', fn)}},
    tabs: {async getCurrent() {
      if (getCurrentError) throw getCurrentError;
      return tabExists ? {active: currentActive} : undefined;
    }}
  };
  const window = {close() {closeCount++;}};
  vm.runInNewContext(source, {document, chrome, window,
    location: {search}, URL, URLSearchParams, console: {warn: (...args) => warnings.push(args)}},
  {filename: 'blank.js'});
  return {
    get closeCount() {return closeCount;},
    get title() {return document.title;},
    appendedLinks,
    warnings,
    setHidden(value) {currentHidden = value;},
    setActive(value) {currentActive = value;},
    async emitVisibility() {await listeners.get('visibilitychange')();},
    click() {listeners.get('click')();},
    message(request) {listeners.get('message')(request);}
  };
}

test('minimizing the window retains the selected placeholder', async () => {
  const f = fixture({hidden: true, active: true});
  await f.emitVisibility();
  assert.equal(f.closeCount, 0);
});

test('moving focus to another window does not close its selected placeholder', async () => {
  const f = fixture({hidden: true, active: true});
  await f.emitVisibility();
  assert.equal(f.closeCount, 0);
});

test('switching away to another tab closes the hidden placeholder', async () => {
  const f = fixture({hidden: true, active: false});
  await f.emitVisibility();
  assert.equal(f.closeCount, 1);
});

test('a visible placeholder remains open', async () => {
  const f = fixture({hidden: false, active: false});
  await f.emitVisibility();
  assert.equal(f.closeCount, 0);
});

test('clicking the placeholder still closes it', () => {
  const f = fixture();
  f.click();
  assert.equal(f.closeCount, 1);
});

test('tab-is-active message still closes the placeholder', () => {
  const f = fixture();
  f.message({method: 'tab-is-active'});
  assert.equal(f.closeCount, 1);
});

test('unrelated messages do not close the placeholder', () => {
  const f = fixture();
  f.message({method: 'not-a-close-command'});
  assert.equal(f.closeCount, 0);
});

test('missing current-tab information fails closed to no action', async () => {
  const f = fixture({hidden: true, tabExists: false});
  await f.emitVisibility();
  assert.equal(f.closeCount, 0);
});

test('tab API failure does not close the placeholder or produce an unhandled rejection', async () => {
  const f = fixture({hidden: true, getCurrentError: Error('test API failure')});
  await f.emitVisibility();
  assert.equal(f.closeCount, 0);
  assert.equal(f.warnings.length, 1);
});

test('sets discarded window title with [z] prefix before tab title', () => {
  const f = fixture({search: '?title=Inbox%20-%20Mail'});
  assert.equal(f.title, '[z] Inbox - Mail');
});

test('overrides discarded title with fixed name for Gmail, WhatsApp, and Gemini URLs', () => {
  assert.equal(
    fixture({search: '?title=Re%3A%20Secret%20-%20Gmail&url=https%3A%2F%2Fmail.google.com%2Fmail%2Fu%2F0%2F'}).title,
    '[z] Posteingang'
  );
  assert.equal(
    fixture({search: '?title=(4)%20WhatsApp&url=https%3A%2F%2Fweb.whatsapp.com%2F'}).title,
    '[z] WhatsApp'
  );
  assert.equal(
    fixture({search: '?title=Some%20Chat%20-%20Google%20Gemini&url=https%3A%2F%2Fgemini.google.com%2Fapp%2F123'}).title,
    '[z] Google Gemini'
  );
});

test('falls back to localized blank_header when title query param is missing or blank', () => {
  assert.equal(fixture({search: ''}).title, 'blank_header');
  assert.equal(fixture({search: '?title=%20%20'}).title, 'blank_header');
});

test('sets red ZZ SVG sleep favicon regardless of original favicon param', () => {
  const f = fixture({search: '?title=Test&favicon=https://example.com/favicon.ico'});
  assert.equal(f.appendedLinks.length, 1);
  assert.equal(f.appendedLinks[0].attrs.rel, 'icon');
  assert.equal(f.appendedLinks[0].attrs.type, 'image/svg+xml');
  const svg = decodeURIComponent(f.appendedLinks[0].attrs.href);
  assert.ok(svg.startsWith('data:image/svg+xml,'));
  assert.ok(svg.includes('#dc2626'));
  assert.ok(svg.includes('>Z<'));
});
