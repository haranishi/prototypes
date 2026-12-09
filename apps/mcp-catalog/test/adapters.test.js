import test from "node:test";
import assert from "node:assert/strict";
import { parseClaudeConfig } from "../src/adapters/claude.js";
import { parseCodexConfig } from "../src/adapters/codex.js";

const CANARY = "SECRET_CANARY_MUST_NOT_APPEAR";

test("Codex TOMLから安全な接続情報だけを取り出す", () => {
  const config = `
[mcp_servers.github]
command = "npx"
args = ["-y", "${CANARY}"]

[mcp_servers.github.env]
GITHUB_TOKEN = "${CANARY}"

[mcp_servers.remote]
url = "https://example.invalid/${CANARY}"
bearer_token_env_var = "MISSING_ACCESS_TOKEN"
`;
  const result = parseCodexConfig(config, { env: {} });
  assert.equal(result.connections.length, 2);
  assert.deepEqual(
    result.connections.map(({ name, transport, missingAuthReference }) => ({ name, transport, missingAuthReference })),
    [
      { name: "github", transport: "stdio", missingAuthReference: false },
      { name: "remote", transport: "Streamable HTTP", missingAuthReference: true },
    ],
  );
  assert.equal(JSON.stringify(result).includes(CANARY), false);
});

test("Claude JSONのユーザー設定とプロジェクト設定を区別する", () => {
  const config = JSON.stringify({
    mcpServers: {
      github: { type: "stdio", command: CANARY, args: [CANARY], env: { GITHUB_TOKEN: CANARY } },
      remote: { type: "http", url: `https://example.invalid/${CANARY}`, headers: { Authorization: "${MISSING_AUTH_TOKEN}" } },
    },
    projects: {
      "/private/project/path": {
        mcpServers: { vercel: { type: "http", url: `https://example.invalid/${CANARY}` } },
      },
    },
  });
  const result = parseClaudeConfig(config, { source: "ユーザー", env: {} });
  assert.equal(result.connections.length, 3);
  assert.equal(result.connections.find((item) => item.name === "remote").missingAuthReference, true);
  assert.equal(result.connections.find((item) => item.name === "vercel").scope, "プロジェクト");
  assert.equal(JSON.stringify(result).includes(CANARY), false);
  assert.equal(JSON.stringify(result).includes("/private/project/path"), false);
});

test("壊れたClaude JSONは内容や例外を漏らさず診断する", () => {
  const result = parseClaudeConfig(`{"token":"${CANARY}"`, { source: "ユーザー", env: {} });
  assert.equal(result.connections.length, 0);
  assert.equal(result.diagnostics.length, 1);
  assert.equal(JSON.stringify(result).includes(CANARY), false);
});
