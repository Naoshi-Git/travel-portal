/* ==========================================================================
   YAMAGUCHI 2026–27 — Grounded Trip Data & Direct Rurubu 2027 Drive Links
   ========================================================================== */

const driveView = (id) => `https://drive.google.com/file/d/${id}/view`;
const driveThumb = (id) => `https://drive.google.com/thumbnail?id=${id}&sz=w1200`;

export const RURUBU_FULL_PDF_URL = driveView('1XL-vuw-MvsKT03ewvhs73ZOIleOekW_q');

export const RURUBU_CHAPTERS = [
  { id: 'p50', label: '角島大橋', page: 'P.50', fileId: '1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV', thumbUrl: driveThumb('1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV'), viewUrl: driveView('1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV') },
  { id: 'p38', label: '瓦そば', page: 'P.38', fileId: '1nfWNJaB1wiCA87YbE3umSPfpx9AoEm6P', thumbUrl: driveThumb('1nfWNJaB1wiCA87YbE3umSPfpx9AoEm6P'), viewUrl: driveView('1nfWNJaB1wiCA87YbE3umSPfpx9AoEm6P') },
  { id: 'p101', label: '元乃隅神社', page: 'P.101', fileId: '1CqLJld7Yh4zB7a54qkBkuMegLHTV34rK', thumbUrl: driveThumb('1CqLJld7Yh4zB7a54qkBkuMegLHTV34rK'), viewUrl: driveView('1CqLJld7Yh4zB7a54qkBkuMegLHTV34rK') },
  { id: 'p105', label: '長門湯本街', page: 'P.105', fileId: '1rxxznIiiFlNfAJWUbnFCXlp069ijpQkj', thumbUrl: driveThumb('1rxxznIiiFlNfAJWUbnFCXlp069ijpQkj'), viewUrl: driveView('1rxxznIiiFlNfAJWUbnFCXlp069ijpQkj') },
  { id: 'p106', label: '山村別館', page: 'P.106', fileId: '1GAw0kJejmWFwoc7tjDubjV3CpLMjS20n', thumbUrl: driveThumb('1GAw0kJejmWFwoc7tjDubjV3CpLMjS20n'), viewUrl: driveView('1GAw0kJejmWFwoc7tjDubjV3CpLMjS20n') },
  { id: 'p54', label: '秋吉台', page: 'P.54', fileId: '1Pd1db-ptuy9sOhcc-TdJrMrCjRALekwE', thumbUrl: driveThumb('1Pd1db-ptuy9sOhcc-TdJrMrCjRALekwE'), viewUrl: driveView('1Pd1db-ptuy9sOhcc-TdJrMrCjRALekwE') },
  { id: 'p56', label: '秋芳洞', page: 'P.56', fileId: '1qpGj1c_EhdkqpqYlNkI_RwPwmM7ASK1G', thumbUrl: driveThumb('1qpGj1c_EhdkqpqYlNkI_RwPwmM7ASK1G'), viewUrl: driveView('1qpGj1c_EhdkqpqYlNkI_RwPwmM7ASK1G') },
  { id: 'p84', label: '萩・松陰', page: 'P.84', fileId: '1ytl3Vy6tiUvuD-fNMpFyV6zzfKHmR4wu', thumbUrl: driveThumb('1ytl3Vy6tiUvuD-fNMpFyV6zzfKHmR4wu'), viewUrl: driveView('1ytl3Vy6tiUvuD-fNMpFyV6zzfKHmR4wu') },
  { id: 'p72', label: '錦帯橋', page: 'P.72', fileId: '1Kjr0g55JRyTiaeGy_Au_yaKWXONw0zAY', thumbUrl: driveThumb('1Kjr0g55JRyTiaeGy_Au_yaKWXONw0zAY'), viewUrl: driveView('1Kjr0g55JRyTiaeGy_Au_yaKWXONw0zAY') }
];

export const TRIP_META = {
  brand: 'YAMAGUCHI',
  dateRangeEn: '2026.12.31 Thu – 2027.01.01 Fri',
  departureIso: '2026-12-31T07:30:00+09:00',
  rurubuDriveUrl: 'https://drive.google.com/drive/folders/13G2ltYMhl8HLehyETmotnjBhTaBvF4Tz?usp=sharing',
  ryokan: {
    name: 'ゆとりの宿 山村別館',
    url: 'https://y-bekkan.jp/yamamurabekkann',
    tel: '0837-25-3011',
    address: '山口県長門市深川湯本533-1',
    checkin: '15:00',
    checkout: '10:00',
    features: 'pH9.7 源泉かけ流し・星空の露天風呂・バレルサウナ・無料足湯'
  }
};

export const HERO_SLIDES = [
  { spotId: 'tsunoshima-bridge', photo: './assets/photos/tsunoshima-bridge.jpg', tag: '角島大橋' },
  { spotId: 'motonosumi', photo: './assets/photos/motonosumi.jpg', tag: '元乃隅神社' },
  { spotId: 'yamamura-bekkan', photo: './assets/photos/nagato-onsen-town.jpg', tag: '長門湯本温泉' },
  { spotId: 'akiyoshido', photo: './assets/photos/akiyoshido.jpg', tag: '秋芳洞' }
];

export const SPOTS = [
  {
    id: 'tsunoshima-bridge',
    name: '角島大橋・海士ヶ瀬公園',
    shortName: '角島大橋',
    category: 'scenic',
    must: true,
    day: 1,
    lat: 34.347773,
    lng: 130.895461,
    photo: './assets/photos/tsunoshima-bridge.jpg',
    rurubuPage: 'P.50',
    rurubuChapterId: 'p50',
    rurubuUrl: driveView('1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV'),
    tagline: '全長1,780m・コバルトブルーの海を渡る絶景橋',
    desc: '本州と角島を結ぶ通行無料の絶景橋。本州側高台「海士ヶ瀬公園」のウッドデッキが王道撮影スポット（無料駐車場46台）。橋上は駐停車禁止。',
    hours1231: '24時間通行可',
    hours0101: '24時間通行可',
    status1231: 'open',
    status0101: 'open',
    address: '山口県下関市豊北町大字神田附野3464-2',
    tel: '083-786-0234',
    officialUrl: 'https://yamaguchi-tourism.jp/spot/detail_11030.html'
  },
  {
    id: 'tsunoshima-lighthouse',
    name: '角島灯台公園・和食処 夢岬',
    shortName: '角島灯台',
    category: 'scenic',
    must: false,
    day: 1,
    lat: 34.352493,
    lng: 130.841049,
    photo: './assets/photos/tsunoshima-lighthouse.jpg',
    rurubuPage: 'P.50',
    rurubuChapterId: 'p50',
    rurubuUrl: driveView('1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV'),
    tagline: '明治9年初点灯・総御影石造りの洋式灯台',
    desc: '角島の西端に立つ石造り灯台（冬季参観 9:00–16:30・無休／荒天時中止あり）。※灯台公園の展望ギャラリーは木曜定休のため12/31は休館。',
    hours1231: '灯台 9:00–16:30',
    hours0101: '灯台 9:00–16:30',
    status1231: 'open',
    status0101: 'open',
    address: '山口県下関市豊北町大字角島2343-2',
    tel: '083-786-0108',
    officialUrl: 'https://yamaguchi-tourism.jp/spot/detail_11030.html'
  },
  {
    id: 'kawarasoba-takase',
    name: '元祖 瓦そば たかせ（川棚本館・南本館）',
    shortName: '瓦そば たかせ',
    category: 'food',
    must: true,
    day: 1,
    lat: 34.1465,
    lng: 130.922306,
    photo: './assets/photos/kawarasoba.jpg',
    rurubuPage: 'P.38',
    rurubuChapterId: 'p38',
    rurubuUrl: driveView('1nfWNJaB1wiCA87YbE3umSPfpx9AoEm6P'),
    tagline: '熱々の瓦で焼く茶そば発祥の名店（12/31営業）',
    desc: '昭和36年創業、川棚温泉発祥の元祖瓦そば。2026/12/16公式発表で12/31（木）は川棚本館・南本館とも10:30–17:00（最終受付16:30・一部限定メニュー）で営業、1/1は店休日。',
    hours1231: '10:30–17:00 (LO16:30)',
    hours0101: '1/1 店休日',
    status1231: 'open',
    status0101: 'closed',
    address: '山口県下関市豊浦町大字川棚5429',
    tel: '083-772-2680',
    officialUrl: 'https://www.kawarasoba.jp/'
  },
  {
    id: 'houhoku-michinoeki',
    name: '道の駅 北浦街道 豊北',
    shortName: '道の駅 豊北',
    category: 'food',
    must: false,
    day: 1,
    lat: 34.310601,
    lng: 130.888632,
    photo: './assets/photos/tsunoshima-bridge.jpg',
    rurubuPage: 'P.50',
    rurubuChapterId: 'p50',
    rurubuUrl: driveView('1K9kWWsqBczG4xHHif9DY4sUcP7hQgVGV'),
    tagline: '角島手前・年末年始も無休の展望道の駅',
    desc: '角島大橋から車約5分。大晦日も10:00–15:00（レストランLO14:00）、元日も10:00–17:00で休まず営業する頼もしいランチ＆土産拠点。',
    hours1231: '10:00–15:00 (LO14:00)',
    hours0101: '10:00–17:00 (LO16:00)',
    status1231: 'warn',
    status0101: 'open',
    address: '山口県下関市豊北町大字神田上314-1',
    tel: '083-786-0111',
    officialUrl: 'https://michinoeki-houhoku.jp/'
  },
  {
    id: 'motonosumi',
    name: '元乃隅神社・龍宮の潮吹',
    shortName: '元乃隅神社',
    category: 'scenic',
    must: true,
    day: 1,
    lat: 34.419752,
    lng: 131.062739,
    photo: './assets/photos/motonosumi.jpg',
    rurubuPage: 'P.101',
    rurubuChapterId: 'p101',
    rurubuUrl: driveView('1CqLJld7Yh4zB7a54qkBkuMegLHTV34rK'),
    tagline: '123基の朱色鳥居×日本海・冬の龍宮の潮吹',
    desc: '123基の朱色鳥居と冬の「龍宮の潮吹」が圧巻の絶景スポット。12〜2月は土日祝含め参拝可（9:30–16:30・駐車場/売店営業）。【重要・公式情報】鳥居修繕工事（2027年春以降まで）のため現在鳥居はくぐれず、龍宮の潮吹側からの鑑賞となります。また高さ6mの賽銭箱は撤去済みです。',
    hours1231: '9:30–16:30（鳥居工事中）',
    hours0101: '9:30–16:30（鳥居工事中）',
    status1231: 'warn',
    status0101: 'warn',
    address: '山口県長門市油谷津黄498',
    tel: '0837-26-0708',
    officialUrl: 'https://nanavi.jp/news/32692/'
  },
  {
    id: 'yamamura-bekkan',
    name: '長門湯本温泉 ゆとりの宿 山村別館',
    shortName: '山村別館（宿）',
    category: 'stay',
    must: true,
    day: 1,
    lat: 34.330829,
    lng: 131.17349,
    photo: './assets/photos/nagato-onsen-town.jpg',
    rurubuPage: 'P.106',
    rurubuChapterId: 'p106',
    rurubuUrl: driveView('1GAw0kJejmWFwoc7tjDubjV3CpLMjS20n'),
    tagline: '創業1925年の老舗宿・pH9.7源泉かけ流し',
    desc: '英国BBC「2027年に行くべき世界の20か所」選出の長門湯本温泉の老舗旅館。星空の洋風露天風呂、バレルサウナ、無料足湯を完備。音信川沿いの散策エリアへも徒歩圏内。',
    hours1231: 'IN 15:00 / 会席夕食',
    hours0101: '朝食 / OUT 10:00',
    status1231: 'open',
    status0101: 'open',
    address: '山口県長門市深川湯本533-1',
    tel: '0837-25-3011',
    officialUrl: 'https://y-bekkan.jp/yamamurabekkann'
  },
  {
    id: 'onto-nagato',
    name: '長門湯本温泉 恩湯（おんとう）＆音信川',
    shortName: '恩湯・音信川',
    category: 'stay',
    must: false,
    day: 1,
    lat: 34.3272,
    lng: 131.1712,
    photo: './assets/photos/nagato-yumoto.jpg',
    rurubuPage: 'P.105',
    rurubuChapterId: 'p105',
    rurubuUrl: driveView('1rxxznIiiFlNfAJWUbnFCXlp069ijpQkj'),
    tagline: 'BBC絶賛・岩盤から湧き出る開湯600年の元湯',
    desc: '泉源の真上に建ち、岩盤から湧くお湯を眺めながら浸かれる立ち寄り湯。竹林の階段や川床テラスのそぞろ歩きも心地よい。',
    hours1231: '例年10:00–18:00（要確認）',
    hours0101: '例年8:00–22:00（要確認）',
    status1231: 'open',
    status0101: 'open',
    address: '山口県長門市深川湯本2265',
    tel: '0837-25-4100',
    officialUrl: 'https://yumotoonsen.com/'
  },
  {
    id: 'taineiji',
    name: '大寧寺（たいねいじ）',
    shortName: '大寧寺',
    category: 'day2',
    must: false,
    day: 2,
    lat: 34.328222,
    lng: 131.162833,
    photo: './assets/photos/taineiji.jpg',
    rurubuPage: 'P.105',
    rurubuChapterId: 'p105',
    rurubuUrl: driveView('1rxxznIiiFlNfAJWUbnFCXlp069ijpQkj'),
    tagline: '長門湯本の泉源を守る1410年創建の古刹',
    desc: '山村別館から車約3分。長門湯本温泉を発見した和尚ゆかりの名刹で、元旦の静かな初詣に最適。',
    hours1231: '境内自由',
    hours0101: '初詣 終日開放',
    status1231: 'open',
    status0101: 'open',
    address: '山口県長門市深川湯本門前1074-1',
    tel: '0837-25-3469',
    officialUrl: 'https://yamaguchi-tourism.jp/feature/bbc-nagatoyumoto'
  },
  {
    id: 'akiyoshido',
    name: '秋芳洞・秋吉台カルスト展望台',
    shortName: '秋芳洞・秋吉台',
    category: 'day2',
    must: false,
    day: 2,
    lat: 34.227,
    lng: 131.304532,
    photo: './assets/photos/akiyoshido.jpg',
    rurubuPage: 'P.56',
    rurubuChapterId: 'p56',
    rurubuUrl: driveView('1qpGj1c_EhdkqpqYlNkI_RwPwmM7ASK1G'),
    tagline: '元旦も通常営業・洞内17℃で暖かい巨大鍾乳洞',
    desc: '年中無休（9:00–16:30受付）で元旦も通常営業。12/30〜1/3は限定カラーライトアップ「光響FANTASY」（①10:00–12:00 / ②14:00–16:00）開催。洞内は冬でも17℃と暖かく、正面入口から300mは車椅子可。',
    hours1231: '9:00–16:30',
    hours0101: '9:00–16:30（ライトアップ）',
    status1231: 'open',
    status0101: 'open',
    address: '山口県美祢市秋芳町秋吉3449-1',
    tel: '0837-62-0115',
    officialUrl: 'https://karusuto.com/spot-information/akiyoshido/'
  },
  {
    id: 'shoin-shrine',
    name: '萩・松陰神社 ＆ 松下村塾',
    shortName: '萩・松陰神社',
    category: 'day2',
    must: false,
    day: 2,
    lat: 34.412119,
    lng: 131.418288,
    photo: './assets/photos/shoin-shrine.jpg',
    rurubuPage: 'P.84',
    rurubuChapterId: 'p84',
    rurubuUrl: driveView('1ytl3Vy6tiUvuD-fNMpFyV6zzfKHmR4wu'),
    tagline: '世界遺産「松下村塾」と明治維新ゆかりの初詣',
    desc: '長門湯本から車約35分。松陰神社境内は終日参拝可、宝物殿至誠館も9:00–17:00無休。萩・明倫学舎も12/31・1/1とも10:00–16:00開館（1/1–3は2号館先着100名におもち進呈）。',
    hours1231: '境内自由',
    hours0101: '初詣（明倫学舎10–16時）',
    status1231: 'open',
    status0101: 'open',
    address: '山口県萩市椿東1537',
    tel: '0838-22-4643',
    officialUrl: 'https://www.hagishi.com/'
  },
  {
    id: 'kintaikyo',
    name: '岩国・錦帯橋',
    shortName: '錦帯橋',
    category: 'day2',
    must: false,
    day: 2,
    lat: 34.167558,
    lng: 132.178347,
    photo: './assets/photos/kintaikyo.jpg',
    rurubuPage: 'P.72',
    rurubuChapterId: 'p72',
    rurubuUrl: driveView('1Kjr0g55JRyTiaeGy_Au_yaKWXONw0zAY'),
    tagline: '五連の木造アーチ橋・元旦ロープウエー特別運転',
    desc: '山陽道・岩国ICから車約10分。24時間渡橋可能（大人500円）。岩国城ロープウエーは12/31 14:00〜運休、元旦は6:30–17:00初日の出早朝運転（紅葉谷登山道は土砂崩れ通行止めのためロープウエー利用）。',
    hours1231: '24時間渡橋可',
    hours0101: '24時間（ロープウエー6:30–）',
    status1231: 'open',
    status0101: 'open',
    address: '山口県岩国市岩国1丁目',
    tel: '0827-41-1477',
    officialUrl: 'https://kankou.iwakuni-city.net/'
  }
];

export const ITINERARY_DAY1 = {
  routeLabel: '往路：角島・元乃隅 → 長門湯本',
  metrics: '約385km · 車約5.5h',
  stops: [
    {
      time: '07:30',
      spotId: null,
      title: '出発',
      desc: 'ゆとりペースで山口・日本海側へ。',
      badge: { text: 'START', type: 'rurubu' },
      nextTransit: '山陽道・中国道 約4h15m（宮島SA・美東SAで2回休憩）'
    },
    {
      time: '11:45',
      spotId: 'kawarasoba-takase',
      title: 'ランチ：元祖 瓦そば たかせ',
      desc: '12/31営業の川棚店で熱々の瓦そば。角島直行なら道の駅豊北（15時閉店）。',
      badge: { text: '12/31 営業○', type: 'open' },
      nextTransit: '国道191号 約30分'
    },
    {
      time: '13:15',
      spotId: 'tsunoshima-bridge',
      title: '角島大橋 ＆ 角島灯台',
      desc: '海士ヶ瀬公園で記念撮影 → 全長1,780mの橋を渡って島内ドライブ。',
      badge: { text: 'MUST', type: 'warn' },
      nextTransit: '日本海沿い 約35分'
    },
    {
      time: '15:00',
      spotId: 'motonosumi',
      title: '元乃隅神社 ＆ 龍宮の潮吹',
      desc: '123基の鳥居と冬の「龍宮の潮吹」。※鳥居修繕工事中のため龍宮の潮吹側から鑑賞（賽銭箱は撤去済み）。',
      badge: { text: '16:30まで', type: 'warn' },
      nextTransit: '一般道 約30分'
    },
    {
      time: '16:45',
      spotId: 'yamamura-bekkan',
      title: '山村別館 チェックイン',
      desc: 'pH9.7の源泉かけ流し露天風呂と年越し会席でのんびり。',
      badge: { text: 'IN 15:00〜', type: 'open' },
      nextTransit: null
    }
  ]
};

export const ITINERARY_DAY2_COURSES = {
  akiyoshido: {
    id: 'akiyoshido',
    label: '王道：秋芳洞＆秋吉台',
    routeLabel: '復路：秋芳洞・秋吉台経由',
    metrics: '約315km · 車約4.3h',
    stops: [
      {
        time: '08:30',
        spotId: 'onto-nagato',
        title: '朝風呂・音信川散歩 ＆ 大寧寺',
        desc: '元旦の温泉街を散策。10:00チェックアウト前に大寧寺で静かに初詣。',
        badge: { text: '元旦○', type: 'open' },
        nextTransit: '国道316号・県道 約35分'
      },
      {
        time: '10:45',
        spotId: 'akiyoshido',
        title: '秋芳洞 ＆ 秋吉台カルスト',
        desc: '洞内17℃で暖かく元旦も通常営業。限定ライトアップ「光響ファンタジー」開催。',
        badge: { text: '1/1 営業○', type: 'open' },
        nextTransit: '秋吉台IC → 山陽道 約3h30m（SA休憩・お土産）'
      },
      {
        time: '17:30',
        spotId: null,
        title: '帰着（目安）',
        desc: '美東SA・宮島SAでお土産を買ってゆっくり帰路へ。',
        badge: { text: 'GOAL', type: 'rurubu' },
        nextTransit: null
      }
    ]
  },
  hagi: {
    id: 'hagi',
    label: '初詣：萩・松陰神社',
    routeLabel: '復路：萩・松陰神社経由',
    metrics: '約345km · 車約4.8h',
    stops: [
      {
        time: '09:30',
        spotId: 'yamamura-bekkan',
        title: '山村別館 チェックアウト',
        desc: '日本海沿いを東へドライブして城下町・萩へ。',
        badge: { text: 'OUT 10:00', type: 'open' },
        nextTransit: '国道191号 約35分'
      },
      {
        time: '10:15',
        spotId: 'shoin-shrine',
        title: '松陰神社 初詣 ＆ 松下村塾',
        desc: '世界遺産・松下村塾を見学。萩・明倫学舎も元旦10–16時開館。',
        badge: { text: '1/1 初詣○', type: 'open' },
        nextTransit: '小郡萩道路 → 山陽道 約4h（途中SA休憩）'
      },
      {
        time: '18:00',
        spotId: null,
        title: '帰着（目安）',
        desc: '夏みかん土産や萩焼を積んで安全運転で帰路へ。',
        badge: { text: 'GOAL', type: 'rurubu' },
        nextTransit: null
      }
    ]
  },
  kintaikyo: {
    id: 'kintaikyo',
    label: '絶景：岩国・錦帯橋',
    routeLabel: '復路：岩国・錦帯橋経由',
    metrics: '約325km · 車約4.3h',
    stops: [
      {
        time: '09:30',
        spotId: 'taineiji',
        title: '大寧寺 初詣 → 岩国へ',
        desc: '宿近くの古刹で参拝後、美祢ICから高速で東へ。',
        badge: { text: '初詣', type: 'open' },
        nextTransit: '中国道・山陽道 約2h15m'
      },
      {
        time: '12:15',
        spotId: 'kintaikyo',
        title: '錦帯橋 ＆ 岩国ランチ',
        desc: '五連の木造アーチ橋を散策。元旦は岩国城ロープウエーも特別運転。',
        badge: { text: '1/1 営業○', type: 'open' },
        nextTransit: '岩国IC → 山陽道 約2h'
      },
      {
        time: '17:00',
        spotId: null,
        title: '帰着（目安）',
        desc: '後半の運転が約2時間と短く、疲れにくい帰り道プラン。',
        badge: { text: 'GOAL', type: 'rurubu' },
        nextTransit: null
      }
    ]
  }
};

export const HOLIDAY_HOURS_MATRIX = [
  { spotId: 'tsunoshima-bridge', name: '角島大橋・海士ヶ瀬公園', d1231: '24h開放', s1231: 'open', d0101: '24h開放', s0101: 'open' },
  { spotId: 'tsunoshima-lighthouse', name: '角島灯台（参観）', d1231: '9:00–16:30', s1231: 'open', d0101: '9:00–16:30', s0101: 'open' },
  { spotId: 'kawarasoba-takase', name: '元祖 瓦そば たかせ（川棚）', d1231: '10:30–17:00', s1231: 'open', d0101: '店休日', s0101: 'closed' },
  { spotId: null, name: '瓦そば柳屋（長門湯本）', d1231: '例年休業', s1231: 'closed', d0101: '例年休業', s0101: 'closed' },
  { spotId: 'houhoku-michinoeki', name: '道の駅 北浦街道 豊北', d1231: '10:00–15:00', s1231: 'warn', d0101: '10:00–17:00', s0101: 'open' },
  { spotId: 'motonosumi', name: '元乃隅神社（鳥居工事中）', d1231: '9:30–16:30', s1231: 'warn', d0101: '9:30–16:30', s0101: 'warn' },
  { spotId: 'onto-nagato', name: '長門湯本温泉 恩湯', d1231: '例年10–18時', s1231: 'warn', d0101: '例年8–22時', s0101: 'open' },
  { spotId: 'akiyoshido', name: '秋芳洞（光響FANTASY）', d1231: '9:00–16:30', s1231: 'open', d0101: '9:00–16:30', s0101: 'open' },
  { spotId: 'shoin-shrine', name: '萩・松陰神社 / 明倫学舎', d1231: '開館10–16時', s1231: 'open', d0101: '開館10–16時', s0101: 'open' },
  { spotId: 'kintaikyo', name: '錦帯橋 / ロープウエー', d1231: '橋24h/索道14時迄', s1231: 'warn', d0101: '橋24h/6:30–', s0101: 'open' }
];

/* Visual Number Discovery Cards — scannable, tap to expand */
export const DISCOVERY_CARDS = [
  {
    id: 'd-bbc',
    stat: '600年',
    label: 'BBC 2027 世界の20か所',
    photo: './assets/photos/nagato-yumoto.jpg',
    spotId: 'onto-nagato',
    detail: '2027年に開湯600年を迎える長門湯本温泉は、英国BBC Travel「2027年に行くべき世界の20か所」に日本から伊勢志摩と並び選出。岩盤から直接湧き出る「恩湯」と音信川のそぞろ歩きが世界的に高評価。'
  },
  {
    id: 'd-torii',
    stat: '123基',
    label: '朱色の鳥居＆冬の龍宮の潮吹',
    photo: './assets/photos/motonosumi.jpg',
    spotId: 'motonosumi',
    detail: '日本海へ向かって約100m連なる123基の朱色鳥居と、北風の強い冬こそ迫力が増す「龍宮の潮吹」が圧巻。※2026年末は鳥居修繕工事のため鳥居内は通行不可（龍宮の潮吹側から鑑賞可）・賽銭箱は撤去済み。'
  },
  {
    id: 'd-bridge',
    stat: '1,780m',
    label: '角島大橋ベスト撮影点',
    photo: './assets/photos/tsunoshima-bridge.jpg',
    spotId: 'tsunoshima-bridge',
    detail: '橋の上は駐停車禁止。本州側高台「海士ヶ瀬公園」（24時間無料・46台）のウッドデッキから見下ろすのが映画やCMでおなじみの王道アングルです。'
  },
  {
    id: 'd-soba',
    stat: '1961年',
    label: '西南戦争発祥の瓦そば',
    photo: './assets/photos/kawarasoba.jpg',
    spotId: 'kawarasoba-takase',
    detail: '薩摩軍の兵士が瓦で野草や肉を焼いた故事から川棚温泉で誕生。底の茶そばをパリパリに焼き、レモンともみじおろしを溶いた温つゆで味わうのが正統派。'
  },
  {
    id: 'd-cave',
    stat: '17℃',
    label: '真冬も暖かい秋芳洞',
    photo: './assets/photos/akiyoshido.jpg',
    spotId: 'akiyoshido',
    detail: '洞内は年間を通じて約17℃。真冬の元旦でも快適に歩け、正面入口から300mは車椅子でも見学可能。年末年始はカラーライトアップ「光響ファンタジー」も実施。'
  },
  {
    id: 'd-onsen',
    stat: 'pH 9.7',
    label: '山村別館・美肌の湯',
    photo: './assets/photos/nagato-onsen-town.jpg',
    spotId: 'yamamura-bekkan',
    detail: '創業1925年の老舗宿。とろみのあるアルカリ性単純温泉（pH9.7）を源泉かけ流しで堪能でき、星空の洋風露天風呂や無料足湯も完備。'
  }
];

export const CHECKLIST_DEFAULT = [
  { id: 'c1', text: 'ETCカード・免許証・冬用タイヤ（山間部冷え込み対策）' },
  { id: 'c2', text: 'お祖母ちゃん用の防寒着・カイロ・歩きやすい靴' },
  { id: 'c3', text: '山村別館の予約確認・連絡先（0837-25-3011）' },
  { id: 'c4', text: '小銭（初詣・駐車場・錦帯橋入橋料など）' },
  { id: 'c5', text: 'モバイルバッテリー・車載充電器・常備薬' }
];

export const PHOTO_CREDITS = [
  { label: '角島大橋', author: 'Raita Futo', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Tsunoshima_Bridge_(32994549311).jpg' },
  { label: '角島灯台', author: 'inunami', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Tsunoshima_20201212084704_(50880416353).jpg' },
  { label: '元乃隅神社', author: 'yuki5287', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Motonosumi_Shrine,_Nagato;_March_2017_(01).jpg' },
  { label: '長門湯本温泉 恩湯', author: 'Bsx', license: 'Public Domain', url: 'https://commons.wikimedia.org/wiki/File:Yumoto-ontoh.jpg' },
  { label: '長門湯本温泉街', author: 'Raita Futo', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Otani_Sanso_ryokan.jpg' },
  { label: '瓦そば', author: 'woinary', license: 'CC BY-SA 2.0', url: 'https://commons.wikimedia.org/wiki/File:Kawara_soba_by_woinary_in_Moji,_Fukuoka.jpg' },
  { label: '秋芳洞', author: 'Wikimedia Commons', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Entrance_to_Akiyoshid%C5%8D_Cave.jpg' },
  { label: '秋吉台', author: 'そらみみ (Soramimi)', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Akiyoshi_Plateau_20160522-10.jpg' },
  { label: '大寧寺', author: 'TT mk2', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Nagato_Tainei-ji_Temple_01.JPG' },
  { label: '松下村塾', author: 'ぽこるん', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:%E6%9D%BE%E4%B8%8B%E6%9D%91%E5%A1%BE.jpg' },
  { label: '錦帯橋', author: 'Jakub Hałun', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:20100724_Iwakuni_5235.jpg' }
];
