// 助太刀（一字・一問）で数が増えて結果に出る・吟味で間違いの印と台詞・降参で「無念」
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, startLevel, solveAll, blanksOf, cursorOf, wrongKana } from './_helpers.mjs';
import { getLevel } from '../../lib/levels.js';

let server;
let browser;
before(async () => {
  server = await startServer(4314);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const hints = (page) => page.evaluate(() => window.__kotoba.game().hintsLetters);
const annai = (page, text) => page.waitForFunction((t) => document.querySelector('.annai-text')?.textContent.includes(t), text, { timeout: 3000 });

async function hint(page, choice) {
  await page.click('[data-tool="hint"]');
  await page.waitForSelector('[data-dialog="hint"]');
  await page.click(`[data-dialog="hint"] [data-value="${choice}"]`);
}

test('助太刀：一字と一問で数が増え、結果に出る（一人前）', async () => {
  const { context, page, problems } = await openApp(browser, server.url);
  await startLevel(page, 2);
  await page.click('[data-tool="hint"]');
  await page.waitForSelector('[data-dialog="hint"]');
  assert.equal(await page.locator('[data-dialog="hint"] .kosatsu-btns .fuda').count(), 2, '選択肢の札は2枚');
  assert.deepEqual(await page.locator('[data-dialog="hint"] .kosatsu-extra').allTextContents(), ['やめておく', 'いっそ降参する…']);
  await page.click('[data-dialog="hint"] [data-value="cancel"]');
  assert.equal(await page.locator('[data-dialog]').count(), 0, '「やめておく」で札を閉じる');
  await hint(page, 'letter');
  assert.equal(await hints(page), 1);
  await annai(page, 'この一字は「');
  const dot = await page.locator('.cell.is-revealed').count();
  assert.equal(dot, 1, '助太刀で入った字に朱の点');
  const w = await page.evaluate(() => window.__kotoba.game().currentWord());
  const before = await hints(page);
  await hint(page, 'word');
  const after = await hints(page);
  assert.ok(after > before, `一問で増える: ${before}→${after}`);
  await annai(page, `は「${w.answer}」でござる`);
  await solveAll(page);
  assert.equal(await page.locator('[data-stat="hints"] dd').textContent(), `${after}字`);
  const B = getLevel(2).blanks;
  assert.equal(await page.locator('[data-stat="blanks"] dd').textContent(), `${B - after}/${B}`, '埋めた字は助太刀で明かした字を数えない');
  assert.deepEqual(problems.console, []);
  await context.close();
});

test('吟味：違う字に朱の印と台詞。何も書いていなければそう言う', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 2);
  await page.click('[data-tool="check"]');
  await annai(page, 'まだ何も書かれておらぬぞ。');
  const cur = await cursorOf(page);
  const b = (await blanksOf(page)).find((c) => c.x === cur.x && c.y === cur.y);
  assert.ok(b, '始まりのカーソルは空き');
  await page.click(`.key[data-kana="${wrongKana(b.ch)}"]`);
  await page.click('[data-tool="check"]');
  await annai(page, '朱で印を付けた字が違うておる。1字、直すがよい。');
  assert.equal(await page.locator(`.cell[data-x="${b.x}"][data-y="${b.y}"]`).getAttribute('class').then((c) => c.includes('is-wrong')), true);
  assert.equal(await page.locator('.cell.is-wrong').count(), 1, '最初から書いてある字には印が付かない');
  await context.close();
});

test('降参：札で確かめてから答えを明かし、結果は「無念」', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 3);
  await hint(page, 'giveup');
  await page.waitForSelector('[data-dialog="giveup"]');
  await page.click('[data-dialog="giveup"] [data-value="yes"]');
  await page.waitForSelector('[data-screen="result"]');
  assert.equal(await page.locator('[data-seal]').getAttribute('data-seal'), 'munen');
  assert.equal((await page.locator('[data-seal]').textContent()).trim(), '無念');
  assert.equal(await page.locator('.result-head').textContent(), '無念…。されど、答えを知るのも修行のうち。');
  assert.equal(await page.locator('.rank').count(), 0, '降参は位なし');
  assert.doesNotMatch(await page.locator('section[data-screen="result"]').textContent(), /null|undefined/, '結果画面に null の字が出ない');
  await context.close();
});

test('降参の札で「まだ粘る」を選ぶと対局に戻る', async () => {
  const { context, page } = await openApp(browser, server.url);
  await startLevel(page, 1);
  await page.click('[data-tool="list"]');
  await page.click('[data-act="giveup"]');
  await page.click('[data-dialog="giveup"] .is-primary');
  assert.equal(await page.locator('[data-dialog]').count(), 0);
  assert.equal(await page.evaluate(() => window.__kotoba.game().gaveUp), false);
  await context.close();
});
