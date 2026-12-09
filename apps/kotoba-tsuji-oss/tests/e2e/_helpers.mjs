// E2E の共通部品。配信サーバーはテストの中で spawn して、終わりに必ず kill する
// （Bash の & で起こすと呼び出し側が返らずに止まるため）。Playwright はローカル依存を使う
import { spawn } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pw from 'playwright';
import { BOARD_COLUMNS, toggleDakuten, toggleHandakuten } from '../../lib/kana.js';

export const { chromium, webkit } = pw;
export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export function startServer(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['tools/serve.mjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => reject(new Error('server did not start')), 10000);
    child.stdout.on('data', (d) => {
      if (String(d).includes('serving')) {
        clearTimeout(timer);
        resolve({ url: `http://127.0.0.1:${port}/`, stop: () => child.kill('SIGTERM') });
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code) reject(new Error(`server exited ${code}`));
    });
  });
}

// インストール済み Playwright が期待する WebKit の版がキャッシュに無いことがある。
// その時はキャッシュにある一番新しい WebKit を実行ファイルとして直接渡す
export async function launchWebkit() {
  try {
    return await webkit.launch();
  } catch (err) {
    const cache = join(homedir(), 'Library/Caches/ms-playwright');
    const dirs = existsSync(cache) ? readdirSync(cache).filter((n) => /^webkit-\d+$/.test(n)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1])) : [];
    for (const d of dirs) {
      const exe = join(cache, d, 'pw_run.sh');
      if (existsSync(exe)) return webkit.launch({ executablePath: exe });
    }
    throw err;
  }
}

// KOTOBA_BROWSER=chromium|webkit。未指定なら Chromium を試し、起動できなければ警告して WebKit に切り替える
// （画面がロックされた Mac では Chromium が起動の直後に落ちるため、ページを1枚開けるかまで確かめる）
export async function launchBrowser() {
  const want = String(process.env.KOTOBA_BROWSER || '').toLowerCase();
  if (want === 'webkit') return launchWebkit();
  let b = null;
  try {
    b = await chromium.launch();
    const ctx = await b.newContext();
    await ctx.newPage();
    await ctx.close();
    return b;
  } catch (err) {
    await b?.close().catch(() => {});
    if (want === 'chromium') throw err;
    console.warn(`[kotoba] Chromium を起動できないため WebKit に切り替える: ${String(err?.message ?? err).split('\n')[0]}`);
    return launchWebkit();
  }
}

export const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

// context は browser ごと（倍率ごと）に1つを使い回し、テストごとに新しいページを開く。
// WebKit（とくに画面がロックされた Mac）では context を作るのに約45秒、その context で最初に開くのに約15秒かかるため。
// 記録（localStorage）は、そのページで最初に開いたときだけ空にする（再読み込みでは消さない）
const pools = new WeakMap();
function sharedContext(browser, scale) {
  if (!pools.has(browser)) pools.set(browser, new Map());
  const pool = pools.get(browser);
  if (!pool.has(scale)) pool.set(scale, browser.newContext({ deviceScaleFactor: scale }));
  return pool.get(scale);
}

// ページを開き、コンソールのエラーと外への通信を数え始める。
// fonts: 'stub' は Google Fonts を空の応答で返す（通信の数は数える・テストを外の回線に左右させない）
// 返す context.close() はこのページだけを閉じる
export async function openApp(browser, url, { viewport = { width: 390, height: 844 }, reducedMotion, hash = '', fonts = 'stub', permissions, initScript, storage, scale = 1 } = {}) {
  const context = await sharedContext(browser, scale);
  // 前のテストのページが残っていると、自動保存が記録に割り込むので閉じておく
  for (const old of context.pages()) await old.close().catch(() => {});
  if (permissions) await context.grantPermissions(permissions).catch(() => {});
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: reducedMotion ?? 'no-preference' });
  await page.addInitScript((entries) => {
    window.__KOTOBA_TEST__ = true;
    if (sessionStorage.getItem('__fresh')) return;
    sessionStorage.setItem('__fresh', '1');
    localStorage.clear();
    for (const [k, v] of Object.entries(entries ?? {})) localStorage.setItem(k, JSON.stringify(v));
  }, storage ?? null);
  if (initScript) await page.addInitScript(initScript);
  if (fonts === 'stub') {
    await page.route(FONT_HOSTS, (route) => {
      const css = route.request().url().includes('googleapis');
      route.fulfill({ status: 200, contentType: css ? 'text/css' : 'font/woff2', body: '' });
    });
  }
  const problems = { console: [], external: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') problems.console.push(m.text());
  });
  page.on('pageerror', (e) => problems.console.push(String(e)));
  page.on('request', (r) => {
    const u = r.url();
    if (/^https?:\/\//.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u)) problems.external.push(u);
  });
  await page.goto(url + hash);
  await page.waitForFunction(() => document.body.dataset.boot === 'ready');
  return { context: { close: () => page.close() }, page, problems };
}

export const onlyFonts = (list) => list.filter((u) => !FONT_HOSTS.test(u));

// 暖簾は押せば（キーでも）即座に開き切る
export async function passNoren(page) {
  if (await page.locator('[data-noren]').count()) await page.keyboard.press('Shift');
  await page.waitForFunction(() => !document.querySelector('[data-noren]'));
}

export async function startLevel(page, level) {
  await passNoren(page);
  await page.click('[data-act="start"]');
  await page.click(`.level-card[data-level="${level}"]`);
  await page.waitForSelector('[data-screen="play"]');
}

// 濁りのある字は「基の字＋゛/゜」に分ける
export const SPLIT = {};
for (const col of BOARD_COLUMNS) {
  for (const base of col) {
    if (!base) continue;
    const d = toggleDakuten(base);
    if (d && !SPLIT[d]) SPLIT[d] = [base, 'dakuten'];
    const p = toggleHandakuten(base);
    if (p && !SPLIT[p]) SPLIT[p] = [base, 'handakuten'];
  }
}

export async function typeKana(page, ch) {
  const m = SPLIT[ch];
  if (m) {
    await page.click(`.key[data-kana="${m[0]}"]`);
    await page.click(`[data-kp="${m[1]}"]`);
  } else await page.click(`.key[data-kana="${ch}"]`);
}

export const currentWordId = (page) => page.evaluate(() => window.__kotoba.game().currentWord()?.id ?? null);

export const cellOf = (w, i) => (w.dir === 'across' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i });

// そのマスを押して、いまのマスと言葉が合うまで押し直す（同じマスを押すと縦横が入れ替わるため）
export async function placeCursor(page, x, y, id) {
  for (let i = 0; i < 3; i++) {
    const ok = await page.evaluate(([x, y, id]) => {
      const g = window.__kotoba.game();
      return g.cursor.x === x && g.cursor.y === y && g.currentWord()?.id === id;
    }, [x, y, id]);
    if (ok) return;
    await page.click(`.cell[data-x="${x}"][data-y="${y}"]`);
  }
  throw new Error(`マスを選べない: ${id} (${x},${y})`);
}

// その言葉の頭のマスを選ぶ
export async function selectWord(page, w) {
  for (let i = 0; i < 3; i++) {
    await page.click(`.cell[data-x="${w.x}"][data-y="${w.y}"]`);
    if ((await currentWordId(page)) === w.id) return;
  }
  throw new Error(`言葉を選べない: ${w.id}`);
}

// 五十音盤で1語を書く。固まったマスは飛ばし、書く前に毎回いまのマスを確かめる
// （エンジンの送り方が変わっても、字がずれて別の問へあふれないように）
export async function typeWord(page, w, { upTo = w.length } = {}) {
  for (let i = 0; i < upTo; i++) {
    const { x, y } = cellOf(w, i);
    const st = await page.evaluate(([x, y, id]) => {
      const g = window.__kotoba.game();
      return { stop: !g || g.isComplete() || g.solved.has(id), locked: g?.locked[y][x] };
    }, [x, y, w.id]);
    if (st.stop) return;
    if (st.locked) continue;
    await placeCursor(page, x, y, w.id);
    await typeKana(page, w.answer[i]);
  }
}

// v2：空きだけを五十音盤で埋めて結果まで進める（答えはテスト用の窓口から読む）。
// 書くとエンジンが次の空きへ移すので、いまのマスが埋めるべき空きならそのまま書き、そうでなければその空きを押してから書く
export async function solveAll(page, { max = 60 } = {}) {
  for (let i = 0; i < max; i++) {
    if (await page.locator('[data-screen="result"]').count()) break;
    const st = await page.evaluate(() => {
      const g = window.__kotoba.game();
      const p = window.__kotoba.puzzle();
      if (!g || g.isComplete()) return { done: true };
      const todo = p.blanks.filter(({ x, y }) => !g.locked[y][x] && g.entries[y][x] !== p.grid[y][x]);
      if (!todo.length) return { done: true };
      const here = todo.find((c) => c.x === g.cursor.x && c.y === g.cursor.y);
      const t = here ?? todo[0];
      return { done: false, x: t.x, y: t.y, ch: p.grid[t.y][t.x], move: !here };
    });
    if (st.done) break;
    if (st.move) await page.click(`.cell[data-x="${st.x}"][data-y="${st.y}"]`);
    await typeKana(page, st.ch);
  }
  await page.waitForSelector('[data-screen="result"]', { timeout: 5000 });
}
export const fillBlanks = solveAll;

// 盤の空き（行優先）と、その答えの字
export const blanksOf = (page) => page.evaluate(() => {
  const p = window.__kotoba.puzzle();
  return p.blanks.map(({ x, y }) => ({ x, y, ch: p.grid[y][x] }));
});

// 答えと違い、「゛」「゜」を付けられない字（違う字の知らせが待たずに出る）
export const wrongKana = (...avoid) => ['あ', 'い', 'う', 'え', 'お', 'な', 'に', 'ぬ'].find((c) => !avoid.includes(c));

// 案内役の台詞を、出た順にすべて記録する（短冊は約2.5秒で消え、次の台詞に置き換わるため）
export async function recordAnnai(page) {
  await page.evaluate(() => {
    const el = document.querySelector('.annai-text');
    window.__annaiLog = el.textContent ? [el.textContent] : [];
    new MutationObserver(() => {
      const t = el.textContent;
      if (t && window.__annaiLog[window.__annaiLog.length - 1] !== t) window.__annaiLog.push(t);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => window.__annaiLog.slice());
}

export const entryAt = (page, x, y) => page.evaluate(([x, y]) => window.__kotoba.game().entries[y][x], [x, y]);
export const cursorOf = (page) => page.evaluate(() => ({ ...window.__kotoba.game().cursor }));
export const leftText = (page) => page.locator('.play-prog').textContent();

// 動きが止まるのを待つ（document.getAnimations() が全部終わるまで）
export async function settle(page, timeout = 6000) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' && a.playState !== 'pending'), null, { timeout });
}
