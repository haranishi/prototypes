// タイトル：エラー0件・最初の画面に題字と「いざ、参る」・暖簾の出る／出ない・外への通信
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, onlyFonts, passNoren } from './_helpers.mjs';

let server;
let browser;
before(async () => {
  server = await startServer(4311);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

test('390×844 の最初の画面に題字と「いざ、参る」があり、コンソールのエラーは0件', async () => {
  const { context, page, problems } = await openApp(browser, server.url);
  assert.equal(await page.locator('.title-main').textContent(), 'ことば辻');
  const start = page.locator('[data-act="start"]');
  assert.equal((await start.textContent()).trim(), 'いざ、参る');
  for (const loc of [page.locator('.title-main'), start]) {
    const box = await loc.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 844, `最初の画面に収まる: ${JSON.stringify(box)}`);
  }
  // 暖簾は出て、0.25秒待って1.1秒で開き、開き切ったら片付く
  assert.equal(await page.locator('[data-noren]').count(), 1);
  await page.waitForFunction(() => !document.querySelector('[data-noren]'), null, { timeout: 3000 });
  assert.deepEqual(problems.console, []);
  await context.close();
});

test('暖簾は押せば即座に開き切り、押した操作は下のボタンにも届く', async () => {
  const { context, page } = await openApp(browser, server.url);
  assert.equal(await page.locator('[data-noren]').count(), 1);
  await page.click('[data-act="start"]');
  await page.waitForSelector('[data-screen="select"]');
  assert.equal(await page.locator('[data-noren]').count(), 0);
  await context.close();
});

test('動きを減らす設定では暖簾が出ない（端末の設定・しつらえの「控えめ」）', async () => {
  const a = await openApp(browser, server.url, { reducedMotion: 'reduce' });
  await a.page.locator('.title-main').waitFor();
  assert.equal(await a.page.locator('[data-noren]').count(), 0);
  await a.context.close();
  const b = await openApp(browser, server.url, { storage: { 'kotoba-tsuji.settings.v1': { sound: true, autoCheck: true, motion: 'reduce', seenCoach: false } } });
  await b.page.locator('.title-main').waitFor();
  assert.equal(await b.page.locator('[data-noren]').count(), 0);
  assert.equal(await b.page.evaluate(() => document.documentElement.dataset.motion), 'reduce');
  await b.context.close();
});

test('外への通信は fonts.googleapis.com と fonts.gstatic.com だけ（本物のフォントを読んでも）', async () => {
  const { context, page, problems } = await openApp(browser, server.url, { fonts: 'real' });
  await passNoren(page);
  await page.click('[data-act="start"]');
  await page.click('.level-card[data-level="1"]');
  await page.waitForSelector('[data-screen="play"]');
  await page.click('.key[data-kana="あ"]');
  await page.waitForTimeout(300);
  assert.deepEqual(onlyFonts(problems.external), []);
  assert.ok(problems.external.some((u) => u.startsWith('https://fonts.googleapis.com/')), 'Google Fonts の CSS を読みに行く');
  await context.close();
});

test('OGP・canonical・twitter:card・題名が入っている', async () => {
  const { context, page } = await openApp(browser, server.url);
  const meta = await page.evaluate(() => ({
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.href,
    card: document.querySelector('meta[name="twitter:card"]')?.content,
    ogTitle: document.querySelector('meta[property="og:title"]')?.content,
    ogImage: document.querySelector('meta[property="og:image"]')?.content,
    ogDesc: document.querySelector('meta[property="og:description"]')?.content,
    desc: document.querySelector('meta[name="description"]')?.content,
    twDesc: document.querySelector('meta[name="twitter:description"]')?.content,
  }));
  assert.equal(meta.title, 'ことば辻');
  assert.equal(meta.canonical, 'https://kotoba-tsuji.pages.dev/');
  assert.equal(meta.card, 'summary_large_image');
  assert.equal(meta.ogTitle, 'ことば辻｜江戸のクロスワード');
  assert.match(meta.ogImage, /\/assets\/og\.png$/);
  assert.equal(meta.ogDesc, '盤はほぼ埋まっておる。空いた辻に、縦にも横にも合う一字を。難しさは埋める字の数で選ぶ、江戸風のクロスワードでござる。');
  assert.equal(meta.desc, meta.ogDesc);
  assert.equal(meta.twDesc, meta.ogDesc);
  await context.close();
});

test('v2 の言葉：タイトルの口上と指南書', async () => {
  const { context, page } = await openApp(browser, server.url);
  await passNoren(page);
  assert.equal(await page.locator('.kojo').textContent(), '言葉と言葉が交わる辻が、ところどころ空いておる。縦にも横にも合う一字を入れて、盤を仕上げるでござる。');
  await page.click('[data-act="howto"]');
  const items = await page.locator('.howto-item p').allTextContents();
  assert.equal(items[0], '盤はほぼ埋まっておる。朱の枠のマスが、空いた辻（縦と横の言葉が交わるマス）じゃ。');
  assert.ok(items[1].startsWith('空いた辻を押すと、そこを通る横と縦の問が出る。'), items[1]);
  assert.equal(items[4], '空いた辻がすべて埋まれば、あっぱれ！ かかった時間と助太刀の数で番付が決まる。腕前が上がるほど、埋める字が増えるでござる。');
  assert.match(await page.locator('.howto-pc p').textContent(), /Enter で次の空き辻へ。$/);
  assert.equal((await page.locator('[data-screen="howto"] .back-row .fuda').textContent()).trim(), '閉じる', '指南書の札は「閉じる」');
  await page.keyboard.press('Escape');
  await page.waitForSelector('section[data-screen="title"]');
  await page.click('[data-act="settings"]');
  const order = await page.evaluate(() => {
    const close = document.querySelector('[data-act="close"]').getBoundingClientRect();
    const reset = document.querySelector('[data-act="reset"]').getBoundingClientRect();
    return close.bottom <= reset.top;
  });
  assert.equal(order, true, 'しつらえの「閉じる」は「記録を消す」より上');
  await page.keyboard.press('Escape');
  await page.waitForSelector('section[data-screen="title"]');
  await context.close();
});
