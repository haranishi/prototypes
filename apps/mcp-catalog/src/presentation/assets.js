export const INDEX_HTML = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>MCP能力カタログ</title>
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <main class="shell">
    <header class="hero">
      <div>
        <p class="eyebrow">LOCAL · READ ONLY</p>
        <h1>MCP能力カタログ</h1>
        <p class="lead">CodexとClaude Codeに接続したMCPを、安全な表示情報だけで棚卸しします。</p>
      </div>
      <div class="actions">
        <button id="refresh" type="button">再走査</button>
        <a class="button secondary" href="/api/markdown" download>Markdownを保存</a>
      </div>
    </header>

    <aside class="notice" role="note">
      <strong>静的診断です。</strong> サーバー起動、認証、外部接続、Discoveryは実行しません。「正常」は設定構造が妥当という意味です。
    </aside>

    <section class="metrics" aria-label="集計">
      <article><span>すべて</span><strong id="count-total">—</strong></article>
      <article class="ok"><span>正常</span><strong id="count-normal">—</strong></article>
      <article class="auth"><span>要認証</span><strong id="count-auth">—</strong></article>
      <article class="review"><span>要確認</span><strong id="count-review">—</strong></article>
    </section>

    <section class="toolbar" aria-label="絞り込み">
      <label>検索<input id="search" type="search" placeholder="名前・能力・接続元"></label>
      <label>状態<select id="status"><option value="">すべて</option><option>正常</option><option>要認証</option><option>要確認</option></select></label>
    </section>

    <p id="loading" role="status">設定を読み取っています…</p>
    <section id="catalog" class="catalog" aria-live="polite"></section>
    <section id="diagnostics" class="diagnostics" hidden></section>

    <details class="preview">
      <summary id="preview-toggle">Markdownプレビュー</summary>
      <pre id="markdown">開くと生成します。</pre>
    </details>
    <footer><span id="generated"></span><span>値・URL・コマンド・引数は表示しません</span></footer>
  </main>
  <script src="/app.js" defer></script>
</body>
</html>`;

export const APP_CSS = `
:root{font-family:Inter,"Hiragino Sans","Yu Gothic UI",sans-serif;color:#17211b;background:#edf2ed;line-height:1.55;--ink:#17211b;--muted:#607068;--panel:#fff;--line:#d8e0da;--green:#176f4b;--amber:#9c5d08;--red:#a13b36}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 12% 0,#dbece0 0,transparent 32rem),#edf2ed}.shell{width:min(1180px,calc(100% - 32px));margin:0 auto;padding:48px 0 32px}.hero{display:flex;justify-content:space-between;align-items:flex-end;gap:24px}.eyebrow{margin:0 0 8px;color:var(--green);font-size:.78rem;font-weight:800;letter-spacing:.16em}.hero h1{font-size:clamp(2rem,5vw,4rem);letter-spacing:-.055em;line-height:1;margin:0}.lead{max-width:680px;color:var(--muted);font-size:1.05rem}.actions{display:flex;gap:10px;flex-wrap:wrap}.button,button{appearance:none;border:0;border-radius:12px;background:var(--ink);color:white;padding:11px 15px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}.secondary{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px #9aaba0}.button:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #70b895;outline-offset:2px}.notice{margin:28px 0 20px;padding:14px 17px;border-left:4px solid var(--green);border-radius:8px;background:#f8fbf8;color:#405047}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.metrics article{padding:18px;border-radius:16px;background:var(--panel);box-shadow:0 12px 32px #294b3510}.metrics span{display:block;color:var(--muted);font-size:.82rem}.metrics strong{font-size:2rem}.metrics .ok strong{color:var(--green)}.metrics .auth strong{color:var(--red)}.metrics .review strong{color:var(--amber)}.toolbar{display:grid;grid-template-columns:1fr 220px;gap:12px;margin:24px 0 14px}.toolbar label{font-size:.78rem;font-weight:700;color:var(--muted)}input,select{display:block;width:100%;margin-top:5px;border:1px solid #bbc8bf;border-radius:11px;background:var(--panel);color:var(--ink);padding:10px 12px;font:inherit}.catalog{display:grid;gap:10px}.server{display:grid;grid-template-columns:minmax(180px,1fr) 150px 110px minmax(260px,1.5fr);gap:16px;align-items:center;padding:16px 18px;border:1px solid var(--line);border-radius:15px;background:var(--panel)}.server h2{font-size:1rem;margin:0 0 4px}.sources,.basis,.reason{color:var(--muted);font-size:.78rem}.capability{margin:0}.badge{display:inline-flex;border-radius:999px;padding:4px 9px;font-size:.77rem;font-weight:800}.badge.正常{background:#dff4e8;color:#126440}.badge.要認証{background:#f9e1df;color:#8a2f2b}.badge.要確認{background:#fff0d4;color:#86540b}.transport{font-size:.86rem}.diagnostics{margin-top:16px;padding:16px;border:1px solid #e6c58e;border-radius:14px;background:#fff7e8}.diagnostics h2{font-size:1rem;margin-top:0}.preview{margin-top:22px;border:1px solid var(--line);border-radius:14px;background:var(--panel);overflow:hidden}.preview summary{cursor:pointer;padding:14px 17px;font-weight:700}.preview pre{margin:0;padding:18px;overflow:auto;border-top:1px solid var(--line);background:#17211b;color:#e4eee7;font-size:.78rem}footer{display:flex;justify-content:space-between;gap:20px;margin-top:18px;color:var(--muted);font-size:.75rem}
@media(max-width:760px){.shell{width:min(100% - 20px,1180px);padding-top:28px}.hero{align-items:flex-start;flex-direction:column}.metrics{grid-template-columns:repeat(2,1fr)}.toolbar{grid-template-columns:1fr}.server{grid-template-columns:1fr 1fr}.server>div:last-child{grid-column:1/-1}footer{flex-direction:column}.actions{width:100%}.actions>*{flex:1;text-align:center}}
@media(prefers-color-scheme:dark){:root{color:#e4eee7;background:#101612;--ink:#e4eee7;--muted:#9eafa5;--panel:#18201b;--line:#324038;--green:#76d5a6;--amber:#f1bd67;--red:#ef8e88}body{background:radial-gradient(circle at 12% 0,#183524 0,transparent 32rem),#101612}.button,button{background:#e4eee7;color:#162019}.secondary{background:transparent;color:#e4eee7;box-shadow:inset 0 0 0 1px #607268}.notice{background:#18241c}.diagnostics{background:#2b2418;border-color:#66512d}input,select{border-color:#47574d}}
`;

export const APP_JS = `
let catalog = null;
const byId = (id) => document.getElementById(id);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function searchable(server) {
  return [server.name, server.transport, server.status, server.capability.summary,
    ...server.connections.flatMap((item) => [item.client, item.scope])].join(" ").toLocaleLowerCase("ja");
}

function render() {
  if (!catalog) return;
  const query = byId("search").value.trim().toLocaleLowerCase("ja");
  const status = byId("status").value;
  const root = byId("catalog");
  root.replaceChildren();
  const servers = catalog.servers.filter((server) => (!status || server.status === status) && (!query || searchable(server).includes(query)));
  for (const server of servers) {
    const card = element("article", "server");
    const identity = element("div");
    identity.append(element("h2", "", server.name));
    identity.append(element("div", "sources", server.connections.map((item) => item.client + "/" + item.scope).join("、")));
    card.append(identity);
    card.append(element("div", "transport", server.transport));
    const state = element("div");
    state.append(element("span", "badge " + server.status, server.status));
    state.append(element("div", "reason", server.statusReason));
    card.append(state);
    const ability = element("div");
    ability.append(element("p", "capability", server.capability.summary));
    ability.append(element("span", "basis", server.capability.category + " · " + server.capability.basis));
    card.append(ability);
    root.append(card);
  }
  if (!servers.length) root.append(element("p", "", "条件に合うMCPはありません。"));
}

async function load() {
  byId("loading").hidden = false;
  byId("refresh").disabled = true;
  try {
    const response = await fetch("/api/catalog", { cache: "no-store" });
    if (!response.ok) throw new Error("scan failed");
    catalog = await response.json();
    byId("count-total").textContent = catalog.counts.total;
    byId("count-normal").textContent = catalog.counts.normal;
    byId("count-auth").textContent = catalog.counts.auth;
    byId("count-review").textContent = catalog.counts.review;
    byId("generated").textContent = "走査: " + new Date(catalog.generatedAt).toLocaleString("ja-JP");
    const diagnostics = byId("diagnostics");
    diagnostics.replaceChildren();
    if (catalog.diagnostics.length) {
      diagnostics.hidden = false;
      diagnostics.append(element("h2", "", "読取上の注意"));
      for (const item of catalog.diagnostics) diagnostics.append(element("p", "", item.source + ": " + item.message));
    } else diagnostics.hidden = true;
    render();
  } catch {
    byId("catalog").replaceChildren(element("p", "", "設定を読み取れませんでした。ターミナルのエラーを確認してください。"));
  } finally {
    byId("loading").hidden = true;
    byId("refresh").disabled = false;
  }
}

byId("refresh").addEventListener("click", load);
byId("search").addEventListener("input", render);
byId("status").addEventListener("change", render);
byId("preview-toggle").addEventListener("click", async () => {
  if (byId("markdown").dataset.loaded) return;
  const response = await fetch("/api/markdown", { cache: "no-store" });
  byId("markdown").textContent = response.ok ? await response.text() : "生成できませんでした。";
  byId("markdown").dataset.loaded = "true";
});
load();
`;
