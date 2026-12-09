import { isAuthHeader, isSecretKey, safeDiagnostic, valueHasMissingReference } from "./shared.js";

function transportOf(config) {
  const type = typeof config?.type === "string" ? config.type.toLowerCase() : "";
  if (type.includes("sse")) return "SSE";
  if (type.includes("http")) return "Streamable HTTP";
  if (type.includes("stdio")) return "stdio";
  if (typeof config?.url === "string" && config.url.trim()) return "Streamable HTTP";
  if (typeof config?.command === "string" && config.command.trim()) return "stdio";
  return "不明";
}

function missingAuth(config, env) {
  const envEntries = config?.env && typeof config.env === "object" ? Object.entries(config.env) : [];
  const headerEntries = config?.headers && typeof config.headers === "object"
    ? Object.entries(config.headers)
    : [];
  const missingEnv = envEntries
    .filter(([key]) => isSecretKey(key))
    .some(([, value]) => valueHasMissingReference(value, env));
  const missingHeader = headerEntries
    .filter(([key]) => isAuthHeader(key))
    .some(([, value]) => valueHasMissingReference(value, env));
  return missingEnv || missingHeader;
}

function normalizeServers(servers, scope, env) {
  if (!servers || typeof servers !== "object" || Array.isArray(servers)) return [];
  return Object.entries(servers).map(([name, config]) => ({
    name,
    client: "Claude Code",
    scope,
    transport: transportOf(config),
    disabled: config?.disabled === true || config?.enabled === false,
    missingAuthReference: missingAuth(config, env),
  }));
}

export function parseClaudeConfig(text, { source = "ユーザー", env = process.env } = {}) {
  let config;
  try {
    config = JSON.parse(text);
  } catch {
    return {
      connections: [],
      diagnostics: [safeDiagnostic(`Claude Code ${source}設定`, "JSONを解釈できなかった")],
    };
  }

  const connections = normalizeServers(config.mcpServers, source, env);
  if (source === "ユーザー" && config.projects && typeof config.projects === "object") {
    for (const project of Object.values(config.projects)) {
      connections.push(...normalizeServers(project?.mcpServers, "プロジェクト", env));
    }
  }
  return { connections, diagnostics: [] };
}
