# 設計：止まっている公開の試作を1か所にまとめる

## 決めたこと

- **まとめ先を新しく作った**：保守用の [haranishi/oss-apps](https://github.com/haranishi/oss-apps) は、Rust 製のアプリを手入れし続ける置き場で、検査と依存の更新をアプリごとに組んである。止まっている試作を混ぜると、何のための場所か分かりにくくなり、検査の設定も複雑になる。
- **自動処理を止めた**：止まっている試作に、検査や依存更新の自動 PR を走らせない。各アプリの workflow はフォルダの中に残るが、最上位の `.github/workflows` ではないので動かない。依存の脆弱性の通知だけは受け取る。
- **Dependabot のブランチは持ってこない**：機械が作った更新で、続きを作るときに作り直せる。中身は控えに残る。
- **作者欄は書き換えない**：元の公開リポジトリで見えていた履歴と同じにする。
- **入れたかどうかの判断**：止まっているかどうかは、`pushed_at` ではなく既定ブランチの最後のコミットで見る。`pushed_at` は Dependabot がブランチを更新しても進むため。

## 手順

第1弾・第2弾（保守者の別のリポジトリで行った同じ作業）と同じ方法で進める。

1. 元のリポジトリを丸ごと複製し、`git filter-repo --to-subdirectory-filter apps/<名前>` で置き場所を書き換える。コミット文の `#番号` も同時に書き換える
2. `git merge --allow-unrelated-histories --no-ff` で取り込む。マージの題は `<名前> を apps/<名前> へ取り込む（履歴つき）`
3. 中身（tree）、コミットの本数、作者と日時、コミット文が元と同じことを、全部の本数で確かめる
4. 秘密情報を gitleaks で走査する

## 公開中のもの

次の4本は、2026-09 に Cloudflare Pages へ手元から直接上げたページが今も表示される。GitHub とはつながっていないので、元のリポジトリを消しても止まらない。出し直すときは、`apps/<名前>/` から上げる。

| 名前 | ページ |
|---|---|
| ai-dinner-match | ai-dinner-match.pages.dev |
| akita-rhythm-game | akita-rhythm-game.pages.dev |
| listing-value-estimator | listing-value-estimator.pages.dev |
| rep-gate | rep-gate.pages.dev |

## 壊れやすい所

- GitHub のメールを公開しない設定では、先頭のコミットの作者が公開していないアドレスのブランチを送れない。その時は、中身を変えない空のコミットを先頭に足して送る。元の履歴は書き換えない。
- `business-apps-rs` の `docs/` には、測った時点のコミットの番号が書いてある。gitleaks が鍵と見なすことがあるが、秘密ではない。
