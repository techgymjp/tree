// アプリに同梱する Web ファイルを www/ にまとめる。アプリ用は --app を付ける
// (GitHub Pages の Web 版はリポジトリのファイルをそのまま公開するので、このビルドは使わない)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const item of [
  'index.html', 'style.css', 'icon.svg', 'icon.png',
  'game.js', 'tree3d.js', 'scenes.js', 'audio.js', 'i18n.js', 'ads.js', 'vendor',
]) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true }); // 足りないファイルがあれば止まる

// Google Play 用のビルドでは本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
fs.writeFileSync(path.join(out, 'ads-config.js'), `// ビルド時に生成\nwindow.AD_MODE = '${mode}';\n`);
// タイトル画面に出すバージョン(CI では VERSION_NAME / VERSION_CODE を使う)
const version = process.env.VERSION_CODE
  ? `v${process.env.VERSION_NAME || require('../package.json').version} (build ${process.env.VERSION_CODE})`
  : 'dev';
fs.writeFileSync(path.join(out, 'build-info.js'), `// ビルド時に生成\nwindow.APP_VERSION = '${version}';\n`);

// アプリに入れるときは、Web 版だけの行(テスト用の window.game、SNS 用のタグ、Google Play へのリンク)を取り除く
const app = process.argv.includes('--app');
if (app) {
  for (const [file, re] of [['game.js', /@web-only/], ['index.html', /<meta (property="og:|name="twitter:)|@web-only/]]) {
    const f = path.join(out, file), lines = fs.readFileSync(f, 'utf8').split('\n'), kept = lines.filter((l) => !re.test(l));
    if (kept.length === lines.length) throw new Error(`${file} に Web 版だけの行が見つかりません`);
    fs.writeFileSync(f, kept.join('\n'));
  }
}
console.log(`built web assets into www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);
