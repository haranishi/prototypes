// 3つの腕前それぞれで、盤の空きマスがちょうど埋める字の数（1・5・15）あり、空きだけを埋めると結果に「天晴」・番付・時間が出る。
// 手習いは五十音盤を1回押す（濁る字なら「゛」を足して2回）だけで結果に進む
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, onlyFonts, passNoren, startLevel, solveAll, blanksOf, cursorOf, typeKana, SPLIT } from './_helpers.mjs';
import { LEVELS } from '../../lib/levels.js';
import { RANKS } from '../../lib/rank.js';
import { generatePuzzle } from '../../lib/generator.js';
import { WORDS } from '../../lib/words-source.js';

let server;
let browser;
before(async () => {
  server = await startServer(4312);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const RANK_LINES = ['天下無双！ 江戸じゅうの評判でござる。', '土俵の上に敵なし。まさに横綱の貫禄じゃ。', '瓦版に載るほどの早業でござる。', '見事な腕前。横綱まであと一歩じゃ。', '堂々たる取り口。綱はもう目の前ぞ。', 'あっぱれな腕前。次は横綱を張るがよい。', 'なかなかの腕前でござる。', '手堅い取り口じゃ。大関も狙えよう。', '筋がよい。もう一番、腕を磨かれよ。', 'よう粘った。次はもっと速く参ろう。', '粘り勝ちでござる。次は助太刀なしで参ろう。', '最後まで諦めぬ心意気、見事なり。', '解き切ったのが何より。精進あるのみ！', 'まずは一勝。稽古を重ねれば番付も上がろう。', '解けたことが肝要じゃ。次はもう一段上を目指そうぞ。'];

for (const lv of LEVELS) {
  test(`${lv.name}：空きマスはちょうど${lv.blanks}つ。空きだけを埋めると結果に天晴・番付・時間が出る`, async () => {
    const { context, page, problems } = await openApp(browser, server.url);
    await passNoren(page);
    await page.click('[data-act="start"]');
    assert.equal(await page.locator('.screen-head').textContent(), '腕前選び');
    assert.equal(await page.locator('.screen-lead').textContent(), 'どの腕前で参るか、選ぶでござる。');
    const card = page.locator(`.level-card[data-level="${lv.id}"]`);
    assert.equal(await card.locator('.lc-seal').count(), lv.id, '段位の朱の小印');
    assert.equal(await card.locator('.lc-blanks b').textContent(), String(lv.blanks), '札のいちばん大きな数字は埋める字');
    assert.equal(await card.locator('.lc-counts').textContent(), `言葉 ${lv.words}・辻 ${lv.crossings}`, '言葉と辻の数（盤の大きさは出さない）');
    const big = await card.evaluate((c) => ({
      blanks: parseFloat(getComputedStyle(c.querySelector('.lc-blanks b')).fontSize),
      others: Math.max(...[...c.querySelectorAll('.lc-name, .lc-counts, .lc-line')].map((e) => parseFloat(getComputedStyle(e).fontSize))),
    }));
    assert.ok(big.blanks > big.others, `埋める字の数字がいちばん大きい: ${JSON.stringify(big)}`);
    assert.equal(await page.locator('.note').textContent(), '埋める字とは、空いた辻（縦と横の言葉が交わるマス）の数。多いほど手強いでござる。');
    await card.click();
    await page.waitForSelector('[data-screen="play"]');
    assert.equal(await page.locator('.play-level').textContent(), `${lv.name}・埋める字${lv.blanks}`);
    assert.equal(await page.locator('.play-prog').textContent(), `残り ${lv.blanks}字`);
    assert.equal(await page.evaluate(() => window.__kotoba.answers().length), lv.words);
    const holes = await page.evaluate(() => {
      const g = window.__kotoba.game();
      const p = window.__kotoba.puzzle();
      return {
        dom: [...document.querySelectorAll('.cell.is-aki')].map((c) => ({ x: Number(c.dataset.x), y: Number(c.dataset.y) })),
        api: p.blanks,
        onlyCrossings: p.blanksAtCrossingsOnly,
        allCross: p.blanks.every(({ x, y }) => g.wordsAt(x, y).length === 2),
        empty: [...document.querySelectorAll('.cell.is-aki .ch')].every((c) => c.textContent === ''),
        given: [...document.querySelectorAll('.cell.is-given .ch')].every((c) => c.textContent.length === 1),
        cells: document.querySelectorAll('.cell[data-x]').length,
        nGiven: document.querySelectorAll('.cell.is-given').length,
      };
    });
    assert.equal(holes.dom.length, lv.blanks, '盤の空きマスの数');
    assert.deepEqual(holes.dom, holes.api, '空きのマスは窓口の盤の空きと同じ');
    assert.ok(holes.allCross || !holes.onlyCrossings, '空きはすべて辻');
    assert.ok(holes.empty, '空きのマスには字が無い');
    assert.ok(holes.given && holes.nGiven === holes.cells - lv.blanks, 'ほかのマスは最初から字が書いてある');
    await solveAll(page);
    const seal = page.locator('[data-seal]');
    assert.equal(await seal.getAttribute('data-seal'), 'appare');
    assert.equal((await seal.textContent()).trim(), '天晴');
    assert.equal(await page.locator('.result-head').textContent(), 'あっぱれ！ 空いた辻を、すべて埋めたり！');
    const rank = (await page.locator('.rank-label').textContent()).trim();
    assert.ok(RANKS.some((r) => r.label === rank), `番付: ${rank}`);
    assert.match(await page.locator('[data-stat="time"] dd').textContent(), /^(\d+分)?\d+秒$/);
    assert.equal(await page.locator('[data-stat="hints"] dd').textContent(), '0字');
    assert.equal(await page.locator('[data-stat="blanks"] dt').textContent(), '埋めた字');
    assert.equal(await page.locator('[data-stat="blanks"] dd').textContent(), `${lv.blanks}/${lv.blanks}`, '埋めた字＝自分で埋めた字／埋める字');
    // 解いた言葉（漢字つき。3語まで、残りは「ほか{n}語」）と、候補から選んだ番付の一言
    const sw = await page.locator('.solved-words').textContent();
    const nWords = await page.evaluate(() => { const g = window.__kotoba.game(); return window.__kotoba.puzzle().words.filter((w) => g.blanksOf(w.id).length > 0).length; });
    assert.ok(sw.startsWith('解いた言葉：'), sw);
    if (nWords > 3) assert.ok(sw.endsWith(`ほか${nWords - 3}語`), sw);
    assert.equal((sw.match(/・/g) ?? []).length, Math.min(nWords, 3) - 1, sw);
    assert.ok(RANK_LINES.includes(await page.locator('.rank-line').textContent()), '番付の一言は COPY.md の候補から');
    assert.equal(await page.locator('.result-head .bang').first().evaluate((e) => getComputedStyle(e).fontFamily.startsWith('"Zen Kaku Gothic New"')), true, '「！」は直立した字形のゴシック');
    assert.deepEqual(problems.console, []);
    assert.deepEqual(onlyFonts(problems.external), []);
    await context.close();
  });
}

// 空き（1つ）の答えが清音の盤と、濁る字（゛）の盤の seed を1つずつ探す
function tenaraiSeeds() {
  const found = {};
  for (let i = 0; i < 3000 && !(found.plain && found.voiced); i++) {
    const seed = `tn${i.toString(36).padStart(3, '0')}`;
    const p = generatePuzzle({ level: 1, seed, words: WORDS });
    const b = p.blanks[0];
    const ch = p.grid[b.y][b.x];
    const kind = SPLIT[ch] ? (SPLIT[ch][1] === 'dakuten' ? 'voiced' : null) : 'plain';
    if (kind && !found[kind]) found[kind] = { seed, ch, x: b.x, y: b.y };
  }
  return found;
}

test('手習い：空きは1つ。正しい字を五十音盤で1回（濁る字は「゛」を足して2回）押すだけで結果に天晴', async () => {
  const seeds = tenaraiSeeds();
  assert.ok(seeds.plain && seeds.voiced, '清音と濁る字の盤が見つかる');
  for (const [kind, s] of Object.entries(seeds)) {
    const { context, page, problems } = await openApp(browser, server.url, { hash: `#c-1-${s.seed}` });
    await page.click('[data-act="accept"]');
    await page.waitForSelector('[data-screen="play"]');
    const holes = await blanksOf(page);
    assert.equal(holes.length, 1, '空きは1つ');
    assert.deepEqual(await cursorOf(page), { x: s.x, y: s.y }, '始まりのカーソルは空きのマス');
    await page.evaluate(() => {
      window.__taps = 0;
      document.querySelector('.keypad').addEventListener('click', (e) => { if (e.target.closest('button')) window.__taps++; }, true);
    });
    const words = await page.evaluate(() => {
      const g = window.__kotoba.game();
      return window.__kotoba.puzzle().words.filter((w) => g.blanksOf(w.id).length > 0).map((w) => ({ label: w.label, text: w.kanji && w.kanji !== w.reading ? `${w.reading}（${w.kanji}）` : w.reading }));
    });
    const t0 = Date.now();
    await typeKana(page, s.ch);
    // 盤の上で、1字で解けた2語を言う（前の台詞は残さない）
    await page.waitForFunction((labels) => {
      const t = document.querySelector('.annai-text')?.textContent ?? '';
      return document.querySelector('[data-screen="play"]') && labels.every((l) => t.includes(l));
    }, words.map((w) => w.label), { timeout: 2000 });
    if (kind === 'voiced') {
      // 押せば早送り
      await page.mouse.click(195, 300);
      await page.waitForSelector('[data-screen="result"]', { timeout: 1000 });
      assert.ok(Date.now() - t0 < 1100, `押すと早送りで結果へ（${Date.now() - t0}ms）`);
    } else {
      await page.waitForSelector('[data-screen="result"]', { timeout: 5000 });
      assert.ok(Date.now() - t0 >= 1100, `藍の盤を約1.2秒見せてから結果へ（${Date.now() - t0}ms）`);
    }
    assert.equal(await page.evaluate(() => window.__taps), kind === 'voiced' ? 2 : 1, `${kind}：押した回数`);
    assert.equal(await page.locator('.solved-words').textContent(), `解いた言葉：${words.map((w) => w.text).join('・')}`, '手習いの結果に解いた言葉（漢字つき）');
    assert.equal((await page.locator('[data-seal]').textContent()).trim(), '天晴');
    assert.equal(await page.locator('[data-stat="blanks"] dd').textContent(), '1/1');
    assert.deepEqual(problems.console, []);
    await context.close();
  }
});

test('結果から「もう一局」で同じ腕前の新しい盤、「盤を見返す」で答えの入った盤', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 1);
  const seed1 = await page.evaluate(() => window.__kotoba.puzzle().seed);
  const recentOf = () => page.evaluate(() => JSON.parse(localStorage.getItem('kotoba-tsuji.recent.v1') ?? '[]'));
  const answers1 = await page.evaluate(() => window.__kotoba.puzzle().words.map((w) => w.answer));
  assert.deepEqual((await recentOf()).slice(0, answers1.length).sort(), [...answers1].sort(), '局を始めた盤の答えを「最近出た言葉」に足す');
  await solveAll(page);
  await page.click('[data-act="review"]');
  await page.waitForSelector('[data-screen="play"].is-review');
  const filled = await page.evaluate(() => [...document.querySelectorAll('.cell[data-x] .ch')].every((c) => c.textContent.length === 1));
  assert.ok(filled, '見返す盤には全部の字が入っている');
  assert.equal(await page.locator('.keypad').count(), 0);
  await page.click('[data-act="leave"]');
  await page.waitForSelector('[data-screen="result"]');
  assert.doesNotMatch(await page.locator('section[data-screen="result"]').textContent(), /null|undefined/, '見返しから戻った結果（花火なし）にも null が出ない');
  await page.click('[data-act="again"]');
  await page.waitForSelector('[data-screen="play"]:not(.is-review)');
  const p2 = await page.evaluate(() => ({ seed: window.__kotoba.puzzle().seed, level: window.__kotoba.puzzle().level }));
  assert.equal(p2.level, 1);
  assert.notEqual(p2.seed, seed1);
  const recent = await recentOf();
  const answers2 = await page.evaluate(() => window.__kotoba.puzzle().words.map((w) => w.answer));
  for (const a of [...answers1, ...answers2]) assert.ok(recent.includes(a), `最近出た言葉に ${a}`);
  await context.close();
});

test('同じページで手習いを3局続けて解くと、一人前へ誘う（［一人前へ参る］が主）', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 1);
  let prevLine = null;
  for (let n = 1; n <= 3; n++) {
    await solveAll(page);
    const line = await page.locator('.rank-line').textContent();
    const rank = await page.locator('.rank-label').textContent();
    if (prevLine && prevLine.rank === rank) assert.notEqual(line, prevLine.line, '番付の一言は2回続けて同じにならない');
    prevLine = { rank, line };
    const invite = await page.locator('.graduate').count();
    if (n < 3) {
      assert.equal(invite, 0, `${n}局目では誘わない`);
      assert.equal(await page.locator('[data-act="again"].is-primary').count(), 1, 'もう一局が主');
      await page.click('[data-act="again"]');
      await page.waitForSelector('[data-screen="play"]');
    } else {
      assert.equal(invite, 1, '3局続けて解くと誘う');
      assert.equal(await page.locator('.graduate-text').textContent(), '手習いは卒業かの？ そろそろ一人前へ参るか。');
      assert.equal(await page.locator('[data-act="graduate"].is-primary').count(), 1, '［一人前へ参る］が主');
      assert.equal(await page.locator('.fuda.is-primary').count(), 1, '主の札は1枚');
    }
  }
  await page.click('[data-act="graduate"]');
  await page.waitForSelector('[data-screen="play"]');
  assert.equal(await page.evaluate(() => window.__kotoba.puzzle().level), 2);
  await context.close();
});
