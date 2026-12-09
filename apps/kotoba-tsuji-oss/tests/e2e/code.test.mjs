// コードに alert( confirm( prompt( が無い（札は画面の中で出す）。外から読むのは Google Fonts だけ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './_helpers.mjs';

function files(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    if (d.isDirectory()) return files(p);
    return /\.(m?js|html|css)$/.test(d.name) ? [p] : [];
  });
}

const APP_FILES = ['index.html', 'app.js', 'app.css', ...files('lib')];

test('alert( confirm( prompt( を使っていない', () => {
  for (const f of APP_FILES) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    assert.doesNotMatch(src, /\b(alert|confirm|prompt)\s*\(/, f);
  }
});

test('外から読むのは Google Fonts の CSS だけ（スクリプトは全部自前）', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const urls = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
  for (const u of urls) {
    assert.ok(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|kotoba-tsuji\.pages\.dev)(\/|$)/.test(u), u);
  }
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
  for (const f of APP_FILES.filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|import\(['"]https?:/, f);
  }
});

test('localStorage は lib/storage.js の中でだけ触る', () => {
  for (const f of APP_FILES.filter((x) => x.endsWith('.js') && !x.endsWith('storage.js'))) {
    assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /localStorage/, f);
  }
});
