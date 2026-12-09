import test from "node:test";
import assert from "node:assert/strict";
import { buildCatalog, inferCapability } from "../src/domain/catalog.js";
import { catalogToMarkdown } from "../src/presentation/markdown.js";

test("同名・同一transportの接続を統合し、注意が必要な状態を優先する", () => {
  const catalog = buildCatalog([
    { name: "github", client: "Codex", scope: "ユーザー", transport: "stdio" },
    { name: "github", client: "Claude Code", scope: "ユーザー", transport: "stdio", missingAuthReference: true },
  ], [], new Date("2026-08-13T00:00:00.000Z"));
  assert.equal(catalog.counts.total, 1);
  assert.equal(catalog.servers[0].connections.length, 2);
  assert.equal(catalog.servers[0].status, "要認証");
  assert.equal(catalog.servers[0].capability.basis, "名称から推定");
});

test("未知の名称は能力を断定しない", () => {
  assert.deepEqual(inferCapability("original-server"), {
    category: "未分類",
    summary: "能力は未確認（Discovery未実行）",
    basis: "不明",
  });
});

test("Markdownは判定範囲と接続元を含む", () => {
  const catalog = buildCatalog([
    { name: "github", client: "Codex", scope: "ユーザー", transport: "stdio" },
  ], [], new Date("2026-08-13T00:00:00.000Z"));
  const markdown = catalogToMarkdown(catalog);
  assert.match(markdown, /静的診断/);
  assert.match(markdown, /GitHubのリポジトリ/);
  assert.match(markdown, /Codex\/ユーザー/);
});
