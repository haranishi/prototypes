// 撮影用のブラウザ。依存ゼロを保つため Playwright は ~/Projects/hundred-days のものを借りる。
// 画面ロック中は Chromium が起動しない（SEGV か起動の時間切れ）ので、KYARABEN_BROWSER=webkit か、失敗したときは WebKit に切り替える
import { pathToFileURL } from 'node:url';

export const WEBKIT_PATH = '/Users/hara/Library/Caches/ms-playwright/webkit-2359/pw_run.sh';
const pw = await import(pathToFileURL('/Users/hara/Projects/hundred-days/node_modules/playwright/index.js').href);
// CommonJS の playwright を動的 import すると、名前付きの export が default の下に入ることがある
const { chromium, webkit } = pw.chromium ? pw : pw.default;

export async function launch() {
  if (process.env.KYARABEN_BROWSER === 'webkit') return webkit.launch({ executablePath: WEBKIT_PATH });
  try {
    return await chromium.launch({ timeout: 20_000 });
  } catch (error) {
    console.warn(`Chromium が起動しないので WebKit で撮ります（${String(error.message).split('\n')[0]}）`);
    return webkit.launch({ executablePath: WEBKIT_PATH });
  }
}
