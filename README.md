# クリスマスツリー大修理

絡まった電飾をほどき、3Dのクリスマスツリーをすべて点灯させるパズルゲームです。

公開URL: https://techgymjp.github.io/tree/ (GitHub Pages、`main` ブランチのルート)

- 全8ステージ+エンドレス、20言語対応
- ビルド不要の静的サイト。`python3 -m http.server` などで配信すれば動きます

| ファイル | 内容 |
|---|---|
| `game.js` | パズルのルール、画面、入力 |
| `tree3d.js` | 3Dツリーと飾りの生成 |
| `scenes.js` | ステージごとの場所(おうち、パン屋さん、学校など)の3D背景 |
| `audio.js` | BGM・効果音の生成(起動時に読み込み完了) |
| `i18n.js` | 20言語の文言 |
| `vendor/` | three.js 0.180.0(MIT License) |

BGM はパブリックドメインの「ジングルベル」「We Wish You a Merry Christmas」「きよしこの夜」です。
