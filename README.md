# Travel Portal

複数の旅行プランを共通の軽量 UI 骨格で切り替えて使える、モバイルファースト・PWA 対応の旅行ポータルです。
GitHub Pages のサブパス配信（リポジトリ改名や任意パス配備）に対応するため、すべての自サイト内リソース参照を `./` 相対パスに統一しています。

- 公開 URL: https://naoshi-git.github.io/travel-portal/（旧: `yamaguchi-trip-2026` から改名）
- 対応ビュー: ホーム / 予定表 / 地図（Google Maps） / 3Dフライト（Google 3D Maps） / ガイド
- Google が使えないとき（キー未設定・圏外・無料枠の上限）は、地図は Leaflet に自動で切り替わり、3Dフライトは入口ごと隠れます

## ディレクトリ構成

```text
.
├── index.html                  # ポータル兼アクティブ旅行ビュー（共通シェル）
├── 3d.html                     # 3Dフライト画面（共通シェル）
├── manifest.webmanifest        # PWA マニフェスト（相対パス）
├── sw.js                       # Network-First シェル + 画像オンデマンド Cache-First SW
├── core/
│   ├── tokens.css              # 共通デザイントークン（--tp-* テーマ変数）
│   ├── app.css                 # レイアウト・コンポーネント CSS
│   ├── 3d.css                  # 3Dフライト画面のスタイル
│   ├── utils.js                # 共通ユーティリティ（esc / safeHref / reduced-motion）
│   ├── app.js                  # ポータル切替・ホーム・予定・ボトムシート制御
│   ├── map.js                  # 地図タブの画面と操作
│   ├── map-google.js           # 2D 描画（Google Maps・主）
│   ├── map-leaflet.js          # 2D 描画（Leaflet・予備）
│   ├── google-maps.js          # Google Maps の読み込みと失敗検知
│   ├── maps-config.js          # API キーの差し込み口（実際のキーは書かない）
│   ├── itinerary.js            # 予定表から巡る順の地点リストを作る
│   ├── geo.js                  # 座標計算
│   ├── guide.js                # 画像ビューア・早見表・発見カード・フィルタ付き実用メモ
│   ├── pwa.js                  # PWA 導入ガイド・SW 登録・オンライン疎通確認付き更新
│   ├── 3d.js                   # 3Dフライト画面の組み立て
│   ├── film.js                 # 全行程の空撮カメラ軌道を計算（描画に依存しない）
│   ├── player.js               # 空撮の再生・一時停止・地点ごとの旋回
│   ├── sound.js                # 空撮の音（音楽、環境音、風切り音、自動再生の制限への対応）
│   └── fly-google.js           # 3D 描画（Google 3D Maps）と先読み
├── assets/
│   ├── icons/                  # 共通中立アイコン（コンパス・航路モチーフ）
│   └── vendor/leaflet/         # オフライン動作向け同梱 Leaflet 1.9.4
├── trips/
│   ├── manifest.json           # 旅行レジストリ
│   ├── yamaguchi-2026/         # 山口編（v10 相当・るるぶビューア・3Dフライト）
│   ├── akita-2026/             # 秋田編 PoC（5泊6日・318km ドライブ・3Dフライト）
│   ├── europe-2026/            # 欧州編 PoC（7カ国13都市＋バチカン・3Dフライト）
│   └── _template/              # 新規旅行テンプレート（欧州編・多都市対応）
└── scripts/
    ├── build-routes.mjs        # 予定表から移動経路と標高を生成（route.json）
    ├── dev-server.mjs          # 開発用キーを差し込むローカルサーバー
    └── validate-trips.mjs      # スキーマ・相対パス・実在・個人情報混入検証
```

## 新規旅行の追加手順（最短 3 ステップ）

1. `trips/_template/` を `trips/<trip-id>/` にコピーし、`data.json` と `theme.css`、写真を差し替えます。
   詳しくは [`trips/_template/README.md`](./trips/_template/README.md) を参照してください。
2. `trips/manifest.json` の `trips` 配列に新しい旅行エントリを追加します。
3. 移動経路を生成し、検証スクリプトを実行します。
   ```bash
   node scripts/build-routes.mjs <trip-id>
   node scripts/validate-trips.mjs
   ```

## URL パラメータ

- `./` : デフォルト旅行（または前回表示した旅行）を表示
- `./?trip=yamaguchi-2026` : 山口編を直接表示
- `./?trip=akita-2026` : 秋田編を直接表示
- `./?trip=europe-2026` : 欧州編を直接表示
- `./?view=portal` : 起動直後に旅行切替ポータルシートを開く
- `./3d.html?trip=<trip-id>` : 指定した旅行の 3Dフライトを開く

## 公開データ方針

このリポジトリは public で運用されます。予約確認コード、個人電話番号、メールアドレス、同行者の実名や私的関係、自宅周辺の地名、所属情報、個人会計・決済明細はコミットしません。`node scripts/validate-trips.mjs` が禁止語・携帯番号・メールアドレスの混入を自動検査します。

## ローカル確認

```bash
node scripts/dev-server.mjs                          # http://localhost:8123/
MAPS_KEY_FILE=/dev/null node scripts/dev-server.mjs  # Google なし（予備の地図）の確認
node scripts/validate-trips.mjs
```

開発用キーは `~/.config/travel-portal/maps-key.dev` に置きます（リポジトリには入れません）。

## Google Maps の設定と費用

Google Cloud に地図専用のプロジェクトを1つ用意して使います。無料枠は請求先アカウント単位で毎月リセットされます（2026年12月時点）。

| 用途 | 課金の単位 | 無料枠 | 設定した上限 |
|---|---|---|---|
| 地図タブ（Dynamic Maps） | 地図の生成 1 回 | 月 10,000 回 | 1 日 300 回 |
| 3Dフライト（Immersive Maps） | 3D 画面を開く 1 回 | 月 5,000 回 | 1 日 150 回 |

- 上限に毎日達しても無料枠を超えません（300 × 31 = 9,300、150 × 31 = 4,650）。上限に達すると、地図は予備に切り替わり、3Dフライトの入口は隠れます。
- 空撮の音楽（`assets/music/`）は Lyria 4 で生成した AI 音楽です。ファイルは生成元の情報を残すため加工していません。
- 空撮の効果音（`assets/sounds/`）の作者とライセンスは `assets/sounds/CREDITS.md` に記載しています。
- 予算アラート（月 100 円の 1% と 100%）は通知だけで、利用は止めません。止めるのは上の 1 日上限です。
- 公開用キーは公開サイトのドメイン、開発用キーは `http://localhost:8123/*` からだけ使えます。どちらも Maps JavaScript API と Map Tiles API 以外には使えません。
- 地図は一度作ったら使い回します（ライト用とダーク用で最大 2 枚）。タブの行き来や航空写真への切り替えでは回数は増えません。
- Routes API と Places API は使いません。経路は `build-routes.mjs` が OpenStreetMap のデータから事前に生成します。

## 公開

`main` への push で `.github/workflows/pages.yml` が検証と公開を行います。リポジトリの Secrets に `GOOGLE_MAPS_API_KEY`（公開用キー）を登録し、Pages の公開元を「GitHub Actions」にしておく必要があります。
地図用のキーは仕組み上ブラウザから見えるため、秘密にすることではなく、上の利用元の制限と 1 日上限で保護しています。

## ロールバック基準

共通骨格化前の安定版（山口編 v10）はコミット `8d7670c` です。
