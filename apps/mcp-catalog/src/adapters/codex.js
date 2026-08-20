import { isAuthHeader, isSecretKey, safeDiagnostic, valueHasMissingReference } from "./shared.js";

function unquoteToml(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1);
  return trimmed;
}

function splitComment(value) {
  let quote = null;
  let escaped = false;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\" && quote === '"') {
      escaped = true;
      continue;
    }
    if ((char === '"' || char === "'") && (!quote || quote === char)) {
      quote = quote ? null : char;
      continue;
    }
    if (char === "#" && !quote) return value.slice(0, i).trim();
  }
  return value.trim();
}

function parseSection(raw) {
  const match = raw.match(/^\s*\[\s*mcp_servers\.(.+?)\s*\]\s*(?:#.*)?$/);
  if (!match) return null;
  let path = match[1].trim();
  let subsection = "base";
  const nested = path.match(/^(.*)\.(env|env_http_headers|http_headers)$/);
  if (nested) {
    path = nested[1];
    subsection = nested[2];
  }
  return { name: unquoteToml(path), subsection };
}

function quotedStrings(value) {
  return [...value.matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
}

function getOrCreate(records, name) {
  if (!records.has(name)) {
    records.set(name, {
      name,
      client: "Codex",
      scope: "ユーザー",
      hasCommand: false,
      hasUrl: false,
      explicitType: "",
      disabled: false,
      missingAuthReference: false,
    });
  }
  return records.get(name);
}

export function parseCodexConfig(text, { env = process.env } = {}) {
  const records = new Map();
  const diagnostics = [];
  let section = null;

  for (const line of text.split(/\r?\n/)) {
    const nextSection = parseSection(line);
    if (nextSection) {
      section = nextSection;
      getOrCreate(records, section.name);
      continue;
    }
    if (/^\s*\[/.test(line)) {
      section = null;
      continue;
    }
    if (!section) continue;
    const assignment = line.match(/^\s*([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*(.*)$/);
    if (!assignment) continue;
    const [, key, rawValue] = assignment;
    const value = splitComment(rawValue);
    const record = getOrCreate(records, section.name);

    if (section.subsection === "base") {
      if (key === "command") record.hasCommand = Boolean(unquoteToml(value));
      else if (key === "url") record.hasUrl = Boolean(unquoteToml(value));
      else if (key === "type") record.explicitType = unquoteToml(value).toLowerCase();
      else if (key === "enabled") record.disabled = /^false$/i.test(value);
      else if (key === "bearer_token_env_var") {
        const variable = unquoteToml(value);
        record.missingAuthReference ||= !variable || !env[variable];
      } else if (key === "env_vars") {
        const variables = quotedStrings(value).filter(isSecretKey);
        record.missingAuthReference ||= variables.some((variable) => !env[variable]);
      }
    } else if (section.subsection === "env" && isSecretKey(key)) {
      record.missingAuthReference ||= valueHasMissingReference(unquoteToml(value), env);
    } else if (section.subsection === "env_http_headers" && isAuthHeader(key)) {
      const variable = unquoteToml(value);
      record.missingAuthReference ||= !variable || !env[variable];
    } else if (section.subsection === "http_headers" && isAuthHeader(key)) {
      record.missingAuthReference ||= !unquoteToml(value);
    }
  }

  const connections = [...records.values()].map((record) => ({
    name: record.name,
    client: record.client,
    scope: record.scope,
    transport: record.explicitType.includes("sse")
      ? "SSE"
      : record.hasUrl
        ? "Streamable HTTP"
        : record.hasCommand
          ? "stdio"
          : "不明",
    disabled: record.disabled,
    missingAuthReference: record.missingAuthReference,
  }));

  if (!connections.length && text.includes("mcp_servers")) {
    diagnostics.push(safeDiagnostic("Codexユーザー設定", "MCP設定の形式を解釈できなかった"));
  }
  return { connections, diagnostics };
}
