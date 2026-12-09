import { expect } from './_pw.mjs';

export async function open(page, path = '/') {
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
}
export const snap = (page) => page.evaluate(() => window.__kyaraben.snapshot());

// 設定を変えたあとは 150ms まとめてから計算し直すので、計算が終わって条件がそろうまで待つ。
// cond は snapshot を s として読む式（例 "s.box === 'adult'"）
export async function idle(page, cond = 'true') {
  await page.waitForFunction((expr) => {
    const s = window.__kyaraben.snapshot();
    return !s.busy && s.state !== 'processing' && Function('s', `return (${expr})`)(s);
  }, cond);
  return snap(page);
}

export async function useSample(page, which = 'neko') {
  const name = which === 'neko' ? 'サンプルで試す' : 'こどもの絵のサンプル';
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'ready');
  return idle(page);
}

export async function choose(page, group, value, cond) {
  await page.locator(`input[name="${group}"][value="${value}"]`).check();
  return idle(page, cond ?? `s.${group} === '${value}'`);
}
