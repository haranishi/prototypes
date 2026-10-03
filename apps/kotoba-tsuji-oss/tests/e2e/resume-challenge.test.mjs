// 続きから（再読み込みしても同じ字が戻る）と、果たし状（同じ seed の盤が出る）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, passNoren, startLevel, solveAll, blanksOf, cursorOf, wrongKana } from './_helpers.mjs';
import { formatDuration } from '../../lib/share.js';
import { generatePuzzle } from '../../lib/generator.js';
import { WORDS } from '../../lib/words-source.js';
import { getLevel } from '../../lib/levels.js';

const B2 = getLevel(2).blanks; // 一人前の埋める字（lib/levels.js から読む）

let server;
let browser;
before(async () => {
  server = await startServer(4315);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

test('途中で再読み込みしても「続きから」で同じ字が戻る', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 2);
  await page.click('.key[data-kana="さ"]');
  const b2 = await cursorOf(page);
  await page.click('.key[data-kana="く"]');
  const before = await page.evaluate(() => ({ seed: window.__kotoba.puzzle().seed, entries: window.__kotoba.game().entries }));
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.boot === 'ready');
  await passNoren(page);
  await page.click('[data-act="resume"]');
  await page.waitForSelector('[data-screen="play"]');
  const after = await page.evaluate(() => ({ seed: window.__kotoba.puzzle().seed, entries: window.__kotoba.game().entries }));
  assert.equal(after.seed, before.seed);
  assert.deepEqual(after.entries, before.entries);
  assert.equal(await page.locator(`.cell[data-x="${b2.x}"][data-y="${b2.y}"] .ch`).textContent(), 'く');
  assert.equal(await page.locator('.play-prog').textContent(), `残り ${B2 - 2}字`, '残りの数も戻る');
  await page.waitForFunction(() => document.querySelector('.annai-text')?.textContent === 'おかえりなされ。続きから参ろう。');
  await context.close();
});

test('途中の一局があるのに新しく始めると札で聞く', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 1);
  const [b] = await blanksOf(page);
  await page.click(`.key[data-kana="${wrongKana(b.ch)}"]`);
  await page.click('[data-act="leave"]');
  await page.waitForSelector('[data-screen="title"]');
  await page.click('[data-act="start"]');
  await page.click('.level-card[data-level="2"]');
  await page.waitForSelector('[data-dialog="midway"]');
  await page.click('[data-dialog="midway"] [data-value="resume"]');
  await page.waitForSelector('[data-screen="play"]');
  assert.equal(await page.evaluate(() => window.__kotoba.puzzle().level), 1, '続きからは元の一局');
  await context.close();
});

test('#c-2-<seed>-192 で開くと果たし状、受けて立つと同じ seed の盤', async () => {
  const seed = 'k3f9a2';
  const { context, page, problems } = await openApp(browser, server.url, { hash: `#c-2-${seed}-192` });
  await page.waitForSelector('[data-screen="challenge"]');
  assert.equal(await page.locator('.letter-head').textContent(), '果たし状が届いたでござる');
  assert.equal(await page.locator('.ch-title').textContent(), 'ことば辻', '書状の上に小さく題字');
  assert.equal(await page.locator('.ch-sub').textContent(), '江戸のクロスワード');
  assert.equal(await page.locator('.letter-text').textContent(), `一人前（埋める字${B2}）の問にて、そなたの腕を試したいとのこと。`);
  assert.equal(await page.locator('.letter-time').textContent(), '差出人は 3分12秒 で解いたそうな。');
  await page.click('[data-act="accept"]');
  await page.waitForSelector('[data-screen="play"]');
  const shown = await page.evaluate(() => window.__kotoba.puzzle());
  const expected = generatePuzzle({ level: 2, seed, words: WORDS });
  assert.deepEqual(shown, JSON.parse(JSON.stringify(expected)));
  // 空きの位置も同じ seed の盤と一致（盤の朱の枠のマス＝窓口の空き＝生成した空き）
  const dom = await page.evaluate(() => [...document.querySelectorAll('.cell.is-aki')].map((c) => ({ x: Number(c.dataset.x), y: Number(c.dataset.y) })));
  assert.deepEqual(dom, expected.blanks);
  assert.equal(expected.blanks.length, B2);
  assert.equal(await page.evaluate(() => location.hash), '', '受けたら hash を消す（再読み込みで果たし状に戻らない）');
  assert.deepEqual(problems.console, []);
  await context.close();
});

test('果たし状で「今日はやめておく」を選ぶとタイトルへ', async () => {
  const { context, page } = await openApp(browser, server.url, { hash: '#c-1-abcd12' });
  await page.waitForSelector('[data-screen="challenge"]');
  assert.equal(await page.locator('.letter-time').count(), 0, '秒の無い果たし状には差出人の時間を出さない');
  await page.click('[data-act="decline"]');
  await page.waitForSelector('[data-screen="title"]');
  await context.close();
});

const mySeconds = (page) => page.evaluate(() => Math.max(1, Math.round(window.__kotoba.game().elapsedMs / 1000)));
const shareHead = (page) => page.evaluate(() => document.querySelector('#share-result').firstChild.textContent);
const xParams = async (page) => new URL(await page.locator('#share-result').locator('..').locator('[data-share="x"]').getAttribute('href')).searchParams;

async function accept(page) {
  await page.waitForSelector('[data-screen="challenge"]');
  await page.click('[data-act="accept"]');
  await page.waitForSelector('[data-screen="play"]');
}

test('秒の付いた果たし状に勝つと、決着の文と「返し状を送る」。返し状は同じ盤に自分の秒', async () => {
  const seed = 'duel01';
  const { context, page, problems } = await openApp(browser, server.url, { hash: `#c-1-${seed}-86399` });
  await accept(page);
  await solveAll(page);
  const mine = await mySeconds(page);
  assert.equal(await page.locator('.duel').getAttribute('data-duel'), 'win');
  assert.equal(await page.locator('.duel').textContent(), `果たし合い、そなたの勝ちでござる！（差出人 23時間59分59秒・そなた ${formatDuration(mine)}）`);
  assert.equal(await shareHead(page), '返し状を送る');
  const q = await xParams(page);
  assert.equal(q.get('url'), `${server.url}#c-1-${seed}-${mine}`);
  assert.equal(q.get('text'), `『ことば辻』の果たし状、${formatDuration(mine)}で受けて立ったでござる。差出人は23時間59分59秒。いざ、もう一番！`);
  assert.deepEqual(problems.console, []);
  await context.close();
});

test('果たし状に負ける・降参する：それぞれの決着の文', async () => {
  const lose = await openApp(browser, server.url, { hash: '#c-1-duel02-1' });
  await accept(lose.page);
  await lose.page.waitForTimeout(2600);
  await solveAll(lose.page);
  const mine = await mySeconds(lose.page);
  assert.equal(await lose.page.locator('.duel').getAttribute('data-duel'), 'lose');
  assert.equal(await lose.page.locator('.duel').textContent(), `無念、差出人の勝ちじゃ。次こそ討ち取るべし。（差出人 1秒・そなた ${formatDuration(mine)}）`);
  assert.equal(await shareHead(lose.page), '返し状を送る');
  await lose.context.close();

  const give = await openApp(browser, server.url, { hash: '#c-2-duel03-100' });
  await accept(give.page);
  await give.page.click('[data-tool="hint"]');
  await give.page.click('[data-dialog="hint"] [data-value="giveup"]');
  await give.page.click('[data-dialog="giveup"] [data-value="yes"]');
  await give.page.waitForSelector('[data-screen="result"]');
  assert.equal(await give.page.locator('.duel').textContent(), '果たし合いは差出人の勝ち。されど、また挑めばよい。');
  assert.equal(await shareHead(give.page), '果たし状を送る', '降参したときは返し状にしない');
  assert.equal((await xParams(give.page)).get('url'), `${server.url}#c-2-duel03`);
  assert.doesNotMatch(await give.page.locator('section[data-screen="result"]').textContent(), /null|undefined/);
  await give.context.close();
});

test('果たし合いの途中で再読み込みしても、続きから解くと決着が出る。秒の無い果たし状は普段どおり', async () => {
  const { context, page } = await openApp(browser, server.url, { hash: '#c-1-duel04-86399' });
  await accept(page);
  const [b] = await blanksOf(page);
  await page.click(`.key[data-kana="${wrongKana(b.ch)}"]`);
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.boot === 'ready');
  await passNoren(page);
  await page.click('[data-act="resume"]');
  await page.waitForSelector('[data-screen="play"]');
  await solveAll(page);
  assert.equal(await page.locator('.duel').getAttribute('data-duel'), 'win');
  await context.close();

  const plain = await openApp(browser, server.url, { hash: '#c-1-abcd12' });
  await accept(plain.page);
  await solveAll(plain.page);
  assert.equal(await plain.page.locator('.duel').count(), 0);
  assert.equal(await shareHead(plain.page), '果たし状を送る');
  await plain.context.close();
});
