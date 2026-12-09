import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanCatalog } from "../src/application/catalog-service.js";
import { startServer } from "../src/server.js";

const CANARY = "SECRET_CANARY_MUST_NOT_APPEAR";

async function fixtureHome() {
  const home = await mkdtemp(join(tmpdir(), "mcp-catalog-test-"));
  await mkdir(join(home, ".codex"), { recursive: true });
  await mkdir(join(home, ".claude"), { recursive: true });
  const codex = `[mcp_servers.github]\ncommand="${CANARY}"\nargs=["${CANARY}"]\n`;
  const claude = JSON.stringify({
    mcpServers: {
      github: { command: CANARY, env: { GITHUB_TOKEN: CANARY } },
      vercel: { type: "http", url: `https://example.invalid/${CANARY}` },
    },
  });
  await writeFile(join(home, ".codex", "config.toml"), codex);
  await writeFile(join(home, ".claude.json"), claude);
  await writeFile(join(home, ".claude", "settings.json"), "{}");
  return { home, codex, claude };
}

test("実ファイル走査は秘密値を返さず、入力ファイルを変更しない", async (t) => {
  const fixture = await fixtureHome();
  t.after(() => rm(fixture.home, { recursive: true, force: true }));
  const catalog = await scanCatalog({ home: fixture.home, env: {}, generatedAt: new Date("2026-08-13T00:00:00.000Z") });
  assert.equal(catalog.counts.total, 2);
  assert.equal(JSON.stringify(catalog).includes(CANARY), false);
  assert.equal(await readFile(join(fixture.home, ".codex", "config.toml"), "utf8"), fixture.codex);
  assert.equal(await readFile(join(fixture.home, ".claude.json"), "utf8"), fixture.claude);
});

test("localhost Webは安全なJSONとMarkdownだけを返す", async (t) => {
  const fixture = await fixtureHome();
  t.after(() => rm(fixture.home, { recursive: true, force: true }));
  const server = await startServer({
    port: 0,
    scan: () => scanCatalog({ home: fixture.home, env: {} }),
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  assert.equal(server.address().address, "127.0.0.1");
  const base = `http://127.0.0.1:${server.address().port}`;
  const [page, api, markdown, rejected] = await Promise.all([
    fetch(`${base}/`),
    fetch(`${base}/api/catalog`),
    fetch(`${base}/api/markdown`),
    fetch(`${base}/api/catalog`, { method: "POST" }),
  ]);
  assert.equal(page.status, 200);
  assert.equal(api.status, 200);
  assert.equal(markdown.status, 200);
  assert.equal(rejected.status, 405);
  const combined = `${await page.text()}\n${await api.text()}\n${await markdown.text()}`;
  assert.equal(combined.includes(CANARY), false);
  assert.match(combined, /github/);
});
