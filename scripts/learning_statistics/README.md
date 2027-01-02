# 楽しい統計学 / Fun Statistics の紹介ページ

日英の紹介ページと、日本語・英語・スペイン語・韓国語のコラム（各9本と一覧）を静的HTMLとして生成します。ストア登録済みの `LearningStatistics/{ja,en}/app_introduction.html` と前回の `mean-and-median.html` はURLを維持しています。各言語の `columns/index.html` と `columns/*.html` 8本を加えて、計42ページです。スペイン語・韓国語の紹介ページは Flutter 側で作り、コラムへの入口だけをここで組み込みます。規約とプライバシーは生成対象外です。

## 更新するファイル

- 見出し、本文、FAQ、共有文は `ja.json` と `en.json` にあります。`es.json` と `ko.json` には、コラムと一覧で使う文だけがあります。共通のヘッダー・フッターは `layout.html.in`、ストアバッジは `stores.html.in`、LPの構成は `page.html.in` で管理します。グラフの数値、言語別設定、構造化データは `build.cjs` にあります。
- レイアウトは `LearningStatistics/statistics.css`、回答と解説の動作は `LearningStatistics/statistics.js`、キャラクターのまわりの挿絵は `LearningStatistics/images/landing/statistics.svg` を直接編集します。コーヒーの杯数は Flutter の `tool/figures/charts/lc3_800.py` の `image_2` に合わせています。
- Flutter の `marketing/landing/` は初版の生成元です。旧テンプレートの生成物や以前のサイト差分を一括でコピーすると新しいLPが消えます。ストア原稿を更新したときは、サイト側のJSONと照合し、画像は下記のスクリプトで更新します。Flutter の `build/` をブラウザから参照する必要はありません。

## LPと無料記事の役割

- 冒頭は数学に不安がある人に向けて、何をどのように学べるかを紹介します。グラフ、比較、確率の例を見たあと、3、4、5、6、7kgの荷物を5人で均等に分ける図に進みます。図の数字はWeb専用です。LPでは代表の3記事を案内しています。
- 記事は1ページで1つの疑問を解決します。無料の「はじめに」や一般的な統計の考え方を出発点に、Web用の数値や図、操作、説明を加えました。アプリの本文や練習問題の一括転載はしていません。続きの学習には、アプリの体系的な教材や練習、本人のデータを入力するツールを紹介します。
- 記事の並び、全言語共通のファイル名、次に読む記事の組み合わせと練習先は `columns/catalog.cjs` で管理します。追加時は各言語に同じキーの原稿、共通の本文テンプレート、挿絵、適切な遷移先を設定します。ヘッダーは一つの生成元なので、紹介と記事で配信案内を二重管理する必要はありません。

| 記事 | 教材との関係 | Webで試すこと |
| --- | --- | --- |
| study | はじめに lc1-100、500、600 | バス待ちの例と、初めの1週間の練習プラン |
| mean | lc1-200 の2店の記録 | 2日目を8〜40万円に動かし中央値と平均値を比較 |
| score | 標準化と偏差値の考え方に沿った架空の2教科 | 点数・平均・標準偏差から偏差値とzスコアを比較 |
| chart | lc1-200、410 のグラフの考え方 | 100杯と105杯を、縦軸の起点を変えて比較 |
| hist | ヒストグラムの基本 lc3-900 と独自の通学時間 | 階級を5分・10分に切り替え、各区間に入る人を確認 |
| box | 箱ひげ図と五数要約、数値の要約 | ひげを最大値まで伸ばす図と、外れ値を別に示す図を比較 |
| spread | lc1-500 の通学時間をもとにした独自データ | 記録全体の標準偏差（nで割る）を通学時間で比較 |
| cause | lc1-200、410、460 を踏まえた架空の販売例 | 広告あり・なしの差を気温でグループに分けて比較 |
| coin | 実験 coin_flips とつながる独自の確率計算 | 10回投げたときの「ちょうど」と「以上」を比較 |

数式を変えるときは、4言語の説明、図、操作、テストをまとめて確認します。コインの分布は公平で各試行が独立という仮定です。どのコラムもリンク、数値例、説明をHTMLに持ち、JavaScriptが無効でも結論まで読めます。

### 入門編の範囲

当面は各言語9本を目安にします。新しい検索語が既存の疑問と同じなら、記事の例や見出しを見直します。「偏差値60の割合」は偏差値のページ内で答え、正規分布を仮定する条件を明示しました。英語では z-score を入口にして、同じものさしで日本の偏差値も読めるようにしています。

- 偏差値とzスコアは入力値から直接計算し、表示時だけ丸めます。標準偏差が0以下の場合は計算を止めます。偏差値の計算機能はWeb用です。
- 箱ひげ図は10件のデータで、学校でよく習う方法とアプリの四分位数が一致します。外れ値は四分位範囲の1.5倍を超えた点。上限の32分を含み、33分から右ひげは22分に戻ります。
- ヒストグラムは下端を含み上端を含まない等幅の階級です。アプリの「数値の要約」では階級幅が自動で決まるため、Web上の幅の切り替えと区別します。
- 記事末の参考資料は各言語の原稿で `referenceTitle` と `referenceUrl` を対にして管理します。用語やアプリの挙動に変更があったときは本文も確認してください。

### 検索から読みに来た人にアプリを紹介する

- 記事は疑問への答えを先に置きます。ヘッダーと、実例の近くにある短いリンク（`appHint`）は同じページの `#download` に移動します。アプリの案内は結論の直後、関連記事より前です。ブラウザだけで試せる練習や出典も残します。
- 一覧と記事は `app-panel.html.in` を共用します。各記事の `toolHeading` と `toolInfo` は次にできること、`columns/catalog.cjs` の `screen` と `rule` は対応する画面と無料枠の種類です。日本語の画面幅が狭いときは見出しに指定した改行を使います。
- 配信前の案内では1.1の機能に予告を付け、ストアバッジの直前に今入手できる版を明記します。日本語の現行版でできることは各記事の `currentBenefit` に記載します。配信後はこの補足が消えます。
- `viewer.html.in` と `LearningStatistics/viewer.js` はLP・一覧・記事で画面の拡大表示を共有します。JavaScriptが無効でも画像へのリンクは残ります。
- 共通の `app_store_analytics.js` をそのまま使用します。`app_store_click` の `lp_path` は記事のcanonicalのパス、`link_position` は `download` です。計算欄の入力や結果はイベントに渡しません。クリック数とインストール数は区別します。

## 記事を更新するファイル

一覧は `columns.html.in`、リンクは `card.html.in`、記事の枠は `article.html.in` です。本文は `columns/{id}.html.in`、テキストは `columns/{id}-{ja,en,es,ko}.json` です。以前からある平均の記事のみ原稿は `article-{ja,en,es,ko}.json`、冒頭のグラフは `columns/shops.html.in` です。`LearningStatistics/article.css` と `article.js` は記事で共用します。挿絵は `LearningStatistics/images/landing/{id}.svg` にあるサイト独自の9点です。

言語ごとに一覧のcanonicalを `columns/` に統一します。確認用のローカルHTMLも直接開けるように、サイト内のリンクでは `columns/index.html` を明示します。4言語の相互リンク、パンくず、構造化データ（CollectionPage、ItemList、Article、BreadcrumbList）を生成します。新規ページはサイトマップにも追加してください。未追跡の間は `scripts/generate_sitemap.py` の `--include-page` に各HTMLのパスを渡せます。サイト全体を生成するときは、ほかの未コミットの変更にも注意してください。

## 1.1の配信状態と生成

サイトのルートで実行します。初期状態は予告版です。ストアで実際に両OSの配信が始まるまでは、審査や承認だけで公開後の案内に切り替えないでください。片方だけ配信する場合は言語ごとにストア別の案内を作ってください。

```sh
node scripts/learning_statistics/build.cjs
node scripts/learning_statistics/build.cjs --check
```

両OSで1.1の一般配信を確認した後の文面には、以降の生成・検査ともに `--released` を指定します。この操作はローカルのHTMLだけを変更します。公開、課金やストアの設定変更は行いません。

```sh
node scripts/learning_statistics/build.cjs --released
node scripts/learning_statistics/build.cjs --released --check
```

予告と配信後の違いは日英JSONの `preview` と `released`、構造化データの対応言語です。広告付き無料の条件とプレミアムの説明は Flutter の `store_listing/ios/{ja,en-US}/description.txt` に合わせています。プランや価格は購入前のアプリ内表示に誘導します。

## 素材と検査

隣の Flutter プロジェクトを読み取り専用の入力として使います。Node.js、Chrome、同プロジェクトの `marketing/` の依存関係（sharp、Playwright）が必要です。通常のHTML生成には Node.js だけで足ります。

```sh
APP=../../flutterWork/learning_statistics_takekapp
node scripts/learning_statistics/assets.cjs "$APP" --check
NODE_PATH="$APP/marketing/node_modules" node scripts/learning_statistics/test.cjs
```

画像を差し替えるときは Flutter の `marketing/README.md` に沿ってストア原本と横長画像、保存用修了証のライト版を用意し、`assets.cjs` の `--check` を `--write` に変えます。以下の28点だけを扱います。

- 数値の要約と相関と回帰直線は Flutter の画面確認用画像 `build/sim_audit/all/{ja,en}_360x640_1.0/{data_summary,regression}-4_all.png` から、入力と結果を示す先頭の列を使います。`tool-screens.cjs` に切り出す寸法があります。入力はアプリのサンプルです。
- Android phone の日英 slot 02・03・04・06・07・08 を可逆WebP化します。原本と横長画像は `marketing/candidate-images.json` と照合します。日英OGPには価格を含まない横長素材を使います。旧日本語OGPは残しています。
- 修了証は `build/awards_preview/{ja,en}_certificate_export_light.png` から横864pxで出力します。学習記録、バッジ、修了証、実験結果はサンプルです。
- 8人の勉強時間とテストの点数は `assets/content/media/{,en/}lc12-600-1.webp` を使用します。
- アプリアイコン、透過キャラクター、導入用SVG 3点、紙飛行機のバッジSVGを使います。

見出し書体は M PLUS Rounded 1c Black のサブセットです。ライセンスは `LearningStatistics/fonts/OFL.txt` にあります。新しい文字を見出しに加えた場合は、元のTTFと FontTools で再生成できます。

```sh
cat scripts/learning_statistics/*.json scripts/learning_statistics/columns/*.json > /tmp/learning-statistics-characters.txt
pyftsubset MPLUSRounded1c-Black.ttf --text-file=/tmp/learning-statistics-characters.txt --unicodes=U+0020-007E,U+00D7,U+2192 --flavor=woff --output-file=LearningStatistics/fonts/rounded.woff
```

一覧・記事では、本文に合わせた4言語の共有画像40点を使います。題名、フォント、挿絵が変わったら、サイト側の書体を更新した後、以下のコマンドで作成します。画像のバイト比較には同じOSとChromeが必要です。LPのストア横長画像は別管理です。

```sh
NODE_PATH="$APP/marketing/node_modules" node scripts/learning_statistics/cards.cjs --write
NODE_PATH="$APP/marketing/node_modules" node scripts/learning_statistics/cards.cjs --check
```

検査は一覧と各記事を4言語、LPを日英の2言語、9画面幅で行い、通常時と文字拡大時の横幅、記事のグラフ操作、言語切替、ストア計測、LPの各体験、記事からの復帰を確認します。公開URLをローカルファイルに割り当て、外部通信を遮断します。`node scripts/learning_statistics/test.cjs es ko 320 390` のように言語や画面幅を指定すると、分けて同時に実行できます。ストアクリックの計測は送信前のイベントを照合します。Flutter 側の `node marketing/landing/test.cjs "$SITE"` でも4言語の紹介ページを確認します。規約・サイトマップを含む1.1原稿と統合する際は、`python3 -B "$APP/tool/check_release_website.py" "$PWD"` で12ページを照合します。

## スペイン語・韓国語の紹介ページ

日英の紹介ページからスペイン語と韓国語の紹介ページに移動できます。この2言語の紹介ページは Flutter 側の `node marketing/landing/build.cjs` で生成し、`build/landing/site/LearningStatistics/` の `{es,ko}/app_introduction.html`、`images/{es,ko}/`、`landing.css`、`coins.js` を反映します。規約・ポリシーはサイト側で管理します。

- 日英のページにつなぐ言語は `build.cjs` の `imported` に書きます。リンク、hreflang、固定ストアバッジの組み込みは、この一覧を使います。
- コラムへの入口（ヘッダー、コインの実験の下、フッター）も `build.cjs` が組み込みます。Flutter 側から紹介ページを更新したら `build.cjs` を実行してください。組み込む場所が見つからないときは止まります。ヘッダーの入口は幅1200px以上だけに出します。
- この2言語の紹介ページにあるWeb上の練習はコインの実験だけなので、記事末の「練習に戻る」リンクもコインの記事だけに出します。
- 見出し書体のサブセットにはハングルとアクセント付きの文字がありません。この2言語のコラムと共有画像は端末の書体を使います。
- 「数値の要約」と「相関と回帰直線」の画面は、日英と同じ確認用画像から切り出します。`SIM_PREVIEW_DIR=<出力先> SIM_PREVIEW_ONLY=data_summary,regression SIM_PREVIEW_COND=es_360x640_1.0` を付けて Flutter の `tool/simulation_preview_test.dart` を実行し（韓国語は韓国語版のブランチで `ko_360x640_1.0`）、出力先を `assets.cjs` の3つめの引数に渡してください。
- スペイン語の小数点は「1.5」、4桁の数は区切りなし、5桁以上は空白で区切ります。アプリの表記と同じです。
- 韓国語は2026年12月31日に両OSで配信を確認し、配信後の文に切り替えました。配信前の言語をコラムに足すときは、サイト側の `build.cjs` の `upcoming` にその言語を書くと、アプリ案内が「近日対応」の文になります。配信を確認したら `upcoming` から外し、`inLanguage` に足し、`ja.json`・`en.json`・`es.json` の対応言語の名前も直します。
- ポルトガル語は紹介ページだけがあり、コラムはありません。`build.cjs` の `landingOnly` に書いた言語は、各言語の紹介ページからのリンクと hreflang、固定ストアバッジだけを組み込みます。コラムへの入口とコラムの言語リンクには出ません。アプリの配信前なので、紹介ページには「近日対応」の文が出ます。配信を確認したら、Flutter 側の `build.cjs` の `pt.upcoming` を消して生成し直し、`inLanguage` に `pt` を足し、各言語の対応言語の名前も直します。
- 幅801px以上では、項目と4つの言語ボタンが1段に収まるように、`statistics.css` の最後の設定で間隔を詰めています（幅1100pxまでは「アプリの中身」へのリンクを隠します）。言語を足すときは、幅320〜1600pxで段が増えないかを見てください。

## スマートフォンの固定ストアバッジ

5言語の紹介ページで、幅767px以下のときに冒頭のセクションを通過すると、画面下にストアバッジを表示します。ダウンロード欄が見えたときと、画面の拡大表示中は非表示です。コラムは対象外です。

- `LearningStatistics/store-dock.js` が冒頭のリンクを再利用します。共通計測の `app_store_click` の `link_position` は `mobile_dock` です。表示幅やホームバーの余白は `store-dock.css`、ミニ体験の回答後のスクロールは `statistics.js` にあります。
- 日英のほかの紹介ページをFlutter側から更新した後も、サイト側の `build.cjs` を実行してください。5言語の紹介ページに共通のCSSとJSを組み込みます。再生成後に同じオプションと `--check` で確認できます。
