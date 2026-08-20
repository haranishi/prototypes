#!/usr/bin/env node
import { createServer } from "node:http";
import { scanCatalog } from "./application/catalog-service.js";
import { APP_CSS, APP_JS, INDEX_HTML } from "./presentation/assets.js";
import { catalogToMarkdown } from "./presentation/markdown.js";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

function send(response, status, body, type, extraHeaders = {}) {
  response.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": type, ...extraHeaders });
  response.end(body);
}

export function createApp({ scan = scanCatalog, projectPaths = [] } = {}) {
  return async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    if (request.method !== "GET") {
      send(response, 405, "Method Not Allowed", "text/plain; charset=utf-8", { Allow: "GET" });
      return;
    }
    if (url.pathname === "/") return send(response, 200, INDEX_HTML, "text/html; charset=utf-8");
    if (url.pathname === "/app.css") return send(response, 200, APP_CSS, "text/css; charset=utf-8");
    if (url.pathname === "/app.js") return send(response, 200, APP_JS, "text/javascript; charset=utf-8");
    if (url.pathname === "/health") {
      return send(response, 200, JSON.stringify({ ok: true, mode: "read-only-static" }), "application/json; charset=utf-8");
    }
    if (url.pathname === "/api/catalog" || url.pathname === "/api/markdown") {
      try {
        const catalog = await scan({ projectPaths });
        if (url.pathname === "/api/catalog") {
          return send(response, 200, JSON.stringify(catalog), "application/json; charset=utf-8");
        }
        return send(response, 200, catalogToMarkdown(catalog), "text/markdown; charset=utf-8", {
          "Content-Disposition": 'attachment; filename="mcp-catalog.md"',
        });
      } catch {
        return send(response, 500, JSON.stringify({ error: "設定の走査に失敗しました" }), "application/json; charset=utf-8");
      }
    }
    return send(response, 404, "Not Found", "text/plain; charset=utf-8");
  };
}

export function startServer({ port = 4173, host = "127.0.0.1", ...options } = {}) {
  const server = createServer(createApp(options));
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve(server));
  });
}

function argumentValues(args, name) {
  const values = [];
  for (let i = 0; i < args.length; i += 1) if (args[i] === name && args[i + 1]) values.push(args[++i]);
  return values;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const port = Number(argumentValues(args, "--port")[0] || 4173);
  const projectPaths = argumentValues(args, "--project");
  startServer({ port, projectPaths }).then(() => {
    console.log(`MCP能力カタログ: http://127.0.0.1:${port}`);
    console.log("読取専用。サーバー起動・認証・外部接続は行いません。Ctrl+Cで終了します。");
  }).catch((error) => {
    console.error(`起動できません: ${error.message}`);
    process.exitCode = 1;
  });
}
