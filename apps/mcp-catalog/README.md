# MCP能力カタログ PoC

CodexとClaude CodeのローカルMCP設定を読み取り、サーバー名・接続方式・静的状態・能力の推定・接続元を一覧にするmacOS向けPoCです。外部依存はなく、Node.js 22以降だけで動きます。

> この版は完全な読取専用です。MCPサーバーの起動、ネットワーク疎通、認証、Discovery、設定変更は行いません。

## 起動

```bash
cd /path/to/mcp-catalog
npm start
```

ブラウザで <http://127.0.0.1:4173> を開きます。終了は起動したターミナルで `Ctrl+C` です。

別ポートや、明示したプロジェクトの `.mcp.json` も読む場合:

```bash
npm start -- --port 4174 --project /path/to/project
```

## CLIとMarkdown出力

```bash
npm run scan
npm run export -- --output /path/to/mcp-catalog.md
```

出力先は利用者が指定した場合だけ書き込みます。生成ファイルの権限は所有者だけが読める `0600` です。

## 状態の意味

| 状態 | このPoCで確認したこと |
| --- | --- |
| 正常 | 接続方式を判定でき、静的な必須項目がある |
| 要認証 | 認証用の環境変数参照を現在の実行環境で確認できない |
| 要確認 | 無効設定、または接続方式を判定できない |

「正常」はMCPが起動する、認証済み、利用可能という保証ではありません。能力説明も名称ルールによる推定で、未知のものは「Discovery未実行」と表示します。

## 読む設定

- `~/.codex/config.toml`
- `~/.claude.json`
- `~/.claude/settings.json`
- `--project`で明示したディレクトリ直下の `.mcp.json`

コマンド、URL、引数、環境変数値、ヘッダー値、ローカルのフルパスは画面・API・CLI・Markdownへ出しません。

## テスト

```bash
npm run check
```

Node.js標準テストで、両設定形式、重複統合、状態判定、Markdown、入力非変更、localhost API、Canary Secret非露出を検証します。ネットワークbindが制限された実行環境では、localhostテストの許可が必要です。

## この版で扱わないこと

- MCP Discoveryと実際のTools・Resources・Prompts
- OAuth状態、到達性、プロセス起動可否の確認
- 設定の作成・同期・修正
- 履歴DB、能力差分、クラウド共有
- macOSアプリとしての署名・配布

企画判断と次の検証はObsidianの `MCP管理・能力カタログ_企画` に記録しています。

## ライセンス

自作のコード・資料は [MIT License](LICENSE) で公開しています。
外部ライブラリ・素材・フォントは各権利者のライセンスに従い、このMITライセンスでは再許諾しません。
ソース公開は、サービスの一般提供・ストア配布・本番運用の安全性を保証するものではありません。
