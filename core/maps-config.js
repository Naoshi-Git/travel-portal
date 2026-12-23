// 公開時に .github/workflows/pages.yml が GitHub Secrets の値へ置き換える。
// 実際のキーはここに書かない。未設定なら国土地理院などの既存タイルへ自動で切り替わる。
const INJECTED = '__GOOGLE_MAPS_API_KEY__';

export const GOOGLE_MAPS_API_KEY = INJECTED.startsWith('__') ? '' : INJECTED;
