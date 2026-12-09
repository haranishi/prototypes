// v2 の対局：空いた辻では問が2段・最初から書いてある字は変わらない・「残り n字」・台詞（一字で二つ／残り1字／すべて埋まったが違う）・問の一覧
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, openApp, startLevel, blanksOf, cursorOf, entryAt, leftText, typeKana, wrongKana, recordAnnai, solveAll } from './_helpers.mjs';
import { generatePuzzle } from '../../lib/generator.js';
import { WORDS } from '../../lib/words-source.js';
import { getLevel } from '../../lib/levels.js';

const B2 = getLevel(2).blanks; // 一人前の埋める字（lib/levels.js から読む）

let server;
let browser;
before(async () => {
  server = await startServer(4320);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  server?.stop();
});

const COACH = '朱の枠に、縦にも横にも合う一字を入れるべし。';
const GIVEN = 'その字は最初から書いてあるでござる。朱の枠を埋めるべし。';
const ALL_FILLED = 'すべて埋まったが、どこか違うようでござる。「吟味」で確かめるがよい。';
const LAST_ONE = '残るは一字のみ。もうひと踏ん張りじゃ！';
const LAST_ONE_TEXT = LAST_ONE;

const clueState = (page) => page.evaluate(() => {
  const g = window.__kotoba.game();
  const row = (sel) => {
    const el = document.querySelector(sel);
    return el && !el.hidden ? { word: el.dataset.word, label: el.querySelector('.clue-label').textContent, text: el.querySelector('.clue-text').textContent } : null;
  };
  return { pair: document.querySelector('.clue').classList.contains('is-pair'), main: row('.clue-row.is-main'), sub: row('.clue-row.is-sub'), cur: g.currentWord()?.id, dir: g.dir };
});

test('手習い：空いた辻では問の帯に横と縦の2段。空きでないマスは1段。最初から書いてある字は、押しても打っても「消す」でも変わらない', async () => {
  const { context, page, problems } = await openApp(browser, server.url);
  await startLevel(page, 1);
  await page.waitForFunction((t) => document.querySelector('.annai-text')?.textContent === t, COACH);
  const log = await recordAnnai(page);
  const [b] = await blanksOf(page);
  const info = await page.evaluate(({ x, y }) => {
    const g = window.__kotoba.game();
    const ws = g.wordsAt(x, y).map((w) => ({ id: w.id, dir: w.dir, clue: w.clue, label: w.label }));
    // 空きの無い言葉の、辻でないマス（押しても空きへ移らない所）
    const plain = window.__kotoba.puzzle().words.find((w) => g.blanksOf(w.id).length === 0);
    let cell = null;
    for (let i = 0; i < plain.length && !cell; i++) {
      const c = plain.dir === 'across' ? { x: plain.x + i, y: plain.y } : { x: plain.x, y: plain.y + i };
      if (g.wordsAt(c.x, c.y).length === 1) cell = c;
    }
    return { ws, plain: { id: plain.id, clue: plain.clue }, cell, ch: cell && window.__kotoba.puzzle().grid[cell.y][cell.x] };
  }, b);
  assert.equal(info.ws.length, 2, '手習いの空きは辻');
  assert.ok(info.cell, '空きの無い言葉に、辻でないマスがある');

  // 1) 空いた辻：横と縦の2段。いまの向きが上
  let c = await clueState(page);
  assert.equal(c.pair, true, '2段');
  assert.equal(c.main.word, c.cur, '上の段はいまの向きの問');
  const other = info.ws.find((w) => w.id !== c.cur);
  assert.equal(c.sub.word, other.id, '下の段はもう一方の向きの問');
  assert.equal(c.sub.text, other.clue);
  assert.equal(c.main.text, info.ws.find((w) => w.id === c.cur).clue);
  assert.match(c.main.label, /^(横|縦)の.+・\d+文字$/);
  // 下の段を押すと縦と横が入れ替わる
  await page.click('.clue-row.is-sub');
  const c2 = await clueState(page);
  assert.equal(c2.main.word, other.id, '下の段を押すと、その問が上に来る');
  assert.equal(c2.sub.word, c.cur);
  assert.equal(await page.locator('.play-prog').textContent(), '残り 1字', '見出し帯に残り n字');

  // 2a) 空きのある言葉の、書いてある字を押す：その言葉の空き辻へ移り、問が上の段に出て、空き辻が朱で光る
  const inBlankWord = await page.evaluate(({ x, y }) => {
    const g = window.__kotoba.game();
    const w = g.wordsAt(x, y).find((o) => o.dir === 'across') ?? g.wordsAt(x, y)[0];
    for (let i = 0; i < w.length; i++) {
      const c = w.dir === 'across' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i };
      if (!g.isBlank(c.x, c.y) && g.wordsAt(c.x, c.y).length === 1) return { ...c, id: w.id };
    }
    return null;
  }, b);
  if (inBlankWord) {
    await page.click(`.cell[data-x="${inBlankWord.x}"][data-y="${inBlankWord.y}"]`);
    assert.deepEqual(await cursorOf(page), { x: b.x, y: b.y }, '書いてある字を押すと、その言葉の空き辻へ移る');
    assert.equal((await clueState(page)).main.word, inBlankWord.id, 'その言葉の問が上の段');
    assert.equal(await page.locator(`.cell[data-x="${b.x}"][data-y="${b.y}"].flash`).count(), 1, '空き辻が朱で光る');
  }

  // 2b) 空きの無い言葉の字を押す：その言葉の問を1つだけ。字は変わらず、書いてある字だと言い、いちばん近い空き辻を光らせる
  const at = `.cell[data-x="${info.cell.x}"][data-y="${info.cell.y}"]`;
  await page.click(at);
  await page.waitForFunction((t) => document.querySelector('.annai-text')?.textContent === t, GIVEN, { timeout: 3000 });
  assert.equal(await page.locator(`.cell[data-x="${b.x}"][data-y="${b.y}"].flash`).count(), 1, 'いちばん近い空き辻（手習いは1つ）が光る');
  c = await clueState(page);
  assert.equal(c.pair, false, '1段');
  assert.equal(c.sub, null);
  assert.equal(c.main.word, info.plain.id);
  assert.equal(c.main.text, info.plain.clue);
  assert.deepEqual(await cursorOf(page), info.cell, '空きの無い言葉ではカーソルはそのマスに留まる');
  assert.equal(await entryAt(page, info.cell.x, info.cell.y), info.ch);

  // 3) 打っても変わらない（字は空きへ入る）。空きがすべて埋まって違えば、吟味へ誘う台詞
  const k = wrongKana(info.ch, b.ch);
  await page.click(`.key[data-kana="${k}"]`);
  assert.equal(await entryAt(page, info.cell.x, info.cell.y), info.ch, '打っても変わらない');
  assert.equal(await page.locator(`${at} .ch`).textContent(), info.ch);
  assert.equal(await entryAt(page, b.x, b.y), k, '打った字は空きに入る');
  assert.equal(await leftText(page), '残り 0字', '書くと残りが減る');
  await page.waitForFunction((t) => window.__annaiLog.includes(t), ALL_FILLED, { timeout: 3000 });

  // 4) 「消す」でも Backspace でも変わらない。台詞で朱の枠へ誘う
  await page.click(at);
  await page.click('[data-kp="erase"]');
  assert.equal(await entryAt(page, info.cell.x, info.cell.y), info.ch, '「消す」でも変わらない');
  assert.equal(await entryAt(page, b.x, b.y), k, '空きの字も消えない（いまの言葉に空きが無い）');
  await page.waitForFunction((t) => document.querySelector('.annai-text')?.textContent === t, GIVEN, { timeout: 3000 });
  await page.keyboard.press('Backspace');
  await page.keyboard.press('a');
  assert.equal(await entryAt(page, info.cell.x, info.cell.y), info.ch, 'Backspace・ローマ字でも変わらない');

  // 5) 空きの字は消せる。消すと残りが戻る
  await page.click(`.cell[data-x="${b.x}"][data-y="${b.y}"]`);
  await page.click('[data-kp="erase"]');
  assert.equal(await entryAt(page, b.x, b.y), '');
  assert.equal(await leftText(page), '残り 1字', '消すと残りが増える');
  assert.ok((await log()).includes(ALL_FILLED));

  // 6) 問の一覧：空きの無い問（手習いは3つ）は「済」なしで薄く出る
  await page.click('[data-tool="list"]');
  const faded = await page.evaluate(() => {
    const g = window.__kotoba.game();
    const items = [...document.querySelectorAll('.list-item')];
    const given = items.filter((b) => b.classList.contains('is-given'));
    return {
      given: given.map((b) => b.dataset.word).sort(),
      noBlank: window.__kotoba.puzzle().words.filter((w) => g.blanksOf(w.id).length === 0).map((w) => w.id).sort(),
      doneShown: given.some((b) => getComputedStyle(b.querySelector('.li-done')).visibility === 'visible'),
      g: getComputedStyle(given[0].querySelector('.li-text')).color,
      n: getComputedStyle(items.find((b) => !b.classList.contains('is-given')).querySelector('.li-text')).color,
    };
  });
  assert.deepEqual(faded.given, faded.noBlank, '空きの無い問だけ薄く');
  assert.ok(faded.given.length >= 1);
  assert.equal(faded.doneShown, false, '空きの無い問に「済」は付けない');
  assert.notEqual(faded.g, faded.n, '空きの無い問は薄い色');
  await page.click('.list-close');
  assert.deepEqual(problems.console, []);
  await context.close();
});

// 一人前で、最初の空き（行優先）が、縦横どちらの言葉にもほかの空きが無い辻で、答えが清音の盤
function crossSeed() {
  for (let i = 0; i < 3000; i++) {
    const seed = `cr${i.toString(36).padStart(3, '0')}`;
    const p = generatePuzzle({ level: 2, seed, words: WORDS });
    const b = p.blanks[0];
    const inWord = (w, c) => (w.dir === 'across' ? c.y === w.y && c.x >= w.x && c.x < w.x + w.length : c.x === w.x && c.y >= w.y && c.y < w.y + w.length);
    const ws = p.words.filter((w) => inWord(w, b));
    const ch = p.grid[b.y][b.x];
    if (ws.length === 2 && ws.every((w) => p.blanks.filter((c) => inWord(w, c)).length === 1) && !/[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/.test(ch)) return { seed, ids: ws.map((w) => w.id) };
  }
  return null;
}

test('一人前：一字で縦横2つが解けると台詞は1つ。書くたびに「残り n字」が減り、残り1字で台詞。一覧は空きの無い問を薄く、解けた問に済', async () => {
  const found = crossSeed();
  assert.ok(found, '最初の空きで縦横2つが同時に解ける盤が見つかる');
  const { context, page, problems } = await openApp(browser, server.url, { hash: `#c-2-${found.seed}` });
  await page.click('[data-act="accept"]');
  await page.waitForSelector('[data-screen="play"]');
  const log = await recordAnnai(page);
  const holes = await blanksOf(page);
  assert.equal(holes.length, B2);
  assert.equal(await leftText(page), `残り ${B2}字`);

  // 一字で二つ：台詞は「一字で…二つとも」系の1つだけ
  const before = (await log()).length;
  await typeKana(page, holes[0].ch);
  await page.waitForFunction((ids) => ids.every((id) => window.__kotoba.game().solved.has(id)), found.ids);
  assert.equal(await leftText(page), `残り ${B2 - 1}字`);
  const labels = await page.evaluate((ids) => ids.map((id) => window.__kotoba.puzzle().words.find((w) => w.id === id).label), found.ids);
  await page.waitForFunction(() => window.__annaiLog.length > 0);
  const lines = (await log()).slice(before);
  assert.equal(lines.length, 1, `台詞は1つ: ${JSON.stringify(lines)}`);
  assert.match(lines[0], /二つとも解けたり|一挙に片付いた/);
  for (const l of labels) assert.ok(lines[0].includes(l), `${l} が台詞に入る: ${lines[0]}`);
  // 自分で解いた言葉は言葉ごと藍。空きの無い言葉は墨のまま（染まる動きが終わってから見る）
  await page.waitForTimeout(700);
  const ink = await page.evaluate((ids) => {
    const g = window.__kotoba.game();
    const p = window.__kotoba.puzzle();
    const color = (x, y) => getComputedStyle(document.querySelector(`.cell[data-x="${x}"][data-y="${y}"] .ch`)).color;
    const cells = (w) => Array.from({ length: w.length }, (_, i) => (w.dir === 'across' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i }));
    const solved = ids.flatMap((id) => cells(p.words.find((w) => w.id === id)).map(({ x, y }) => color(x, y)));
    const plain = p.words.filter((w) => g.blanksOf(w.id).length === 0)
      .flatMap((w) => cells(w).filter(({ x, y }) => g.wordsAt(x, y).every((o) => !g.solved.has(o.id))).map(({ x, y }) => color(x, y)));
    return { solved: [...new Set(solved)], plain: [...new Set(plain)] };
  }, found.ids);
  assert.deepEqual(ink.solved, ['rgb(34, 64, 107)'], '解けた言葉は言葉ごと藍');
  if (ink.plain.length) assert.deepEqual(ink.plain, ['rgb(38, 34, 30)'], '空きの無い言葉は墨のまま');

  // 問の一覧：空きの無い問は「済」なしで薄く、解けた問（空きのある問）に「済」
  await page.click('[data-tool="list"]');
  const list = await page.evaluate(() => {
    const g = window.__kotoba.game();
    return [...document.querySelectorAll('.list-item')].map((b) => ({
      id: b.dataset.word,
      given: b.classList.contains('is-given'),
      done: getComputedStyle(b.querySelector('.li-done')).visibility === 'visible',
      noBlank: g.blanksOf(b.dataset.word).length === 0,
      solved: g.solved.has(b.dataset.word),
    }));
  });
  for (const it of list) {
    assert.equal(it.given, it.noBlank, `${it.id}：空きの無い問だけ薄く`);
    assert.equal(it.done, it.solved && !it.noBlank, `${it.id}：済は自分で解いた問だけ`);
  }
  await page.click('.list-close');

  // 残りを書いていく：書くたびに1減り、残り1字で台詞
  for (let n = B2 - 2; n >= 1; n--) {
    const st = await page.evaluate(() => {
      const g = window.__kotoba.game();
      const p = window.__kotoba.puzzle();
      const t = p.blanks.find(({ x, y }) => g.cursor.x === x && g.cursor.y === y && !g.locked[y][x]) ?? p.blanks.find(({ x, y }) => !g.locked[y][x] && !g.entries[y][x]);
      return { x: t.x, y: t.y, ch: p.grid[t.y][t.x], here: g.cursor.x === t.x && g.cursor.y === t.y };
    });
    if (!st.here) await page.click(`.cell[data-x="${st.x}"][data-y="${st.y}"]`);
    await typeKana(page, st.ch);
    assert.equal(await leftText(page), `残り ${n}字`);
  }
  await page.waitForFunction((t) => window.__annaiLog.includes(t), LAST_ONE, { timeout: 3000 });

  // 最後の空きに「゛」を付けられる違う字：待つ間（残り0字）は「残るは一字のみ」を出さず、約1秒後に「どこか違う」
  const last = await page.evaluate(() => {
    const g = window.__kotoba.game();
    const p = window.__kotoba.puzzle();
    const t = p.blanks.find(({ x, y }) => !g.entries[y][x]);
    return { x: t.x, y: t.y, ch: p.grid[t.y][t.x] };
  });
  const cur = await cursorOf(page);
  if (cur.x !== last.x || cur.y !== last.y) await page.click(`.cell[data-x="${last.x}"][data-y="${last.y}"]`);
  const base = ['か', 'さ', 'た', 'は'].find((k) => k !== last.ch);
  await page.click(`.key[data-kana="${base}"]`);
  assert.equal(await leftText(page), '残り 0字');
  const during = await page.evaluate(() => ({ on: document.querySelector('.annai').dataset.state === 'on', text: document.querySelector('.annai-text').textContent }));
  assert.ok(!(during.on && during.text === LAST_ONE_TEXT), `待つ間に「残るは一字のみ」が残った: ${during.text}`);
  await page.waitForFunction((t) => document.querySelector('.annai')?.dataset.state === 'on' && document.querySelector('.annai-text').textContent === t, ALL_FILLED, { timeout: 3000 });

  // 最後の1字：前の台詞（どこか違う）を消し、解けた言葉を言ってから、約1.2秒後に結果へ
  await page.click(`.cell[data-x="${last.x}"][data-y="${last.y}"]`);
  const t0 = Date.now();
  await typeKana(page, last.ch);
  await page.waitForFunction(() => /見事|お見事|正解|あっぱれ|二つとも|一挙に/.test(document.querySelector('.annai-text')?.textContent ?? '') && document.querySelector('.annai').dataset.state === 'on', null, { timeout: 2000 });
  assert.equal(await page.locator('section[data-screen="play"]').count(), 1, '祝う台詞は盤の上で出る');
  await page.waitForSelector('[data-screen="result"]', { timeout: 4000 });
  assert.ok(Date.now() - t0 >= 1100, `藍の盤を約1.2秒見せてから結果へ（${Date.now() - t0}ms）`);
  assert.equal((await page.locator('[data-seal]').textContent()).trim(), '天晴');
  assert.deepEqual(problems.console, []);
  await context.close();
});

// 盤の段がいちばん多くなる免許皆伝の seed（問の帯に使える高さがいちばん少ない盤）
function tallestSeed(level) {
  let best = null;
  for (let i = 0; i < 400; i++) {
    const seed = `tl${i.toString(36).padStart(3, '0')}`;
    const p = generatePuzzle({ level, seed, words: WORDS });
    if (!best || p.height > best.h || (p.height === best.h && p.width > best.w)) best = { seed, h: p.height, w: p.width };
  }
  return best.seed;
}

test('390×844・375×667：空いた辻の問は、2段とも省略されずに出る（3つの腕前と、段のいちばん多い免許皆伝の盤）', async () => {
  const tall = tallestSeed(3);
  for (const viewport of [{ width: 390, height: 844 }, { width: 375, height: 667 }]) {
    for (const bd of [{ level: 1 }, { level: 2 }, { level: 3 }, { level: 3, seed: tall }]) {
      const where = `${viewport.width}×${viewport.height}・腕前${bd.level}${bd.seed ? `（${bd.seed}）` : ''}`;
      const { context, page } = await openApp(browser, server.url, bd.seed ? { viewport, hash: `#c-3-${bd.seed}` } : { viewport });
      if (bd.seed) {
        await page.click('[data-act="accept"]');
        await page.waitForSelector('[data-screen="play"]');
      } else await startLevel(page, bd.level);
      const roomy = (await page.locator('.screen-play.is-roomy').count()) === 1;
      const rows11 = await page.evaluate(() => window.__kotoba.puzzle().height >= 11);
      // v2-r3：マス24pxを守るため、背の低い画面（375×667）の11段の盤だけは下の段を1行に詰めてよい
      if (!(viewport.height < 700 && rows11)) assert.equal(roomy, true, `${where}：帯は2段とも全文の高さ`);
      const holes = await page.evaluate(() => {
        const g = window.__kotoba.game();
        return window.__kotoba.puzzle().blanks.filter(({ x, y }) => g.wordsAt(x, y).length === 2);
      });
      assert.ok(holes.length > 0);
      for (const b of holes) {
        await page.click(`.cell[data-x="${b.x}"][data-y="${b.y}"]`);
        const rows = await page.evaluate(() => {
          const band = document.querySelector('.clue').getBoundingClientRect();
          return [...document.querySelectorAll('.clue-row')].filter((e) => !e.hidden).map((e) => {
            const l = e.querySelector('.clue-line');
            const r = e.getBoundingClientRect();
            return { cut: l.scrollHeight > l.clientHeight + 1, inside: r.top >= band.top - 0.5 && r.bottom <= band.bottom + 0.5, text: e.querySelector('.clue-text').textContent };
          });
        });
        assert.equal(rows.length, 2, `${where}：空いた辻では2段`);
        rows.forEach((r, k) => {
          if (roomy || k === 0) assert.equal(r.cut, false, `${where}：「${r.text}」が省略された`);
          assert.ok(r.inside, `${where}：「${r.text}」が帯からはみ出す`);
        });
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, `${where}：ページはスクロールしない`);
      await context.close();
    }
  }
});

test('声かけの札は盤に重ならない：390×844・375×667・390×660 の3つの腕前で、札が出ている間もすべての空き辻の中心が札の外', async () => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 390, height: 660 }]) {
    for (const level of [1, 2, 3]) {
      const where = `${viewport.width}×${viewport.height}・腕前${level}`;
      const { context, page } = await openApp(browser, server.url, { viewport });
      await startLevel(page, level);
      const measure = () => page.evaluate(() => {
        const a = document.querySelector('.annai');
        const r = a.getBoundingClientRect();
        const board = document.querySelector('.board').getBoundingClientRect();
        const inside = (x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        const covered = window.__kotoba.puzzle().blanks.filter(({ x, y }) => {
          const c = document.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`).getBoundingClientRect();
          return inside(c.left + c.width / 2, c.top + c.height / 2);
        });
        const center = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
        a.style.pointerEvents = 'auto';
        const hit = (sel) => { const [x, y] = center(sel); const e = document.elementFromPoint(x, y); return Boolean(e && e.closest(sel)); };
        const leave = hit('[data-act="leave"]');
        const left = hit('.play-prog');
        a.style.pointerEvents = '';
        const fs = parseFloat(getComputedStyle(a).fontSize);
        return { on: a.dataset.state === 'on', text: a.textContent, covered: covered.length, overlapBoard: r.bottom > board.top && r.top < board.bottom, leave, left, fs };
      });
      // 始めの案内（1行）
      await page.waitForFunction((t) => document.querySelector('.annai')?.dataset.state === 'on' && document.querySelector('.annai-text').textContent === t, COACH, { timeout: 3000 });
      let m = await measure();
      assert.equal(m.covered, 0, `${where}：始めの案内が空き辻を隠す`);
      assert.equal(m.overlapBoard, false, `${where}：始めの案内が盤に重なる`);
      assert.equal(m.leave, true, `${where}：始めの案内が「退く」を隠す`);
      assert.equal(m.left, true, `${where}：始めの案内が「残り」を隠す`);
      assert.ok(m.fs >= 13, `${where}：札の字は13px以上（${m.fs}px）`);
      // 長い台詞（2行）：違う字を書いて「どこか違う」か「違う」系を出す
      const [b] = await blanksOf(page);
      await page.click(`.cell[data-x="${b.x}"][data-y="${b.y}"]`);
      if (level === 1) {
        await page.click(`.key[data-kana="${wrongKana(b.ch)}"]`);
        await page.waitForFunction((t) => document.querySelector('.annai')?.dataset.state === 'on' && document.querySelector('.annai-text').textContent === t, ALL_FILLED, { timeout: 3000 });
        m = await measure();
        assert.equal(m.covered, 0, `${where}：「どこか違う」が空き辻を隠す`);
        assert.equal(m.overlapBoard, false, `${where}：「どこか違う」が盤に重なる`);
        assert.equal(m.leave && m.left, true, `${where}：「どこか違う」が「退く」か「残り」を隠す`);
      }
      await context.close();
    }
  }
});

test('390×660：段のいちばん多い免許皆伝の盤でもマスは24px以上。ページはスクロールせず、五十音キーは高さ36px以上', async () => {
  const tall = tallestSeed(3);
  const { context, page } = await openApp(browser, server.url, { viewport: { width: 390, height: 660 }, hash: `#c-3-${tall}` });
  await page.click('[data-act="accept"]');
  await page.waitForSelector('[data-screen="play"]');
  const m = await page.evaluate(() => ({
    rows: window.__kotoba.puzzle().height,
    cell: Math.min(...[...document.querySelectorAll('.cell[data-x]')].map((c) => c.getBoundingClientRect().height)),
    scroll: document.documentElement.scrollHeight > innerHeight,
    keyH: Math.min(...[...document.querySelectorAll('.key')].map((k) => k.getBoundingClientRect().height)),
    keypadBottom: document.querySelector('.keypad').getBoundingClientRect().bottom,
  }));
  assert.ok(m.rows >= 11, `11段の盤（${m.rows}段）`);
  assert.ok(m.cell >= 24, `マスは24px以上（${m.cell}px）`);
  assert.equal(m.scroll, false, 'ページはスクロールしない');
  assert.ok(m.keyH >= 36, `キーの高さ ${m.keyH}px`);
  assert.ok(m.keypadBottom <= 660 - 12, '五十音盤の下に12px以上');
  await context.close();
});
