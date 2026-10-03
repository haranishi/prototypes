// WebKit でもタイトル→対局→1字入力まで動く
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, openApp, launchWebkit, startLevel } from './_helpers.mjs';

let server;
let browser;
before(async () => {
  server = await startServer(4318);
  browser = await launchWebkit();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

test('WebKit：タイトル→手習い→1字入力', async () => {
  const { context, page, problems } = await openApp(browser, server.url);
  assert.equal(await page.locator('.title-main').textContent(), 'ことば辻');
  await startLevel(page, 1);
  const cur = await page.evaluate(() => ({ ...window.__kotoba.game().cursor }));
  await page.click('.key[data-kana="あ"]');
  assert.equal(await page.evaluate(([x, y]) => window.__kotoba.game().entries[y][x], [cur.x, cur.y]), 'あ');
  assert.equal(await page.locator(`.cell[data-x="${cur.x}"][data-y="${cur.y}"] .ch`).textContent(), 'あ');
  assert.deepEqual(problems.console, []);
  await context.close();
});
