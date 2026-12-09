#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { scanCatalog } from "./application/catalog-service.js";
import { catalogToMarkdown } from "./presentation/markdown.js";

function optionValues(args, name) {
  const values = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === name && args[i + 1]) values.push(args[++i]);
  }
  return values;
}

function printCatalog(catalog) {
  console.log(`MCP: ${catalog.counts.total}件 / 正常 ${catalog.counts.normal} / 要認証 ${catalog.counts.auth} / 要確認 ${catalog.counts.review}`);
  console.log("※ 読取専用の静的診断。サーバー起動・認証・Discoveryは未実行です。\n");
  for (const server of catalog.servers) {
    const sources = server.connections.map((item) => `${item.client}/${item.scope}`).join(", ");
    console.log(`${server.status.padEnd(4)}  ${server.name}  [${server.transport}]`);
    console.log(`      ${server.capability.summary}（${server.capability.basis}） / ${sources}`);
  }
  for (const diagnostic of catalog.diagnostics) {
    console.log(`要確認  ${diagnostic.source}: ${diagnostic.message}`);
  }
}

export async function runCli(args = process.argv.slice(2), options = {}) {
  const command = args[0] || "scan";
  const projectPaths = optionValues(args, "--project");
  const catalog = await scanCatalog({ ...options, projectPaths });
  if (command === "scan") {
    printCatalog(catalog);
    return 0;
  }
  if (command === "export") {
    const output = optionValues(args, "--output")[0];
    if (!output) throw new Error("exportには --output <path> が必要です");
    const target = resolve(output);
    await writeFile(target, catalogToMarkdown(catalog), { encoding: "utf8", mode: 0o600 });
    console.log(`Markdownを書き出しました: ${target}`);
    return 0;
  }
  throw new Error("使い方: npm run scan / npm run export -- --output <path>");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCli().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
