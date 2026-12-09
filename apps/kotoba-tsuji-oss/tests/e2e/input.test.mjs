// 書き方（v2：空きに書く）：濁点（か＋゛→が）・ローマ字（ne→ね・ko→こ）・消す・同じマスを2回押すと縦横が入れ替わる
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, startLevel, blanksOf, cursorOf, recordAnnai, SPLIT } from './_helpers.mjs';
import { generatePuzzle } from '../../lib/generator.js';
import { WORDS } from '../../lib/words-source.js';

let server;
let browser;
before(async () => {
  server = await startServer(4313);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const entry = (page, x, y) => page.evaluate(([x, y]) => window.__kotoba.game().entries[y][x], [x, y]);
const cellText = (page, x, y) => page.locator(`.cell[data-x="${x}"][data-y="${y}"] .ch`).textContent();
const tap = (page, c) => page.click(`.cell[data-x="${c.x}"][data-y="${c.y}"]`);

test('濁点：空きに か＋゛ で が、もう一度で か。濁りを付けられない字には台詞', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 2);
  const b = (await blanksOf(page)).find((c) => !['か', 'が', 'あ'].includes(c.ch));
  await tap(page, b);
  await page.click('.key[data-kana="か"]');
  await page.click('[data-kp="dakuten"]');
  assert.equal(await entry(page, b.x, b.y), 'が', '書いた後に次の空きへ移っても、直前に書いた字に濁りが付く');
  assert.equal(await cellText(page, b.x, b.y), 'が');
  await page.click('[data-kp="dakuten"]');
  assert.equal(await entry(page, b.x, b.y), 'か', 'もう一度押すと濁りが取れる');
  await tap(page, b);
  await page.click('.key[data-kana="あ"]');
  await page.click('[data-kp="dakuten"]');
  assert.equal(await entry(page, b.x, b.y), 'あ');
  await page.waitForFunction(() => document.querySelector('.annai-text')?.textContent === 'その字に濁りは付けられぬ。');
  await context.close();
});

test('ローマ字：ne で空きに「ね」、ko で次の空きに「こ」。消すで直前の字が消え、Backspace でも消える', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 3);
  const holes = await blanksOf(page);
  const i = holes.findIndex((c, k) => k + 1 < holes.length && c.ch !== 'ね' && holes[k + 1].ch !== 'こ');
  const [b1, b2] = [holes[i], holes[i + 1]];
  const cur = await cursorOf(page);
  if (cur.x !== b1.x || cur.y !== b1.y) await tap(page, b1);
  await page.keyboard.type('ne');
  assert.equal(await entry(page, b1.x, b1.y), 'ね');
  assert.deepEqual(await cursorOf(page), { x: b2.x, y: b2.y }, '書くと次の空きへ移る');
  await page.keyboard.type('ko');
  assert.equal(await entry(page, b2.x, b2.y), 'こ');
  await page.click('[data-kp="erase"]');
  assert.equal(await entry(page, b2.x, b2.y), '', '消すで直前に書いた字が消える');
  assert.deepEqual(await cursorOf(page), { x: b2.x, y: b2.y }, '消した字のマスへ戻る');
  assert.equal(await entry(page, b1.x, b1.y), 'ね');
  await tap(page, b1);
  await page.keyboard.press('Backspace');
  assert.equal(await entry(page, b1.x, b1.y), '');
  await context.close();
});

test('同じ空きの辻を2回押すと縦と横が入れ替わる', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 2);
  const cross = await page.evaluate(() => {
    const g = window.__kotoba.game();
    return window.__kotoba.puzzle().blanks.find(({ x, y }) => g.wordsAt(x, y).length === 2) ?? null;
  });
  assert.ok(cross, '空いた辻がある');
  const cell = page.locator(`.cell[data-x="${cross.x}"][data-y="${cross.y}"]`);
  await cell.click();
  const d1 = await page.evaluate(() => window.__kotoba.game().dir);
  await cell.click();
  const d2 = await page.evaluate(() => window.__kotoba.game().dir);
  assert.notEqual(d1, d2);
  assert.equal(await page.locator('[data-tool="dir"]').getAttribute('data-dir'), d2, '縦⇄横の札にいまの向きが出る');
  await page.click('[data-tool="dir"]');
  assert.equal(await page.evaluate(() => window.__kotoba.game().dir), d1, '縦⇄横の札でも入れ替わる');
  await context.close();
});

// 手習いで、空き（1つ）の答えが濁る字（゛）の盤の seed を2つ探す
function voicedSeeds() {
  const out = [];
  for (let i = 0; i < 3000 && out.length < 2; i++) {
    const seed = `dk${i.toString(36).padStart(3, '0')}`;
    const p = generatePuzzle({ level: 1, seed, words: WORDS });
    const b = p.blanks[0];
    const ch = p.grid[b.y][b.x];
    if (SPLIT[ch]?.[1] === 'dakuten') out.push({ seed, ch, base: SPLIT[ch][0] });
  }
  return out;
}

const annaiNow = (page) => page.evaluate(() => ({
  on: document.querySelector('.annai')?.dataset.state === 'on',
  text: document.querySelector('.annai-text')?.textContent ?? '',
  shakes: document.querySelectorAll('.cell.shake').length,
}));

test('濁る字の空き：基の字を書いた直後は「違う」を出さず、「゛」で解ければ出さない。1秒のうちに書き換えれば、書き換えた字から約1秒後に出る', async () => {
  const found = voicedSeeds();
  assert.equal(found.length, 2, '空きの答えが濁る字の盤が2つ見つかる');
  // 1) 基の字 → すぐ「゛」：叱られずに解ける
  const a = await openApp(browser, server.url, { hash: `#c-1-${found[0].seed}` });
  await a.page.click('[data-act="accept"]');
  await a.page.waitForSelector('[data-screen="play"]');
  const logA = await recordAnnai(a.page);
  await a.page.click(`.key[data-kana="${found[0].base}"]`);
  const early = await annaiNow(a.page);
  assert.ok(!(early.on && /惜しい|違う/.test(early.text)), `書いた直後に叱られた: ${early.text}`);
  assert.equal(early.shakes, 0, '書いた直後は揺らさない');
  await a.page.click('[data-kp="dakuten"]');
  await a.page.waitForSelector('[data-screen="result"]', { timeout: 5000 });
  await a.page.waitForTimeout(1200);
  assert.ok(!(await logA()).some((t) => /惜しい|違う/.test(t)), '解けたら後から「違う」は出ない');
  await a.context.close();

  // 2) 基の字 → 0.5秒後に別の字へ書き換え → 最初の分は出ず、書き換えた字の分が約1秒後に出る
  const b = await openApp(browser, server.url, { hash: `#c-1-${found[1].seed}` });
  await b.page.click('[data-act="accept"]');
  await b.page.waitForSelector('[data-screen="play"]');
  await b.page.click(`.key[data-kana="${found[1].base}"]`);
  await b.page.waitForTimeout(500);
  const other = ['か', 'さ', 'た', 'は'].find((c) => c !== found[1].base);
  const t1 = Date.now();
  await b.page.click(`.key[data-kana="${other}"]`);
  await b.page.waitForFunction(() => document.querySelector('.annai')?.dataset.state === 'on'
    && /惜しい|違う/.test(document.querySelector('.annai-text').textContent)
    && document.querySelectorAll('.cell.shake').length > 0, null, { timeout: 3000 });
  const waited = Date.now() - t1;
  assert.ok(waited >= 850, `書き換えた字から約1秒待ってから出る（${waited}ms）`);
  await b.context.close();
});

test('PCのローマ字：未確定の n は Enter・スペース・矢印・マスの選択・問の切り替え・Tab で「ん」に確定し、英字はマスに出ない', async () => {
  const { context, page } = await openApp(browser, server.url, { viewport: { width: 1440, height: 900 } });
  await startLevel(page, 3);
  const emptyCell = () => page.evaluate(() => {
    const g = window.__kotoba.game();
    const { grid } = g.puzzle;
    const free = (x, y) => grid[y][x] && !g.entries[y][x] && !g.locked[y][x];
    if (free(g.cursor.x, g.cursor.y)) return null;
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) if (free(x, y)) return { x, y };
    return null;
  });
  const otherCell = () => page.evaluate(() => {
    const g = window.__kotoba.game();
    const { grid } = g.puzzle;
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) if (grid[y][x] && (x !== g.cursor.x || y !== g.cursor.y)) return { x, y };
    return null;
  });
  const steps = [
    ['Enter', () => page.keyboard.press('Enter')],
    ['スペース', () => page.keyboard.press('Space')],
    ['矢印', () => page.keyboard.press('ArrowDown')],
    ['マスの選択', async () => {
      const c = await otherCell();
      await page.click(`.cell[data-x="${c.x}"][data-y="${c.y}"]`);
    }],
    ['問の切り替え', () => page.click('[data-nav="next"]')],
    ['Tab', () => page.keyboard.press('Tab')],
  ];
  for (const [name, fire] of steps) {
    const c = await emptyCell();
    if (c) await page.click(`.cell[data-x="${c.x}"][data-y="${c.y}"]`);
    const at = await page.evaluate(() => ({ ...window.__kotoba.game().cursor }));
    await page.keyboard.press('n');
    assert.equal(await page.locator('.clue-pend').isVisible(), true, `${name}：未確定の字は帯の近くに出る`);
    assert.equal(await page.locator('.clue-pend b').textContent(), 'n');
    assert.doesNotMatch(await page.locator('.board').textContent(), /[a-z]/i, `${name}：英字はマスに出ない`);
    await fire();
    assert.equal(await page.evaluate(([x, y]) => window.__kotoba.game().entries[y][x], [at.x, at.y]), 'ん', `${name}で「ん」に確定`);
    assert.equal(await page.locator('.clue-pend').isVisible(), false);
  }
  await context.close();
});
