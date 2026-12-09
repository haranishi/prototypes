// 完了の条件3：390／768／1440px で10画面を shots/<幅>/<画面>.png に撮る。撮る前に動きが止まるのを待つ
// 盤は果たし状のリンク（決まった seed）から出して、毎回同じ絵になるようにする。
// v2：対局は3つの腕前すべてを撮る（03-play＝一人前、11-play-tenarai＝手習い、12-play-menkyo＝免許皆伝）。390 は高さ660でも1枚撮る
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, startServer, openApp, typeKana, solveAll, settle, ROOT } from '../tests/e2e/_helpers.mjs';

const SIZES = [
  { width: 390, height: 844, scale: 2 },
  { width: 768, height: 1024, scale: 1 },
  { width: 1440, height: 900, scale: 1 },
];
const SEED = 'edo1603';
const PORT = Number(process.env.PORT) || 4319;

async function snap(page, dir, name, { full = false } = {}) {
  await settle(page, 8000);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: full });
  console.log(`  ${name}.png`);
}

// 空きを count 個だけ、カーソルの順に正しく埋める（書くとエンジンが次の空きへ移す）
async function fillSome(page, count) {
  for (let i = 0; i < count; i++) {
    const ch = await page.evaluate(() => {
      const g = window.__kotoba.game();
      return window.__kotoba.puzzle().grid[g.cursor.y][g.cursor.x];
    });
    await typeKana(page, ch);
  }
}

// 果たし状のリンクから決まった盤を出す
async function openBoard(page, level) {
  await page.evaluate((hash) => { location.hash = hash; }, `#c-${level}-${SEED}`);
  await page.waitForSelector('[data-screen="challenge"]');
  await page.click('[data-act="accept"]');
  await page.waitForSelector('[data-screen="play"]');
}

const server = await startServer(PORT);
const browser = await launchBrowser();
// WebKit は context を作るたびに長く待たされるので、倍率を2倍にそろえて context を1つで済ませる
const uniform = browser.browserType().name() === 'webkit' ? 2 : null;
console.log(`browser: ${browser.browserType().name()}`);
try {
  for (const size of SIZES) {
    const { width, height } = size;
    const scale = uniform ?? size.scale;
    const dir = join(ROOT, 'shots', String(width));
    mkdirSync(dir, { recursive: true });
    console.log(`${width}px`);
    const viewport = { width, height };

    // 1 タイトル（暖簾が開いた後）
    const a = await openApp(browser, server.url, { viewport, scale, fonts: 'real' });
    const { page } = a;
    await page.waitForFunction(() => !document.querySelector('[data-noren]'), null, { timeout: 5000 });
    const fontOk = await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('700 20px "Shippori Mincho B1"') && document.fonts.check('500 14px "Zen Kaku Gothic New"');
    });
    if (!fontOk) console.log('  (Google Fonts が読めず、代わりの書体で撮った)');
    await snap(page, dir, '01-title', { full: true });

    // 2 腕前選び
    await page.click('[data-act="start"]');
    await page.waitForSelector('[data-screen="select"]');
    await snap(page, dir, '02-select', { full: true });

    // 3 対局（途中）：一人前の決まった盤で、空きを2つ埋めて、次の空き辻にいるところ（問の帯は2段）
    await openBoard(page, 2);
    await fillSome(page, 2);
    await page.waitForTimeout(2900); // 案内役の一言が消えるのを待つ
    await snap(page, dir, '03-play');

    // 4 問の一覧（PC は右の列に常に出ている）
    const listBtn = page.locator('[data-tool="list"]');
    if (await listBtn.isVisible()) {
      await listBtn.click();
      await page.waitForTimeout(260);
    }
    await snap(page, dir, '04-list');
    if (await page.locator('.play-list[data-open="true"]').count()) await page.click('.list-close');

    // 5 助太刀の札
    await page.click('[data-tool="hint"]');
    await page.waitForSelector('[data-dialog="hint"]');
    await snap(page, dir, '05-hint');
    await page.keyboard.press('Escape');

    // 6 結果（花火が消えて印が止まった後）
    await solveAll(page);
    await page.waitForFunction(() => !document.querySelector('canvas.hanabi') || document.querySelector('canvas.hanabi').dataset.done === '1', null, { timeout: 6000 });
    await snap(page, dir, '06-result', { full: true });

    // 7 番付 → 8 指南書 → 9 しつらえ
    await page.click('[data-act="change"]');
    await page.click('[data-act="back"]');
    await page.waitForSelector('[data-screen="title"]');
    for (const [act, name] of [['banzuke', '07-banzuke'], ['howto', '08-howto'], ['settings', '09-settings']]) {
      await page.click(`[data-act="${act}"]`);
      await page.waitForSelector(`[data-screen="${act}"]`);
      await snap(page, dir, name, { full: true });
      await page.click(`[data-screen="${act}"] .back-row .fuda`);
      await page.waitForSelector('[data-screen="title"]');
    }
    await a.context.close();

    // 10 果たし状（リンクから来た人）
    const b = await openApp(browser, server.url, { viewport, scale, fonts: 'real', hash: `#c-2-${SEED}-192` });
    await b.page.waitForSelector('[data-screen="challenge"]');
    await snap(b.page, dir, '10-challenge', { full: true });

    // 11 手習いの対局（始まり：空きは1つ、初回の案内が出ている）・12 免許皆伝の対局（途中）
    await openBoard(b.page, 1);
    await b.page.waitForTimeout(300);
    await snap(b.page, dir, '11-play-tenarai');
    await b.page.click('[data-act="leave"]');
    await b.page.waitForSelector('[data-screen="title"]');
    await b.page.evaluate((hash) => { location.hash = hash; }, `#c-3-${SEED}`);
    await b.page.waitForSelector('[data-screen="challenge"]');
    await b.page.click('[data-act="accept"]');
    const fresh = b.page.locator('[data-dialog="midway"] [data-value="new"]');
    await fresh.waitFor({ timeout: 2000 }).then(() => fresh.click()).catch(() => {});
    await b.page.waitForSelector('[data-screen="play"]');
    await fillSome(b.page, 4);
    await b.page.waitForTimeout(2900);
    await snap(b.page, dir, '12-play-menkyo');
    if (width === 390) {
      await b.page.setViewportSize({ width: 390, height: 660 });
      await b.page.waitForTimeout(300);
      await snap(b.page, dir, '13-play-menkyo-660');
    }
    await b.context.close();

    // 14 Tab でフォーカスを当てたタイトル（390・1440）、15 タイトルを下までスクロールした画面（背景の継ぎ目の確かめ）
    if (width === 390 || width === 1440) {
      const f = await openApp(browser, server.url, { viewport, scale, fonts: 'real' });
      await f.page.waitForFunction(() => !document.querySelector('[data-noren]'), null, { timeout: 5000 });
      await f.page.keyboard.press('Tab');
      await snap(f.page, dir, '14-focus');
      await f.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await f.page.waitForTimeout(200);
      await snap(f.page, dir, '15-title-scrolled');
      await f.context.close();
    }
  }
} finally {
  await browser.close();
  server.stop();
}
