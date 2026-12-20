import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, '..');
const htmlPath = path.join(repoRoot, 'v3', 'data', 'popup', 'index.html');
const messagesPath = path.join(repoRoot, 'v3', '_locales', 'en', 'messages.json');

test('popup layout moves requested items into More submenu and removes nav bar', () => {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const messages = JSON.parse(fs.readFileSync(messagesPath, 'utf8'));

  assert.equal(messages.popup_more?.message, 'More', `${testDir}/popup-layout.test.mjs`);

  const moreMatch = html.match(/<details[^>]*id="more-menu"[^>]*>([\s\S]*?)<\/details>/);
  assert.ok(moreMatch, `Missing #more-menu details element in ${htmlPath}`);
  const moreHtml = moreMatch[1];
  const mainHtml = html.replace(moreMatch[0], '');

  for (const cmd of ['discard-tree', 'discard-window', 'discard-rights', 'discard-lefts', 'discard-tabs']) {
    assert.equal(moreHtml.includes(`data-cmd="${cmd}"`), true, `${cmd} must be inside #more-menu (${htmlPath})`);
    assert.equal(mainHtml.includes(`data-cmd="${cmd}"`), false, `${cmd} must not be outside #more-menu (${htmlPath})`);
  }
  assert.equal(moreHtml.includes('id="force-discard"'), true, `force-discard must be inside #more-menu (${htmlPath})`);
  assert.equal(mainHtml.includes('id="force-discard"'), false, `force-discard must not be outside #more-menu (${htmlPath})`);

  for (const cmd of ['discard-tab', 'discard-other-windows']) {
    assert.equal(mainHtml.includes(`data-cmd="${cmd}"`), true, `${cmd} must remain in main menu (${htmlPath})`);
  }
  assert.equal(mainHtml.includes('id="allowed"'), true, `allowed checkbox must remain in main menu (${htmlPath})`);
  assert.equal(mainHtml.includes('id="tmp_disable"'), true, `tmp_disable must remain in main menu (${htmlPath})`);

  assert.equal(html.includes('class="nav"'), false, `nav bar must be removed (${htmlPath})`);
  for (const cmd of ['move-previous', 'move-next', 'data-cmd="close"']) {
    assert.equal(html.includes(cmd), false, `${cmd} must be removed (${htmlPath})`);
  }
});
