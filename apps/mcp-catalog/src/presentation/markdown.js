function cell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ").trim();
}

export function catalogToMarkdown(catalog) {
  const lines = [
    "---",
    "title: MCP接続カタログ",
    `generated: ${catalog.generatedAt}`,
    "mode: read-only-static",
    "tags:",
    "  - MCP",
    "  - 自動生成",
    "---",
    "",
    "# MCP接続カタログ",
    "",
    "> [!warning] 判定範囲",
    "> 設定ファイルだけを読んだ静的診断です。MCPの起動、認証、外部接続、Discoveryは実行していません。能力説明は名称からの推定を含みます。",
    "",
    `- サーバー: ${catalog.counts.total}`,
    `- 正常（静的）: ${catalog.counts.normal}`,
    `- 要認証: ${catalog.counts.auth}`,
    `- 要確認: ${catalog.counts.review}`,
    "",
    "| サーバー | 接続方式 | 状態 | できること | 根拠 | 接続元 |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const server of catalog.servers) {
    const sources = server.connections.map((item) => `${item.client}/${item.scope}`).join("、");
    lines.push(`| ${cell(server.name)} | ${cell(server.transport)} | ${cell(server.status)} | ${cell(server.capability.summary)} | ${cell(server.capability.basis)} | ${cell(sources)} |`);
  }
  if (catalog.diagnostics.length) {
    lines.push("", "## 読取上の注意", "");
    for (const diagnostic of catalog.diagnostics) {
      lines.push(`- ${cell(diagnostic.source)}: ${cell(diagnostic.message)}`);
    }
  }
  lines.push("", `生成日時: ${catalog.generatedAt}`, "");
  return lines.join("\n");
}
