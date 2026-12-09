// このプロジェクトは依存ゼロを保つため、Playwright は ~/Projects/hundred-days のものを借りて動かす。
// 設定ファイルからは @playwright/test を読み込まない（node_modules が無いので解決できない）。
// 画面ロック中は Chromium が起動しない（SEGV か起動の時間切れ）ので、KYARABEN_BROWSER=webkit で WebKit に切り替える
const port = Number(process.env.PLAYWRIGHT_PORT || 4417);
const webkit = process.env.KYARABEN_BROWSER === 'webkit';

export default {
  testDir: '.',
  testMatch: '*.spec.mjs',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    headless: true,
    locale: 'ja-JP',
    trace: 'retain-on-failure',
    browserName: webkit ? 'webkit' : 'chromium',
    ...(webkit ? { launchOptions: { executablePath: '/Users/hara/Library/Caches/ms-playwright/webkit-2359/pw_run.sh' } } : {}),
  },
  outputDir: '../../.test-results',
  webServer: {
    command: 'node tools/serve.mjs',
    cwd: '../..',
    url: `http://127.0.0.1:${port}/`,
    env: { PORT: String(port) },
    reuseExistingServer: false,
    timeout: 10_000,
  },
};
