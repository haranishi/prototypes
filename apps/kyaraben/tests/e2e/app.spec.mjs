import { fileURLToPath } from 'node:url';
import { test, expect } from './_pw.mjs';
import { open, snap, idle, useSample, choose } from './_helpers.mjs';

const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

test('読み込みから操作まで、console エラーが無く、外へ通信しない', async ({ page, baseURL }) => {
  const errors = [];
  const outside = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(baseURL) && !url.startsWith('data:') && !url.startsWith('blob:')) outside.push(url);
  });
  await open(page);
  await useSample(page, 'neko');
  await choose(page, 'box', 'adult');
  await useSample(page, 'kodomo');
  await page.locator('#file').setInputFiles(fixture('hiyoko.png'));
  await idle(page, "s.state === 'ready'");
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

test('サンプルを押すと3秒以内に設計図が出る', async ({ page }) => {
  await open(page);
  const started = Date.now();
  await page.getByRole('button', { name: 'サンプルで試す', exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'ready', { timeout: 3000 });
  expect(Date.now() - started).toBeLessThan(3000);
  const s = await idle(page);
  expect(s.materials.length).toBeGreaterThanOrEqual(3);
  expect(s.steps.night).toBeGreaterThanOrEqual(2);
  expect(s.steps.morning).toBeGreaterThanOrEqual(3);
  expect(s.templates.length).toBeGreaterThanOrEqual(2);
  // 完成イメージが白紙でない（色がいくつも使われている）
  const colors = await page.evaluate(() => {
    const c = document.getElementById('preview');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 37) if (d[i + 3] > 0) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return seen.size;
  });
  expect(colors).toBeGreaterThan(30);
  await expect(page.locator('#materials li')).toHaveCount(s.materials.length);
  await expect(page.locator('#templates svg')).toHaveCount(s.templates.length);
});

test('弁当箱を大人にすると、ご飯の量が増える', async ({ page }) => {
  await open(page);
  const before = await useSample(page, 'neko');
  const after = await choose(page, 'box', 'adult');
  expect(after.riceG).toBeGreaterThan(before.riceG);
  expect(after.charMm.w).toBeGreaterThan(before.charMm.w);
  await expect(page.locator('#rice-total')).toContainText(`${after.riceG}g`);
});

test('難易度を変えると、パーツの数が変わる', async ({ page }) => {
  await open(page);
  await useSample(page, 'neko');
  const easy = await choose(page, 'difficulty', 'easy');
  const hard = await choose(page, 'difficulty', 'hard');
  expect(easy.parts).toBeLessThan(hard.parts);
});

test('黄色の層をチーズにすると、アレルゲンに乳が出る', async ({ page }) => {
  await open(page);
  const before = await useSample(page, 'kodomo');
  expect(before.layers.map((l) => l.family)).toContain('yellow');
  expect(before.allergens).not.toContain('乳');
  await page.locator('select[data-family="yellow"]').selectOption('cheese');
  const after = await idle(page, "s.layers.some((l) => l.family === 'yellow' && l.food === 'cheese')");
  expect(after.allergens).toContain('乳');
  await expect(page.locator('#allergy')).toContainText('乳');
});

test('PNG をえらぶと読み取れ、画像でないファイルは断る', async ({ page }) => {
  await open(page);
  await page.locator('#file').setInputFiles(fixture('hiyoko.png'));
  const s = await idle(page, "s.state === 'ready'");
  expect(s.layers[0].family).toBe('yellow');
  await page.locator('#file').setInputFiles(fixture('toumei.png'));
  const t = await idle(page, "s.state === 'ready' && s.layers[0].family === 'red'");
  expect(t.layers.map((l) => l.family)).toContain('black');
  await page.locator('#file').setInputFiles({ name: 'memo.txt', mimeType: 'text/plain', buffer: Buffer.from('キャラ弁') });
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('#error')).toHaveText('画像ファイル（PNG・JPEGなど）をえらんでください');
});

test('読み取った絵をタップすると層が変わり、元に戻すで戻る', async ({ page }) => {
  await open(page);
  const before = await useSample(page, 'neko');
  const pt = await page.evaluate(() => window.__kyaraben.pointOf('pink'));
  const source = page.locator('#source');
  const box = await source.boundingBox();
  await source.click({ position: { x: pt.x * box.width, y: pt.y * box.height } });
  const erased = await idle(page, 's.seeds === 1');
  expect(erased.layers).not.toEqual(before.layers);
  await page.getByRole('button', { name: '元に戻す' }).click();
  const back = await idle(page, 's.seeds === 0');
  expect(back.layers).toEqual(before.layers);
});

test('印刷では #print-root だけが出て、型紙の SVG は mm 指定', async ({ page }) => {
  await open(page);
  const s = await useSample(page, 'neko');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#print-root')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  const svgs = page.locator('#print-root svg');
  await expect(svgs).toHaveCount(s.templates.length);
  expect(await svgs.first().getAttribute('width')).toMatch(/^[\d.]+mm$/);
  expect(await svgs.first().locator('[data-check="1cm"]').getAttribute('width')).toBe('10');
});

test('幅390pxで横スクロールが出ず、押せる所は44px以上', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await useSample(page, 'neko');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, .btn, select, .seg span, .check, .share__button, input[type="range"]')]
      .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
      .map((el) => [el.textContent.trim().slice(0, 20) || el.id, Math.round(el.getBoundingClientRect().height)])
      .filter(([, h]) => h < 44),
  );
  expect(small).toEqual([]);
});

test('買い物メモをコピーすると、ご飯の量が入る', async ({ page, context, browserName }) => {
  // WebKit は clipboard の権限名を受けつけないので、書き込まれた文字をページの中で控えて確かめる
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => {
    const write = navigator.clipboard?.writeText?.bind(navigator.clipboard);
    if (!write) return;
    navigator.clipboard.writeText = (text) => {
      window.__copied = text;
      return write(text);
    };
  });
  await open(page);
  await useSample(page, 'neko');
  await page.getByRole('button', { name: '買い物メモをコピー' }).click();
  await expect(page.locator('#copy-said')).not.toBeEmpty();
  const copied = browserName === 'chromium' ? await page.evaluate(() => navigator.clipboard.readText()) : await page.evaluate(() => window.__copied);
  expect(copied).toContain('ご飯');
  expect(copied).toContain('焼きのり');
});

test('Tab で「絵をえらぶ」と「サンプルで試す」に届く', async ({ page, browserName }) => {
  await open(page);
  // Safari（WebKit）は既定で Tab がボタンを飛ばすので、Option+Tab で回る
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  const seen = [];
  for (let i = 0; i < 8 && seen.at(-1) !== 'sample-neko'; i++) {
    await page.keyboard.press(key);
    seen.push(await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim()));
  }
  expect(seen).toContain('file');
  expect(seen.at(-1)).toBe('sample-neko');
  await page.keyboard.press('Enter');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'ready');
});
