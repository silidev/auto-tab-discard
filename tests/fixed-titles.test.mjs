import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {getFixedTitle} from '../v3/worker/core/fixed-titles.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentScript = fs.readFileSync(path.join(__dirname, '../v3/data/inject/fixed-title.js'), 'utf8');

function runContentScript({hostname, initialTitle = '', hasHead = true} = {}) {
  const titleCallbacks = [];
  const headCallbacks = [];
  const docCallbacks = [];
  const domContentListeners = [];
  const titleEl = {nodeName: 'TITLE'};

  let currentTitle = initialTitle;
  const document = {
    get title() {return currentTitle;},
    set title(value) {currentTitle = value;},
    head: hasHead ? {} : null,
    documentElement: {},
    querySelector: sel => (sel === 'title' && document.head ? titleEl : null),
    addEventListener(name, fn) {
      if (name === 'DOMContentLoaded') {
        domContentListeners.push(fn);
      }
    }
  };

  class MutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
    }
    observe(target) {
      if (target === titleEl) {
        titleCallbacks.push(this);
      }
      else if (target === document.head) {
        headCallbacks.push(this);
      }
      else if (target === document.documentElement) {
        docCallbacks.push(this);
      }
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  vm.runInNewContext(contentScript, {
    location: {hostname},
    document,
    MutationObserver,
    Document: class Document {}
  }, {filename: 'fixed-title.js'});

  return {
    get title() {return currentTitle;},
    setRawTitle(value) {currentTitle = value;},
    triggerTitleMutation() {
      titleCallbacks.forEach(o => {if (!o.disconnected) o.cb();});
    },
    triggerHeadMutation() {
      headCallbacks.forEach(o => {if (!o.disconnected) o.cb();});
    },
    triggerDomReady() {
      document.head = {};
      domContentListeners.forEach(fn => fn());
    },
    get hasTitleObserver() {return titleCallbacks.length > 0;}
  };
}

test('fixed-title intercepts Document.prototype.title setter synchronously in MAIN world', () => {
  let rawTitle = 'Alle Nachrichten - user@example.com - Gmail';
  class FakeDocument {}
  Object.defineProperty(FakeDocument.prototype, 'title', {
    configurable: true,
    enumerable: true,
    get() {return rawTitle;},
    set(v) {rawTitle = v;}
  });
  const doc = new FakeDocument();
  doc.head = {};
  doc.documentElement = {};
  doc.querySelector = () => null;
  doc.addEventListener = () => {};
  const ctx = {
    location: {hostname: 'mail.google.com'},
    document: doc,
    Document: FakeDocument,
    MutationObserver: class {observe() {} disconnect() {}}
  };

  vm.runInNewContext(contentScript, ctx, {filename: 'fixed-title.js'});
  assert.equal(doc.title, 'Posteingang');

  doc.title = 'Re: Something else - Gmail';
  assert.equal(doc.title, 'Posteingang');

  doc.title = '[z] Posteingang';
  assert.equal(doc.title, '[z] Posteingang');
});

test('getFixedTitle maps Gmail, WhatsApp, and Gemini URLs to standard names', () => {
  assert.equal(getFixedTitle('https://mail.google.com/mail/u/0/#inbox'), 'Posteingang');
  assert.equal(getFixedTitle('https://web.whatsapp.com/'), 'WhatsApp');
  assert.equal(getFixedTitle('https://gemini.google.com/app/abc123'), 'Google Gemini');
});

test('getFixedTitle returns empty string for unknown or invalid URLs', () => {
  assert.equal(getFixedTitle('https://example.com/'), '');
  assert.equal(getFixedTitle(''), '');
  assert.equal(getFixedTitle('not-a-url'), '');
});

test('fixed-title content script enforces title immediately and after SPA updates', () => {
  const f = runContentScript({
    hostname: 'mail.google.com',
    initialTitle: 'Posteingang (5) - user@example.com - Gmail'
  });
  assert.equal(f.title, 'Posteingang');
  assert.equal(f.hasTitleObserver, true);

  f.setRawTitle('Re: Something urgent - user@example.com - Gmail');
  f.triggerTitleMutation();
  assert.equal(f.title, 'Posteingang');
});

test('fixed-title content script does not overwrite [z] or sleep emoji prefixes', () => {
  const f = runContentScript({
    hostname: 'gemini.google.com',
    initialTitle: 'Chat 1 - Google Gemini'
  });
  assert.equal(f.title, 'Google Gemini');

  f.setRawTitle('[z] Google Gemini');
  f.triggerTitleMutation();
  assert.equal(f.title, '[z] Google Gemini');

  f.setRawTitle('\u{1F4A4} Google Gemini');
  f.triggerTitleMutation();
  assert.equal(f.title, '\u{1F4A4} Google Gemini');
});

test('fixed-title content script leaves unrelated hostnames untouched', () => {
  const f = runContentScript({
    hostname: 'example.com',
    initialTitle: 'Original Title'
  });
  assert.equal(f.title, 'Original Title');
  assert.equal(f.hasTitleObserver, false);
});

test('fixed-title content script handles document_start before head exists', () => {
  const f = runContentScript({
    hostname: 'web.whatsapp.com',
    initialTitle: '(3) WhatsApp',
    hasHead: false
  });
  assert.equal(f.title, 'WhatsApp');
  f.triggerDomReady();
  assert.equal(f.hasTitleObserver, true);
});
