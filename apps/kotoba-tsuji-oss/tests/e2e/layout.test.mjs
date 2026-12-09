// 配置：どの幅でも横スクロールなし。375×667 と 390×844 で対局画面がページのスクロールなしに収まる。キーの大きさ
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, passNoren, startLevel } from './_helpers.mjs';

let server;
let browser;
before(async () => {
  server = await startServer(4317);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const noHScroll = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));

const SIZES = [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

for (const viewport of SIZES) {
  test(`${viewport.width}px：タイトル・腕前選び・番付・指南書・しつらえ・対局で横スクロールなし`, async () => {
    const { context, page } = await openApp(browser, server.url, { viewport });
    await passNoren(page);
    const check = async (where) => {
      const { sw, w } = await noHScroll(page);
      assert.ok(sw <= w, `${where}: scrollWidth ${sw} > ${w}`);
    };
    await check('タイトル');
    for (const act of ['banzuke', 'howto', 'settings']) {
      await page.click(`[data-act="${act}"]`);
      await page.waitForSelector(`[data-screen="${act}"]`);
      await check(act);
      await page.click(`[data-screen="${act}"] .back-row .fuda`);
      await page.waitForSelector('[data-screen="title"]');
    }
    await page.click('[data-act="start"]');
    await check('腕前選び');
    await page.click('.level-card[data-level="3"]');
    await page.waitForSelector('[data-screen="play"]');
    await check('対局');
    await context.close();
  });
}

for (const viewport of [{ width: 375, height: 667 }, { width: 390, height: 844 }, { width: 390, height: 660 }]) {
  for (const level of [1, 2, 3]) {
    test(`${viewport.width}×${viewport.height}・腕前${level}：対局画面がスクロールなしに収まり、問の帯の2段が帯の中に収まる。キーは28×36px以上`, async () => {
      const { context, page } = await openApp(browser, server.url, { viewport });
      await startLevel(page, level);
      const m = await page.evaluate(() => {
        const r = (sel) => document.querySelector(sel).getBoundingClientRect();
        const keys = [...document.querySelectorAll('.key')].map((k) => k.getBoundingClientRect());
        const kana = [...document.querySelectorAll('.key[data-kana]')].map((k) => k.getBoundingClientRect());
        const fns = [...document.querySelectorAll('.key-fn')].map((k) => k.getBoundingClientRect());
        return {
          sh: document.documentElement.scrollHeight,
          h: innerHeight,
          board: r('.board'),
          wrap: r('.board-wrap'),
          keypad: r('.keypad'),
          clue: r('.clue'),
          tools: r('.tools'),
          pair: document.querySelector('.clue').classList.contains('is-pair'),
          rows: [...document.querySelectorAll('.clue-row')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()),
          minW: Math.min(...kana.map((k) => k.width)),
          minH: Math.min(...keys.map((k) => k.height)),
          fnTop: Math.min(...fns.map((k) => k.top)),
          kanaBottom: Math.max(...kana.map((k) => k.bottom)),
          fnSameRow: new Set(fns.map((k) => Math.round(k.top))).size === 1,
          nKeys: keys.length,
          levelCut: (() => { const e = document.querySelector('.play-level'); return e.scrollWidth > e.clientWidth + 1; })(),
          levelText: document.querySelector('.play-level').textContent,
        };
      });
      assert.ok(m.sh <= m.h, `ページが縦にスクロールする: ${m.sh} > ${m.h}`);
      assert.ok(m.keypad.bottom <= m.h - 12, `五十音盤の下に12px以上の余白: ${m.keypad.bottom} / ${m.h}`);
      assert.ok(m.board.top >= m.wrap.top - 0.5 && m.board.bottom <= m.wrap.bottom + 0.5, '盤が枠からはみ出さない');
      assert.ok(m.board.left >= 0 && m.board.right <= viewport.width, '盤が横にはみ出さない');
      assert.ok(m.minW >= 28, `かなのキーの幅 ${m.minW}`);
      assert.equal(m.pair, true, '始まりは空いた辻で、問が2段');
      assert.equal(m.rows.length, 2);
      for (const r of m.rows) assert.ok(r.top >= m.clue.top - 0.5 && r.bottom <= m.clue.bottom + 0.5, `問の段が帯からはみ出さない: ${r.top}-${r.bottom} / ${m.clue.top}-${m.clue.bottom}`);
      assert.ok(m.clue.bottom <= m.tools.top, '問の帯が道具の列に重ならない');
      assert.ok(m.board.bottom <= m.clue.top + 0.5, '盤が問の帯に重ならない');
      assert.ok(m.fnSameRow && m.fnTop >= m.kanaBottom, '゛・゜・消すは、かなの下の横一列');
      assert.ok(m.minH >= 36, `キーの高さ ${m.minH}`);
      assert.equal(m.nKeys, 49, '五十音46字＋゛゜消す');
      assert.equal(m.levelCut, false, `見出し帯の「${m.levelText}」が切れない`);
      await context.close();
    });
  }
}

test('PC（1440px）は右の列に縦と横の問の一覧が常に出る', async () => {
  const { context, page } = await openApp(browser, server.url, { viewport: { width: 1440, height: 900 } });
  await startLevel(page, 2);
  const list = await page.locator('.play-list').boundingBox();
  const board = await page.locator('.board').boundingBox();
  assert.ok(list && list.x > board.x + board.width, '一覧は盤の右');
  assert.equal(await page.locator('.list-item').count(), 8);
  assert.equal(await page.locator('[data-tool="list"]').isVisible(), false);
  await context.close();
});

test('いまの問のマスは淡い藍の地で、外周を藍の線で囲む。いまのマスは灯りの地に朱の枠', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 2);
  const m = await page.evaluate(() => {
    const g = window.__kotoba.game();
    const w = g.currentWord();
    const rects = [];
    for (let i = 0; i < w.length; i++) {
      const x = w.dir === 'across' ? w.x + i : w.x;
      const y = w.dir === 'across' ? w.y : w.y + i;
      rects.push(document.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`).getBoundingClientRect());
    }
    const f = document.querySelector('.word-frame').getBoundingClientRect();
    const other = [...document.querySelectorAll('.cell.is-word:not(.is-cur)')][0];
    const cur = document.querySelector('.cell.is-cur');
    return {
      frame: { l: f.left, t: f.top, r: f.right, b: f.bottom },
      union: { l: Math.min(...rects.map((r) => r.left)), t: Math.min(...rects.map((r) => r.top)), r: Math.max(...rects.map((r) => r.right)), b: Math.max(...rects.map((r) => r.bottom)) },
      shadow: getComputedStyle(document.querySelector('.word-frame')).boxShadow,
      wordBg: other ? getComputedStyle(other).backgroundColor : null,
      curBg: getComputedStyle(cur).backgroundColor,
      curShadow: getComputedStyle(cur).boxShadow,
    };
  });
  for (const k of ['l', 't', 'r', 'b']) assert.ok(Math.abs(m.frame[k] - m.union[k]) <= 1.5, `藍の線がいまの問のマスを囲む（${k}: ${m.frame[k]} / ${m.union[k]}）`);
  assert.match(m.shadow, /rgb\(34, 64, 107\).*2px|2px.*rgb\(34, 64, 107\)/, `外周の線は藍の2px: ${m.shadow}`);
  if (m.wordBg) assert.equal(m.wordBg, 'rgb(214, 210, 200)', '言葉のマスは淡い藍の地');
  assert.equal(m.curBg, 'rgb(246, 223, 164)', 'いまのマスは灯りの地');
  assert.match(m.curShadow, /rgb\(179, 58, 43\)/, 'いまのマスは朱の枠');
  await context.close();
});

test('問の文には文節の切れ目（<wbr>）が入り、語の途中では折り返さない設定になっている', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 3);
  const m = await page.evaluate(() => ({
    wbr: document.querySelectorAll('.clue-text wbr, .li-text wbr').length,
    lang: document.documentElement.lang,
    wb: getComputedStyle(document.querySelector('.clue-text')).wordBreak,
  }));
  assert.ok(m.wbr > 0, '問の帯と一覧に <wbr> が入る');
  assert.equal(m.lang, 'ja');
  assert.ok(['keep-all', 'auto-phrase'].includes(m.wb), `word-break: ${m.wb}`);
  await context.close();
});
