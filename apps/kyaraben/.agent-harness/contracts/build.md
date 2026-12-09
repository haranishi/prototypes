目的: REQUIREMENTS.md の v1 を、依存ゼロの静的サイトとして作る（~/Projects/kyaraben）。
対象外: 公開・デプロイ、git の commit/push、依存パッケージの追加、~/Projects/kyaraben の外の変更。
変更範囲: index.html・app.js・app.css・lib/・shared/（hundred-days の正本を写す）・assets/・tools/・tests/・privacy.html・README.md。
成功条件: 受け入れ条件を満たし、単体テストと E2E が全件通る。体験とUIの採点がどちらも16/20以上で0点なし。
検証: node --test は実装者（Codex）が回す。E2E・撮影はメインの Claude が回し、採点は実装者と別のセッションが行う。
許可が必要な操作: commit・push・公開・外部送信。改善は最大3周。同じ指摘が2周続いたら本人へ返す。
