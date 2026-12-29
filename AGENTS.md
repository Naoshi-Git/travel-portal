# AGENTS.md

Travel Portal を編集・検証するエージェント向けの作業規約です。

## 構成と実装方針

- 外部 npm パッケージを使わないゼロ依存構成（`package.json`・`node_modules` なし）を維持します。同梱ライブラリは `assets/vendor/` 配下のみです。
- GitHub Pages のサブパス配信に対応するため、HTML・CSS・JS・JSON・マニフェスト内の自サイト内リソース参照はすべて `./` 始まりの相対パスで統一し、`/` 始まりのルート相対パスは使いません。
- 共通デザイントークンは `core/tokens.css` で管理し、旅行ごとの配色は `trips/<trip-id>/theme.css` の `@layer tokens` 内で `--tp-*` カスタムプロパティを上書きします（旧 `--ymg-*` 接頭辞は使用禁止）。
- 旅行データの追加・更新時は `trips/manifest.json` と `trips/<trip-id>/`（`data.json`、`theme.css`、`route.json`）の整合を保ちます。移動経路の再生成には `node scripts/build-routes.mjs <trip-id>` を使います。

## ローカル確認と必須検証

通常起動（`http://localhost:8123/`）に加え、Google Maps キーなしのフォールバック動作（Leaflet 地図切替・3Dフライト非表示）と静的検証を以下のコマンドで確認します。

```bash
node scripts/dev-server.mjs
MAPS_KEY_FILE=/dev/null node scripts/dev-server.mjs
node scripts/validate-trips.mjs
find . \( -name .git -o -name node_modules -o -name _site \) -prune -o -type f \( -name '*.js' -o -name '*.mjs' \) -exec sh -c 'for f do node --check "$f" || exit 1; done' sh {} +
```

## コミット禁止事項

- ビルド生成物の `_site/` やブラウザ操作出力の `.playwright-mcp/` はコミットしません。
- API キー（開発用キーは `~/.config/travel-portal/maps-key.dev` に配置しリポジトリ外で管理、`core/maps-config.js` のプレースホルダは書き換えない）やシークレット文字列を含めません。
- 公開リポジトリのため、予約確認コード、連絡先、同行者の実名や私的関係、自宅周辺の地名、所属情報、個人会計や決済明細などの個人情報は一切記載しません。
