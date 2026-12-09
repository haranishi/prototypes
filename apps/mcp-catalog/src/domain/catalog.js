const STATUS_RANK = new Map([
  ["正常", 0],
  ["要確認", 1],
  ["要認証", 2],
]);

const CAPABILITY_RULES = [
  [/github/i, "開発", "GitHubのリポジトリ、Issue、Pull Requestを扱う"],
  [/cloudflare/i, "インフラ", "Cloudflareの設定、リソース、開発作業を支援する"],
  [/firebase/i, "データ基盤", "Firebaseのプロジェクトやサービスを扱う"],
  [/\bga4\b|analytics/i, "分析", "Google Analyticsの指標やレポートを扱う"],
  [/neon/i, "データベース", "Neon上のPostgreSQLを扱う"],
  [/turso/i, "データベース", "Turso上のデータベースを扱う"],
  [/convex/i, "データ基盤", "Convexのバックエンドとデータを扱う"],
  [/unity/i, "ゲーム開発", "Unityプロジェクトの編集や確認を支援する"],
  [/vercel/i, "デプロイ", "Vercelのプロジェクト、デプロイ、設定を扱う"],
  [/appwrite/i, "ドキュメント", "Appwriteの公式ドキュメントを検索・参照する"],
  [/freee/i, "会計", "freeeの会計関連データや操作を扱う"],
  [/meta.*developer|developer.*meta/i, "マーケティング", "Metaの開発者向け情報や設定を扱う"],
  [/site[-_ ]?stock/i, "コンテンツ", "サイト用素材・情報の在庫を扱う"],
  [/figma/i, "デザイン", "Figmaのデザイン情報を読み取り・編集する"],
  [/supabase/i, "データ基盤", "Supabaseのデータベースやプロジェクトを扱う"],
  [/stripe/i, "決済", "Stripeの決済・顧客・商品情報を扱う"],
  [/notion/i, "ナレッジ", "Notionのページやデータベースを扱う"],
  [/gmail/i, "コミュニケーション", "Gmailのメールを検索・作成・整理する"],
  [/drive/i, "ファイル", "Google Driveのファイルを検索・管理する"],
  [/calendar/i, "予定", "Google Calendarの予定を確認・管理する"],
  [/canva/i, "デザイン", "Canvaのデザインを作成・編集する"],
  [/netlify/i, "デプロイ", "Netlifyのサイトやデプロイを扱う"],
];

export function safeName(value) {
  if (typeof value !== "string") return "名称不明";
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 120);
  return cleaned || "名称不明";
}

export function inferCapability(name) {
  const safe = safeName(name);
  const match = CAPABILITY_RULES.find(([pattern]) => pattern.test(safe));
  if (!match) {
    return {
      category: "未分類",
      summary: "能力は未確認（Discovery未実行）",
      basis: "不明",
    };
  }
  return { category: match[1], summary: match[2], basis: "名称から推定" };
}

export function assessConnection(connection) {
  if (connection.disabled) {
    return { status: "要確認", reason: "設定上無効、または利用停止として記録されている" };
  }
  if (connection.missingAuthReference) {
    return { status: "要認証", reason: "認証に使う環境変数を現在の実行環境で確認できない" };
  }
  if (!connection.transport || connection.transport === "不明") {
    return { status: "要確認", reason: "接続方式を設定から判定できない" };
  }
  return { status: "正常", reason: "静的設定は妥当（稼働・認証成功は未確認）" };
}

function worstAssessment(connections) {
  return connections
    .map(assessConnection)
    .sort((a, b) => STATUS_RANK.get(b.status) - STATUS_RANK.get(a.status))[0];
}

export function buildCatalog(connections, diagnostics = [], generatedAt = new Date()) {
  const groups = new Map();
  for (const raw of connections) {
    const name = safeName(raw.name);
    const transport = raw.transport || "不明";
    const key = `${name.toLocaleLowerCase("ja")}\u0000${transport}`;
    const connection = {
      client: raw.client,
      scope: raw.scope,
      transport,
      disabled: Boolean(raw.disabled),
      missingAuthReference: Boolean(raw.missingAuthReference),
    };
    const current = groups.get(key) || { name, transport, connections: [] };
    current.connections.push(connection);
    groups.set(key, current);
  }

  const servers = [...groups.values()].map((group) => {
    const assessment = worstAssessment(group.connections);
    return {
      id: Buffer.from(`${group.name}\u0000${group.transport}`).toString("base64url"),
      name: group.name,
      transport: group.transport,
      status: assessment.status,
      statusReason: assessment.reason,
      capability: inferCapability(group.name),
      connections: group.connections.map(({ client, scope }) => ({ client, scope })),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "ja"));

  const counts = { total: servers.length, normal: 0, auth: 0, review: 0 };
  for (const server of servers) {
    if (server.status === "正常") counts.normal += 1;
    else if (server.status === "要認証") counts.auth += 1;
    else counts.review += 1;
  }

  return {
    generatedAt: generatedAt.toISOString(),
    mode: "読取専用・静的診断",
    counts,
    servers,
    diagnostics,
  };
}
