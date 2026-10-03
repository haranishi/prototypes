// 共有の4点（Xの投稿画面・LINE・端末の共有・リンクのコピー）と、しつらえの保存・記録を消す
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, passNoren, startLevel, solveAll } from './_helpers.mjs';

let server;
let browser;
before(async () => {
  server = await startServer(4316);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const NOTE = 'InstagramとYouTubeはWebから直接投稿できない仕組みなので、「共有…」かコピーしたリンクから貼ってください。';
const NOTE_NO_NATIVE = 'InstagramとYouTubeはWebから直接投稿できない仕組みなので、コピーしたリンクから貼ってください。';
// リンクのコピーを受け取る（ブラウザの権限に左右されないよう clipboard を差し替える）
const catchCopy = () => {
  window.__copied = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied.push(t); } } });
};
// 共有の札が1段に並び、副ボタンより低い（36px前後）
async function oneRow(panel) {
  const boxes = await panel.locator('.share-btns .fuda').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), h: r.height })));
  return { rows: new Set(boxes.map((b) => b.top)).size, maxH: Math.max(...boxes.map((b) => b.h)), n: boxes.length };
}

test('結果の果たし状：Xの投稿画面のURLに果たし状のリンク、LINE、リンクのコピー', async () => {
  const { context, page } = await openApp(browser, server.url, { initScript: catchCopy });
  await startLevel(page, 1);
  const seed = await page.evaluate(() => window.__kotoba.puzzle().seed);
  await solveAll(page);
  const sec = await page.evaluate(() => Math.max(1, Math.round(window.__kotoba.game().elapsedMs / 1000)));
  // 果たし状のリンクの土台は canonical ではなく今いるページ（origin＋pathname）
  const link = `${server.url}#c-1-${seed}-${sec}`;
  const share = page.locator('#share-result').locator('..');
  const x = await share.locator('[data-share="x"]').getAttribute('href');
  assert.ok(x.startsWith('https://x.com/intent/post?'), x);
  const q = new URL(x).searchParams;
  assert.equal(q.get('url'), link);
  assert.match(q.get('text'), /^『ことば辻』手習い（埋める字1）を\d+秒で解いたでござる。そなたに解けるか？$/);
  const line = await share.locator('[data-share="line"]').getAttribute('href');
  assert.equal(line, `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(link)}`);
  const hasShare = await page.evaluate(() => typeof navigator.share === 'function');
  assert.equal(await share.locator('[data-share="native"]').count(), hasShare ? 1 : 0, 'navigator.share があるときだけ「共有…」');
  await share.locator('[data-share="copy"]').click();
  await page.waitForFunction(() => document.querySelector('.annai-text')?.textContent === 'リンクをコピーしたでござる。');
  assert.deepEqual(await page.evaluate(() => window.__copied), [link]);
  assert.equal(await share.locator('.share-note').textContent(), hasShare ? NOTE : NOTE_NO_NATIVE);
  const row = await oneRow(share);
  if (!hasShare) assert.equal(row.rows, 1, 'Xで投稿・LINEで送る・リンクをコピーは1段');
  assert.ok(row.maxH <= 40, `共有の札は低い（${row.maxH}px）`);
  await context.close();
});

test('「共有…」は navigator.share があるときだけ出て、リンクを渡す', async () => {
  const withShare = await openApp(browser, server.url, {
    initScript: () => {
      window.__shared = [];
      navigator.share = (data) => {
        window.__shared.push(data);
        return Promise.resolve();
      };
    },
  });
  await passNoren(withShare.page);
  const btn = withShare.page.locator('#share-app').locator('..').locator('[data-share="native"]');
  assert.equal(await btn.count(), 1);
  await btn.click();
  const shared = await withShare.page.evaluate(() => window.__shared);
  assert.equal(shared[0].url, 'https://kotoba-tsuji.pages.dev/');
  assert.equal(shared[0].text, '江戸のクロスワード『ことば辻』。空いた辻に一字を入れる、腕試しでござる。');
  await withShare.context.close();

  const without = await openApp(browser, server.url, {
    initScript: () => {
      try {
        Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
        delete navigator.share;
      } catch {
        /* 無い環境 */
      }
    },
  });
  const panel = without.page.locator('#share-app').locator('..');
  assert.equal(await panel.locator('[data-share="native"]').count(), 0);
  assert.equal(await panel.locator('[data-share="x"]').count(), 1);
  assert.equal(await panel.locator('[data-share="line"]').count(), 1);
  assert.equal(await panel.locator('[data-share="copy"]').count(), 1);
  assert.equal(await panel.locator('.share-head').textContent(), 'この遊びを広める');
  assert.equal(await panel.locator('.share-note').textContent(), NOTE_NO_NATIVE, '「共有…」が無いときの注意書き');
  const row = await oneRow(panel);
  assert.equal(row.n, 3);
  assert.equal(row.rows, 1);
  await without.context.close();
});

test('しつらえの3項目が再読み込み後も残る', async () => {
  const { context, page } = await openApp(browser, server.url);
  await passNoren(page);
  await page.click('[data-act="settings"]');
  assert.equal(await page.locator('label[for="set-sound-true"] .seg-dot').isVisible(), true, '選んだ札に●');
  assert.equal(await page.locator('label[for="set-sound-false"] .seg-dot').isVisible(), false);
  await page.getByText('鳴らさない', { exact: true }).click();
  await page.getByText('しない', { exact: true }).click();
  await page.getByText('控えめ', { exact: true }).click();
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.boot === 'ready');
  assert.equal(await page.locator('[data-noren]').count(), 0, '控えめなら暖簾は出ない');
  await page.click('[data-act="settings"]');
  assert.equal(await page.isChecked('#set-sound-false'), true);
  assert.equal(await page.isChecked('#set-autoCheck-false'), true);
  assert.equal(await page.isChecked('#set-motion-reduce'), true);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduce');
  await context.close();
});

test('記録を消す：札で確かめてから番付を空にする', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 1);
  await solveAll(page);
  await page.click('[data-act="change"]');
  await page.waitForSelector('[data-screen="select"]');
  assert.match(await page.locator('.level-card[data-level="1"] .lc-rec').textContent(), /^最速 \d+秒・最高位 /);
  await page.click('[data-act="back"]');
  await page.click('[data-act="banzuke"]');
  assert.equal(await page.locator('.bz-row').count(), 3);
  assert.equal(await page.locator('.bz-row[data-level="1"] .stat dd').first().textContent(), '1局');
  await page.click('[data-act="back"]');
  await page.click('[data-act="settings"]');
  await page.click('[data-act="reset"]');
  await page.waitForSelector('[data-dialog="reset"]');
  await page.click('[data-dialog="reset"] [data-value="yes"]');
  await page.waitForFunction(() => document.querySelector('.annai-text')?.textContent === '記録を消したでござる。');
  await page.click('[data-act="close"]');
  await page.click('[data-act="banzuke"]');
  assert.equal(await page.locator('[data-empty]').textContent(), 'まだ番付に名がないでござる。まずは手習いから参られよ。');
  await context.close();
});
