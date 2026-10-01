// 借りている Playwright のテスト部品。ランナー（package.json の test:e2e）と同じ実体を読まないと
// 「@playwright/test が2回読み込まれた」で止まるので、絶対パスで指す。
export { test, expect } from '/Users/hara/Projects/hundred-days/node_modules/@playwright/test/index.mjs';
