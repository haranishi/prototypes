# prototypes

止まっている公開の試作と小さな道具を、1つのリポジトリにまとめて保管する置き場です。プロジェクトは `apps/<名前>/` に並び、それぞれ独立しています。

Paused public prototypes and small tools by the same maintainer, kept in one repository. Each project lives in `apps/<name>/` and stands on its own.

## 使い方

- 続きを作るときは、`apps/<名前>/` へ移ってから、そのフォルダの README の手順で動かします。
- このリポジトリでは、自動処理（Actions）を動かしていません。元の workflow はフォルダの中に残っていますが、動きません。
- 手入れを続けると決めたものは、ここから出して独立させるか、保守用のリポジトリ [haranishi/oss-apps](https://github.com/haranishi/oss-apps) へ移します。

## ライセンス

ライセンスはプロジェクトごとに違います。各フォルダの `LICENSE` と、あれば `NOTICE`・`THIRD_PARTY_NOTICES.md`・`LICENSES.txt` に従ってください。リポジトリ全体に掛かる1つのライセンスはありません。

## 入っているもの

| 名前 | 何か |
|---|---|
| [ai-dinner-match](apps/ai-dinner-match/) | 参加者をタグや予算でグループに分けて、晩ごはん会を組む試作（静的HTML） |
| [ai-export-to-obsidian-oss](apps/ai-export-to-obsidian-oss/) | 自分の AI 会話の書き出しを、手元で Markdown に変える Python の道具 |
| [airport-inspection-game](apps/airport-inspection-game/) | 空港の手荷物X線検査を題材にした Unity の試作 |
| [akita-rhythm-game](apps/akita-rhythm-game/) | 秋田の夏の灯りを題材にした、約36秒の1ボタンのリズムゲーム |
| [business-apps-rs](apps/business-apps-rs/) | 型のある業務アプリを作る Rust の土台（手元のブラウザ画面と SQLite） |
| [caromira-oss](apps/caromira-oss/) | 体型の表示と予測を学ぶための試作（精度と安全性は確かめていない） |
| [emerging-domain-radar](apps/emerging-domain-radar/) | 新しい技術用語と、空いていそうな .com を調べる手元用の Web アプリ |
| [kotoba-tsuji-oss](apps/kotoba-tsuji-oss/) | 江戸風の日本語クロスワード |
| [kyaraben](apps/kyaraben/) | 絵を1枚選ぶと、キャラ弁の材料・段取り・型紙を出す試作 |
| [listing-value-estimator](apps/listing-value-estimator/) | 出品するときの値付けを判定する試作（静的HTML） |
| [machi-oss](apps/machi-oss/) | 仮のデータで市区町村を比べる Next.js の試作 |
| [magtrace](apps/magtrace/) | 雑誌記事から言葉の歴史をたどる Web アプリの要件と画面設計 |
| [mcp-catalog](apps/mcp-catalog/) | 手元の MCP 設定を読んで、サーバーの接続方式と機能を一覧にする macOS の試作 |
| [menu-bar-pet](apps/menu-bar-pet/) | 好きな画像を macOS のメニューバーに置き、CPU の負荷で動かす Swift の試作 |
| [net-monitor-oss](apps/net-monitor-oss/) | macOS で回線の速さを測り、CSV にまとめるスクリプト |
| [nova-site](apps/nova-site/) | 架空の AI 機器「NOVA」のブランドサイト |
| [police-dog-detection-game](apps/police-dog-detection-game/) | 警察犬の匂い探知を題材にした Unity の試作 |
| [pricescope-oss](apps/pricescope-oss/) | 出品価格のチェッカーと査定履歴の試作 |
| [rep-gate](apps/rep-gate/) | 決めた時刻に画面を閉じ、カメラの前で筋トレすると開くスマホ依存対策の試作 |
| [seifu-toben](apps/seifu-toben/) | 国会会議録から政府の答弁を抜き出し、テーマごとの年表にする Web アプリ |
| [senkocal-oss](apps/senkocal-oss/) | Gmail の選考案内から予定の候補を作る、個人用の Apps Script |
| [sonomama-code-oss](apps/sonomama-code-oss/) | URL を端末の中で二次元コードにするブラウザ拡張 |
| [sutemail-oss](apps/sutemail-oss/) | 認証コードの受け取りに絞った使い捨てメールの試作（サービスは提供していない） |
| [tanalog-oss](apps/tanalog-oss/) | 本・マンガ・ゲームの棚とランキングを見せるモック |
| [thief-infiltration-game](apps/thief-infiltration-game/) | 暴力を使わない潜入パズルの Unity の試作 |
| [web3d-practice](apps/web3d-practice/) | Three.js でシェーダーと 3D ゲームを学ぶ練習集 |

どれを入れて、どれを外したかと、その理由は `.kiro/specs/public-consolidation/inventory.tsv` にあります。

## 元のリポジトリ

2026年12月に、26本の公開リポジトリ（`haranishi/<名前>`）をここへまとめました。履歴はそのまま持ってきています。コミット文の `haranishi/<名前>#番号` は、元のリポジトリの PR を指します。

元のリポジトリは、全ブランチと PR の記録の控えを取ったうえで消しました。元のリポジトリへのリンク（コミット文の PR 番号を含む）は開けません。過去の PR と Issue の記録は、保守者の控えにあります。
