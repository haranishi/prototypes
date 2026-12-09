import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseClaudeConfig } from "../adapters/claude.js";
import { parseCodexConfig } from "../adapters/codex.js";
import { safeDiagnostic } from "../adapters/shared.js";

async function parseOptionalFile(source, read = readFile) {
  try {
    const text = await read(source.path, "utf8");
    return source.parse(text);
  } catch (error) {
    if (error?.code === "ENOENT") return { connections: [], diagnostics: [] };
    return {
      connections: [],
      diagnostics: [safeDiagnostic(source.label, "設定ファイルを安全に読み取れなかった")],
    };
  }
}

export function configSources({ home = homedir(), projectPaths = [], env = process.env } = {}) {
  const sources = [
    {
      label: "Codexユーザー設定",
      path: join(home, ".codex", "config.toml"),
      parse: (text) => parseCodexConfig(text, { env }),
    },
    {
      label: "Claude Codeユーザー設定",
      path: join(home, ".claude.json"),
      parse: (text) => parseClaudeConfig(text, { source: "ユーザー", env }),
    },
    {
      label: "Claude Code settings",
      path: join(home, ".claude", "settings.json"),
      parse: (text) => parseClaudeConfig(text, { source: "ユーザー", env }),
    },
  ];
  for (const projectPath of projectPaths) {
    sources.push({
      label: "Claude Codeプロジェクト設定",
      path: join(resolve(projectPath), ".mcp.json"),
      parse: (text) => parseClaudeConfig(text, { source: "プロジェクト", env }),
    });
  }
  return sources;
}

export async function readConfiguredConnections(options = {}) {
  const results = await Promise.all(
    configSources(options).map((source) => parseOptionalFile(source, options.readFile)),
  );
  return {
    connections: results.flatMap((result) => result.connections),
    diagnostics: results.flatMap((result) => result.diagnostics),
  };
}
