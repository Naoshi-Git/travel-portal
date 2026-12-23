# 新規旅行テンプレート（欧州編・多都市対応）

`trips/_template/` は、Travel Portal Core に新しい旅行（欧州周遊、国内連泊など）を追加するための最小雛形です。

## 最短追加手順

1. ディレクトリを複製する
   ```bash
   cp -r trips/_template trips/europe-2026
   mkdir -p trips/europe-2026/assets/photos
   ```
2. `trips/europe-2026/data.json` と `trips/europe-2026/theme.css` を編集する
   - `id` をディレクトリ名（`europe-2026`）に合わせる。
   - `assets/photos/` へ CC/PD ライセンス確認済みの写真を配置し、`credits.photos` に著者・ライセンス・URL を記載する。
   - 国内旅行なら `map.tilePreset: "gsi"`、海外旅行なら `"international"` を使用する。
   - 公開リポジトリのため、予約確認コード・チケット URL・個人電話番号・同行者実名・決済明細は絶対に記載しない。
3. `trips/manifest.json` の `trips` 配列へ 1 エントリ追記する。
4. 移動経路を生成し、バリデーションでエラー 0 件を確認する。
   ```bash
   node scripts/build-routes.mjs europe-2026
   node scripts/validate-trips.mjs
   ```

## 主なデータフィールド

| キー | 役割 |
|---|---|
| `meta` | ブランド名、日程、テーマカラー、ガイドタブのラベル（`るるぶ` / `ガイド` 等） |
| `splash` | 初回起動時のスプラッシュ文言（`svgPath` は省略可） |
| `home` | ヒーロースライド、クイックボタン 4 枠、任意コールアウト、フォトモザイク、宿泊カード（任意 `meter` / `highlights`） |
| `spots[]` | 座標・説明・営業時間 `schedule[]`・任意 `guideChapterId` |
| `plan.days[]` | 任意 N 日。2日なら分割タブ、3日以上なら横スクロールピル。各日に任意 `courses[]` を定義可能 |
| `map` | `tilePreset` (`gsi` / `international`)、初期中心・ズーム、フィルタ、単一/複数ルート座標 |
| `guide` | 任意 `viewer`（高解像度章グリッド＋ズーム/パン）、任意 `matrix`（横スクロール早見表）、任意 `discoveries`、任意 `tips` |
| `terrain3d` | あれば 3Dフライトが有効になる。飛ぶ順番は `plan` から自動で決まる。`views` に地点 ID ごとの見え方（`range` 最も寄ったときの距離m / `tilt` 傾き / `lng`・`lat` 注視点 / `lift` 注視点の高さm / `sound` 近づいたときに流す環境音。`assets/sounds/` のファイル名で `waves`・`birds`・`stream`・`bells`・`taiko`）を書くと構図と音を調整できる。`range` は建物が立体で見える街や名所なら 220〜400、広い景色なら 600〜1200 が目安。移動中の引き具合は全旅行共通で `core/film.js` の `PULL` などで決まる。`music` は空撮で順に流す曲の配列（`assets/music/`） |
| `credits` | 写真の出典・ライセンス・地図/標高データのクレジット |
