# クリスマスツリー大修理

絡まった電飾をほどき、3Dのクリスマスツリーをすべて点灯させるパズルゲームです。

公開URL: https://techgymjp.github.io/tree/ (GitHub Pages、`main` ブランチのルート)

Android 版: https://play.google.com/store/apps/details?id=jp.techgym.tree

- 全8ステージ+エンドレス、20言語対応
- ビルド不要の静的サイト。`python3 -m http.server` などで配信すれば動きます

| ファイル | 内容 |
|---|---|
| `game.js` | パズルのルール、画面、入力 |
| `tree3d.js` | 3Dツリーと飾りの生成 |
| `scenes.js` | ステージごとの場所(おうち、パン屋さん、学校など)の3D背景 |
| `audio.js` | BGM・効果音の生成(起動時に読み込み完了) |
| `i18n.js` | 20言語の文言 |
| `ads.js` | 広告(Android アプリのときだけ動く) |
| `android/` | Android アプリのプロジェクト(Capacitor) |
| `scripts/build-web.js` | アプリに同梱するファイルを `www/` にまとめる |
| `docs/store/` | Google Play の掲載文と画像 |
| `vendor/` | three.js 0.180.0(MIT License) |

BGM はパブリックドメインの「ジングルベル」「We Wish You a Merry Christmas」「きよしこの夜」です。

## Android アプリ

[Capacitor](https://capacitorjs.com/) でゲームのファイルをアプリに同梱しています(オフラインで遊べます)。構成は techgymjp/jet-fighter の `docs/ANDROID_PORTING.md` に合わせています。

- パッケージ名: `jp.techgym.tree`
- 縦画面固定・全画面・画面を消さない
- 戻るボタン: プレイ中は一時停止、一時停止中は再開、遊び方とステージ選択はトップへ、トップと結果画面ではアプリを終了
- 別のアプリに切り替えると一時停止し、音も止まる
- ホーム画面の名前は `android/app/src/main/res/values-<言語>/strings.xml`(20言語。既定は英語)

### 広告(AdMob)

Web 版には出ません。

| 種類 | 出す場面 |
|---|---|
| バナー | トップ・遊び方・一時停止・結果の画面の下(プレイ中とステージ選択では出さない) |
| 全画面 | ステージを選んで始めるとき、「もう一度」「次へ」、一時停止からの再開、遊び方・一時停止・結果からトップへ戻るとき(毎回) |
| リワード | 時間切れのとき、見ると同じ盤面のまま +30秒(1プレイ3回まで)。使うと星は1つになり、回数が結果とシェア文に出る |

- 本番の広告ユニット ID は `ads.js` の `UNITS.android.production`、アプリ ID は `android/app/src/main/res/values/strings.xml` の `admob_app_id`(どちらも設定済み。ID が空の種類は本番ビルドで出ない)
- 動作確認用 APK はテスト広告、Google Play 用の AAB は本番の広告

### ビルド

GitHub Actions(`.github/workflows/android.yml`)が行います。`main` のビルドは Release に載ります。

- リリース画面: https://github.com/techgymjp/tree/releases/tag/android-latest
- APK 直接: https://github.com/techgymjp/tree/releases/latest/download/tree.apk

<img src="docs/apk-qr.png" alt="リリース画面の QR コード" width="180">

GitHub Secrets に `ANDROID_KEYSTORE_BASE64` / `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_ALIAS` / `ANDROID_KEY_PASSWORD` を登録すると、署名付き AAB が Artifact の `tree-release-aab` にできます。

手元で試すとき: `npm ci` → `npm run android:sync` → `npm run android:open`(Android Studio が必要)。

## ライセンス

著作権はテックジム株式会社に帰属します(All rights reserved)。許可なく複製・改変・再配布すること、Web サイトやアプリとして公開・販売すること、名前・ロゴ・アイコン・画像を使うことを禁止します。
テックジムの受講生が学習目的で複製・改変することは許可しますが、アプリストアでの公開・広告の掲載・販売などの商用利用は禁止し、著作権表示を残してください。
同梱の three.js は MIT License です。詳しくは [LICENSE](LICENSE) を見てください。
