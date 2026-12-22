# Travel Portal

複数の旅行プランを共通の軽量 UI 骨格で切り替えて使える、モバイルファースト・PWA 対応の旅行ポータルです。
GitHub Pages のサブパス配信（リポジトリ改名や任意パス配備）に対応するため、すべての自サイト内リソース参照を `./` 相対パスに統一しています。

- 公開 URL: https://naoshi-git.github.io/travel-portal/（旧: `yamaguchi-trip-2026` から改名）
- 対応ビュー: ホーム / 予定表 / 2D マップ（Leaflet） / 3D 地形（MapLibre GL） / ガイド

## ディレクトリ構成

```text
.
├── index.html                  # ポータル兼アクティブ旅行ビュー（共通シェル）
├── 3d.html                     # データ駆動 3D 地形ビュー（共通シェル）
├── manifest.webmanifest        # PWA マニフェスト（相対パス）
├── sw.js                       # Network-First シェル + 画像オンデマンド Cache-First SW
├── core/
│   ├── tokens.css              # 共通デザイントークン（--tp-* テーマ変数）
│   ├── app.css                 # レイアウト・コンポーネント CSS
│   ├── 3d.css                  # 3D 地形 HUD スタイル
│   ├── utils.js                # 共通ユーティリティ（esc / safeHref / reduced-motion）
│   ├── app.js                  # ポータル切替・ホーム・予定・ボトムシート制御
│   ├── map.js                  # Leaflet マップ（GSI / Esri+OSM・地域フィルタ対応）
│   ├── guide.js                # 画像ビューア・早見表・発見カード・フィルタ付き実用メモ
│   ├── pwa.js                  # PWA 導入ガイド・SW 登録・オンライン疎通確認付き更新
│   └── 3d.js                   # 3D 地形エンジン（GSI DEM / AWS Terrarium・シーン別誇張）
├── assets/
│   ├── icons/                  # 共通中立アイコン（コンパス・航路モチーフ）
│   └── vendor/leaflet/         # オフライン動作向け同梱 Leaflet 1.9.4
├── trips/
│   ├── manifest.json           # 旅行レジストリ
│   ├── yamaguchi-2026/         # 山口編（v10 相当・るるぶビューア・3D 地形）
│   ├── akita-2026/             # 秋田編 PoC（5泊6日・318km ドライブ・3D 地形）
│   ├── europe-2026/            # 欧州編 PoC（7カ国13都市＋バチカン・国際タイル・Terrarium 3D）
│   └── _template/              # 新規旅行テンプレート（欧州編・多都市対応）
└── scripts/
    └── validate-trips.mjs      # スキーマ・相対パス・実在・個人情報混入検証
```

## 新規旅行の追加手順（最短 3 ステップ）

1. `trips/_template/` を `trips/<trip-id>/` にコピーし、`data.json` と `theme.css`、写真を差し替えます。
   詳しくは [`trips/_template/README.md`](./trips/_template/README.md) を参照してください。
2. `trips/manifest.json` の `trips` 配列に新しい旅行エントリを追加します。
3. 検証スクリプトを実行します。
   ```bash
   node scripts/validate-trips.mjs
   ```

## URL パラメータ

- `./` : デフォルト旅行（または前回表示した旅行）を表示
- `./?trip=yamaguchi-2026` : 山口編を直接表示
- `./?trip=akita-2026` : 秋田編を直接表示
- `./?trip=europe-2026` : 欧州編を直接表示
- `./?view=portal` : 起動直後に旅行切替ポータルシートを開く
- `./3d.html?trip=<trip-id>` : 指定した旅行の 3D 地形ビューを開く

## 公開データ方針

このリポジトリは public で運用されます。予約確認コード、個人電話番号、メールアドレス、同行者の実名や私的関係、自宅周辺の地名、所属情報、個人会計・決済明細はコミットしません。`node scripts/validate-trips.mjs` が禁止語・携帯番号・メールアドレスの混入を自動検査します。

## ローカル確認

```bash
python3 -m http.server 8000
node scripts/validate-trips.mjs
```

## ロールバック基準

共通骨格化前の安定版（山口編 v10）はコミット `8d7670c` です。
