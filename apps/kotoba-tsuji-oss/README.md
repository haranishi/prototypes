# ことば辻 — OSS版

江戸風の日本語クロスワードです。交わるマスにひらがなを入れ、手習い・一人前・免許皆伝の3段階で遊べます。盤面は毎回組み立てます。

## 起動

```sh
npm install
npm run serve
```

表示されたローカルURLをブラウザで開きます。ゲーム本体に外部APIやサーバー側データベースはありません。
進行と設定はブラウザのローカル保存領域に残ります。共有リンクには挑戦用の盤面情報が入ります。

## テストと開発

```sh
npm run test:unit
npm run validate:words
npx playwright install chromium webkit
npm run test:e2e
```

ブラウザテストは、このプロジェクトにインストールした Playwright を使います。
単語・手作りのヒントは `data/words.js`、盤面生成は `lib/generator.js`、テスト用の単語は `tests/fixtures/` にあります。
設計の説明は `docs/ENGINE.md` と `docs/WORDS.md` を参照してください。

## 公開範囲とライセンス

このOSS版は、新規履歴のソース公開です。私用の指示・評価記録・調査メモは含めていません。
自作コード・ヒントは [MIT](LICENSE) です。外部フォント・開発用ライブラリには、それぞれの利用条件が適用されます。
Google Fonts の取得時には外部通信が発生します。第三者情報は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) に記載しています。
