# 泥棒潜入ゲーム 縦切り版

架空の非暴力ステルスパズル。1住宅・住人1人・2入口／2退路の灰箱で、
**下見 → 計画 → 侵入 → 逃走 → 結果** が一周するかだけを確かめるための試作。

企画の正本は Obsidian `02_notes/40_プロダクト企画/泥棒潜入ゲーム_企画/`。
市場判断・要件・画面遷移・5レイヤー設計・受入ゲート（G1〜G5）はそちらを読む。

## なぜこの形なのか

- **住宅を1軒に固定した**。2軒目を足すのは量産性ゲート（G4）を測るときで、
  それまでに物量を増やすと「AIが公平か」「下見が待ち時間になっていないか」の判定がぼやける。
- **Domain を Unity から切り離した**（`Assets/ThiefGame/Domain/`、`noEngineReferences: true`）。
  検知原因・5状態AI・下見記録・盗品・鍵パズルは、Unity を起動せずに実行して確かめられる。
  実際、Unity ライセンスが使えない状態でも判定核だけは検証できている。
- **Scene をほぼ空にした**。灰箱は実行時に `GameBootstrap` が組み立てる。
  Scene ファイルに配置を持たせると、差分が読めず量産試験でも比較しにくい。
- **鍵は中央帯を押す抽象パズル**にした。現実の解錠手順・防犯装置・住所・武器は入れない。
  ストア表記も「架空の非暴力ステルスパズル」で通す。

## 現在の検証状況（2026-08-14）

Unity ライセンスが未有効化のため、**Unity 上では一度もコンパイル・実行していない**。
代わりに Unity 同梱の Roslyn でオフライン検証済み。

| 範囲 | 状態 |
|---|---|
| 全アセンブリのコンパイル | OK（Domain / Runtime / Editor） |
| Domain のロジック | OK（33件 pass。検知20ケース・5状態遷移・下見記録） |
| Scene 生成・WebGL Build・起動・操作・フレームレート | **未実施** |
| G1〜G5 の受入ゲート | **未判定**（G1 の原因一致だけ機械判定を用意した） |

検証ツールは `/path/to/unity-offline-check/`。

```bash
cd /path/to/unity-offline-check
node check.mjs     /path/to/thief-infiltration-game
node run-tests.mjs /path/to/thief-infiltration-game
```

## Unity で動かす（ライセンス有効化後）

Unity Hub でサインインしてライセンスを取得してから、**1本ずつ順番に**実行する。
複数の Unity を同時に batchmode で起動すると Licensing Client が競合する（2026-08-13 に実害あり）。

```bash
UNITY=/Applications/Unity/Hub/Editor/6000.3.20f1/Unity.app/Contents/MacOS/Unity
$UNITY -batchmode -nographics -projectPath . -executeMethod ThiefGame.Editor.PrototypeBuilder.CreateSceneAndQuit -logFile /private/tmp/thief-scene.log
$UNITY -batchmode -nographics -projectPath . -runTests -testPlatform EditMode -testResults /private/tmp/thief-editmode.xml -logFile /private/tmp/thief-tests.log
$UNITY -batchmode -nographics -projectPath . -executeMethod ThiefGame.Editor.PrototypeBuilder.BuildWebGLAndQuit -logFile /private/tmp/thief-build.log
```

初回起動時に `com.unity.test-framework` と `com.unity.ugui` を取得するのでネットワークが必要。
WebGL Build は `Builds/WebGL` に出る。圧縮は切ってあるので素の HTTP サーバーで開ける。

## 落とし穴

- `Library` `Temp` `UnityLockfile` を手で消してライセンス障害を回避しない。壊れるだけで直らない。
- **Windows Build Support は未導入**。Windows ビルドはモジュール追加後の工程。
- 20ケースの ID・原因・発生源はログとHUDの分類追跡に使う。表示名へ置き換えない。
- G1〜G3 が未達のまま2軒目を作らない。物量で不合格を隠すと量産性の判定ができなくなる。

## ライセンス

自作のコード・資料は [MIT License](LICENSE) で公開しています。
外部ライブラリ・素材・フォントは各権利者のライセンスに従い、このMITライセンスでは再許諾しません。
ソース公開は、サービスの一般提供・ストア配布・本番運用の安全性を保証するものではありません。
