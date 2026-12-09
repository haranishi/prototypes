// tools/og.html を 1200×630 で撮って assets/og.png を作る（ローカルの Playwright を使用する）
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser, ROOT } from '../tests/e2e/_helpers.mjs';

const out = join(ROOT, 'assets', 'og.png');
mkdirSync(join(ROOT, 'assets'), { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(ROOT, 'tools', 'og.html')).href, { waitUntil: 'load' });
  const fontOk = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('800 40px "Shippori Mincho B1"');
  });
  if (!fontOk) console.log('Google Fonts が読めず、代わりの書体で撮った');
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
