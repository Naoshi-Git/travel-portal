/* ==========================================================================
   Yamaguchi Trip 2026–27 — Grounded Trip Data (Rurubu 2027 + Verified 2026/27 Info)
   ========================================================================== */

export const TRIP_META = {
  title: '山口・長門湯本 温泉旅',
  subtitle: '2026.12.31 (木) – 2027.01.01 (金)',
  departureIso: '2026-12-31T07:30:00+09:00',
  startPoint: {
    name: '岡山・おばあちゃん家（出発）',
    address: '岡山県岡山市南区東新田',
    lat: 34.620034,
    lng: 133.908287
  },
  rurubuDriveUrl: 'https://drive.google.com/drive/folders/13G2ltYMhl8HLehyETmotnjBhTaBvF4Tz?usp=sharing',
  ryokan: {
    name: 'ゆとりの宿 山村別館',
    area: '長門湯本温泉（開湯600年）',
    url: 'https://y-bekkan.jp/yamamurabekkann',
    tel: '0837-25-3011',
    address: '山口県長門市深川湯本533-1',
    checkin: '15:00',
    checkout: '10:00',
    spring: 'pH9.7 源泉かけ流し・美肌の湯',
    features: '星空の洋風露天風呂・バレルサウナ・無料足湯',
    lat: 34.330829,
    lng: 131.17349
  }
};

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
    tagline: '全長1,780m・コバルトブルーの海を渡る絶景橋',
    desc: '本州と角島を結ぶ通行無料の絶景大橋。本州側の高台「海士ヶ瀬公園」のウッドデッキが定番の撮影スポット（無料駐車場46台・歩行負担が少なくおばあちゃんも安心）。橋の上での駐停車は禁止。',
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
    rurubuPage: 'P.50–51',
    tagline: '明治9年初点灯の総御影石造り灯台＆島の海の幸',
    desc: '角島大橋を渡りきった先の西端に立つ美しい石造り洋式灯台（参観 9:00〜16:30）。すぐそばの「和食処 夢岬」や「グランビスタ角島」は島内ランチ候補（年末年始の臨時休業は直前確認推奨）。',
    hours1231: '公園24h / 灯台9:00–16:30',
    hours0101: '公園24h / 灯台9:00–16:30',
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
    tagline: '熱々の瓦で焼く茶そば発祥の名店（12/31営業）',
    desc: '昭和36年創業、川棚温泉発祥の元祖瓦そば（1人前1,485円）。パリパリの茶そばと甘辛牛肉、もみじおろし＆レモンが絶品。長門湯本の「瓦そば柳屋」は12/31・1/1休業のため、大晦日ランチは川棚本館/南本館（10:30〜17:00・LO16:30）が狙い目！角島大橋から車約30分。',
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
    rurubuPage: 'P.22 / P.50',
    tagline: '角島すぐ手前・年末年始も無休の絶景道の駅',
    desc: '角島大橋から車で約5分。日本海を望む展望テラスと海鮮レストラン「わくわく亭」、地元土産が充実。大晦日も10:00〜15:00（レストランLO14:00）、元日も10:00〜17:00で休まず営業するため、島内のお店が休みの際の最強バックアップ！',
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
    rurubuPage: 'P.100–101',
    tagline: '123基の朱色鳥居×日本海・冬の龍宮の潮吹',
    desc: '約100mにわたって123基の鳥居が日本海に向かって連なる絶景パワースポット。高さ約6mの鳥居上部にある賽銭箱に投げ入れる運試しが名物。北風が強い冬は、波が岩壁の穴から吹き上がる「龍宮の潮吹」が見られるチャンス！駐車場は鳥居上部すぐ横なので、無理せず上からの絶景観賞も可能。',
    hours1231: '9:30–16:30（年中無休）',
    hours0101: '9:30–16:30（初詣混雑注意）',
    status1231: 'open',
    status0101: 'warn',
    address: '山口県長門市油谷津黄498',
    tel: '0837-26-0708',
    officialUrl: 'https://nanavi.jp/feature/motonosumijinja-complete-guide/'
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
    rurubuPage: 'P.105–106',
    tagline: '創業1925年の老舗旅館・pH9.7源泉かけ流し',
    desc: '英国BBC「2027年に行くべき世界の20か所」に選出された長門湯本温泉の老舗宿。アルカリ性単純温泉（pH9.7）の美肌の湯、星空の洋風露天風呂、バレルサウナ、無料足湯を完備。音信川のそぞろ歩きエリアへも徒歩圏内。',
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
    rurubuPage: 'P.104–105',
    tagline: 'BBC絶賛・岩盤から湧き出る開湯600年の元湯',
    desc: '泉源の真上に建ち、岩盤から湧くお湯を眺めながら入浴できる名湯。周辺は竹林の階段や川床テラスが整備され、宿からの朝散歩にも最適。12/31は10:00〜18:00、元旦は朝8:00〜20:00営業。',
    hours1231: '10:00–18:00',
    hours0101: '8:00–20:00',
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
    rurubuPage: 'P.104',
    tagline: '長門湯本の泉源を守る1410年創建の古刹・初詣に',
    desc: '長門湯本温泉を発見した和尚ゆかりの名刹。山村別館から車で約3分とすぐ近く、元旦の朝の静かな初詣にぴったり。',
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
    rurubuPage: 'P.54–57',
    tagline: '元旦も通常営業・洞内17℃で暖かい巨大鍾乳洞',
    desc: '日本最大級の鍾乳洞。年中無休で元旦も9:00〜16:30通常営業、年末年始は幻想的なカラーライトアップ「光響ファンタジー」開催！洞内は冬でも17℃と暖かく、正面入口から300mはバリアフリー対応＆車椅子無料貸出あり。岡山への帰り道ルート上にあり効率抜群。',
    hours1231: '9:00–16:30（年中無休）',
    hours0101: '9:00–16:30（光響ファンタジー）',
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
    rurubuPage: 'P.84–89',
    tagline: '世界遺産「松下村塾」と明治維新ゆかりの初詣',
    desc: '長門湯本から車で約35分。吉田松陰を祀る松陰神社は元旦の初詣スポットとして大人気。境内に世界遺産・松下村塾がそのまま残る。萩・明倫学舎は1/1〜3も10:00〜16:00開館。',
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
    rurubuPage: 'P.72–73',
    tagline: '岡山へ戻る途中の絶景・五連の木造アーチ橋',
    desc: '山陽道・岩国ICから約10分でアクセスできる日本三名橋のひとつ。年中無休・24時間渡橋可能（入橋料500円）。元旦は岩国城ロープウエーも6:30〜17:00特別運転。帰り道の立ち寄りスポットとして無理なく組める。',
    hours1231: '24時間渡橋可',
    hours0101: '24時間（ロープウエー6:30–17:00）',
    status1231: 'open',
    status0101: 'open',
    address: '山口県岩国市岩国1丁目',
    tel: '0827-41-1477',
    officialUrl: 'https://kankou.iwakuni-city.net/'
  }
];

export const ITINERARY_DAY1 = {
  summary: '約385 km・運転 約5時間30分（休憩2回込）',
  stops: [
    {
      time: '07:30',
      spotId: null,
      title: '岡山・おばあちゃん家 出発',
      desc: '岡山市南区東新田を出発。山陽道（早島IC or 岡山IC）→ 中国道へ。途中、宮島SA・美東SAなどで2回ほどゆとり休憩。',
      driveNote: '高速＋一般道 約4時間15分（休憩込）',
      badge: { text: '出発', type: 'rurubu' }
    },
    {
      time: '11:45',
      spotId: 'kawarasoba-takase',
      title: 'ランチ：元祖 瓦そば たかせ（または道の駅 豊北）',
      desc: '12/31は川棚本館・南本館が10:30〜17:00営業！角島直行で海鮮にする場合は「道の駅 北浦街道 豊北」（12/31は15:00閉店・LO14:00）が確実。',
      driveNote: '川棚温泉 → 角島大橋 約30分',
      badge: { text: '12/31 営業○', type: 'open' }
    },
    {
      time: '13:15',
      spotId: 'tsunoshima-bridge',
      title: '角島大橋 ＆ 角島ドライブ',
      desc: '海士ヶ瀬公園の展望デッキから記念撮影 → 全長1,780mの橋をドライブして角島灯台公園へ。冬の澄んだ日本海は絶景！',
      driveNote: '角島 → 元乃隅神社 約35分',
      badge: { text: 'マスト絶景', type: 'warn' }
    },
    {
      time: '15:00',
      spotId: 'motonosumi',
      title: '元乃隅神社 ＆ 龍宮の潮吹',
      desc: '123基の朱色鳥居と高さ6mの賽銭箱に挑戦。参拝は16:30まで。冬ならではの豪快な「龍宮の潮吹」もチェック。',
      driveNote: '元乃隅神社 → 長門湯本温泉 約30分',
      badge: { text: '16:30まで', type: 'warn' }
    },
    {
      time: '16:45',
      spotId: 'yamamura-bekkan',
      title: '長門湯本温泉「山村別館」チェックイン',
      desc: 'pH9.7の源泉かけ流し露天風呂と無料足湯で長旅の疲れをリセット。夜は山海の幸の年越し会席＆のんびり紅白・除夜の鐘。',
      driveNote: '宿泊・1泊2食',
      badge: { text: 'IN 15:00〜', type: 'open' }
    }
  ]
};

export const ITINERARY_DAY2_COURSES = {
  akiyoshido: {
    id: 'akiyoshido',
    label: '王道：秋芳洞＆秋吉台',
    summary: '約315 km・運転 約4時間15分（元旦も確実営業）',
    stops: [
      {
        time: '08:30',
        spotId: 'onto-nagato',
        title: '朝風呂 ＆ 音信川そぞろ歩き・大寧寺初詣',
        desc: '元旦の清々しい温泉街を散策。山村別館で朝食を済ませ、10:00チェックアウト前に大寧寺で静かな初詣もおすすめ。',
        driveNote: '長門湯本 → 秋芳洞 約35分',
        badge: { text: '元旦 営業○', type: 'open' }
      },
      {
        time: '10:45',
        spotId: 'akiyoshido',
        title: '特別天然記念物 秋芳洞 ＆ 秋吉台展望台',
        desc: '元旦も年中無休で営業！洞内は17℃で暖かく、年末年始限定ライトアップ「光響ファンタジー」開催。カルストロードをドライブして絶景展望台へ。',
        driveNote: '秋吉台IC → 岡山 約3時間30分',
        badge: { text: '1/1 通常営業', type: 'open' }
      },
      {
        time: '13:30',
        spotId: null,
        title: 'ランチ ＆ 岡山へ帰路ドライブ',
        desc: '秋芳洞正面入口の商店街または美東SA・宮島SAで山口土産（外郎・ふぐ煎餅・夏みかん菓子）を購入しつつ、ゆっくり岡山へ。',
        driveNote: '17:30〜18:00頃 岡山市南区東新田着',
        badge: { text: '帰路', type: 'rurubu' }
      }
    ]
  },
  hagi: {
    id: 'hagi',
    label: '初詣：萩・松陰神社',
    summary: '約345 km・運転 約4時間45分（歴史＆世界遺産）',
    stops: [
      {
        time: '09:30',
        spotId: 'yamamura-bekkan',
        title: '山村別館 チェックアウト → 萩へ',
        desc: '日本海沿いの快適な道を東へドライブ。約35分で城下町・萩エリアへ到着。',
        driveNote: '長門湯本 → 萩・松陰神社 約35分',
        badge: { text: 'OUT 10:00', type: 'open' }
      },
      {
        time: '10:15',
        spotId: 'shoin-shrine',
        title: '松陰神社 初詣 ＆ 世界遺産・松下村塾',
        desc: '学問・立身出世の神様として人気の松陰神社で初詣。境内の松下村塾を見学し、時間があれば萩・明倫学舎（1/1は10:00〜16:00開館）へ。',
        driveNote: '萩 → 岡山（小郡萩道路・山陽道）約4時間',
        badge: { text: '1/1 初詣○', type: 'open' }
      },
      {
        time: '13:30',
        spotId: null,
        title: '萩しーまーと等で休憩 → 岡山へ帰路',
        desc: '夏みかんのお土産や萩焼をチェックして出発。途中SAで休憩しながら夕方18:00頃岡山着。',
        driveNote: '夕方 岡山市南区東新田着',
        badge: { text: '帰路', type: 'rurubu' }
      }
    ]
  },
  kintaikyo: {
    id: 'kintaikyo',
    label: '絶景：岩国・錦帯橋',
    summary: '約325 km・運転 約4時間20分（帰り道に直結）',
    stops: [
      {
        time: '09:30',
        spotId: 'taineiji',
        title: '山村別館発 ＆ 大寧寺で初詣',
        desc: '温泉街の古刹・大寧寺で元旦の参拝を済ませてから美祢ICへ。中国道・山陽道で東へ移動。',
        driveNote: '長門湯本 → 錦帯橋 約2時間15分',
        badge: { text: '初詣', type: 'open' }
      },
      {
        time: '12:15',
        spotId: 'kintaikyo',
        title: '日本三名橋 錦帯橋 ＆ 岩国ランチ',
        desc: '五連の木造アーチ橋を散策（24時間渡橋可）。元旦は岩国城ロープウエーも特別運転。名物「岩国寿司」や「むさし」系ソフトクリームも楽しい。',
        driveNote: '岩国IC → 岡山 約2時間',
        badge: { text: '1/1 営業○', type: 'open' }
      },
      {
        time: '14:45',
        spotId: null,
        title: '山陽道で岡山へ帰路',
        desc: '岩国から岡山までは約2時間と負担が軽く、おばあちゃんも疲れにくい帰り道プラン。17:00頃到着目安。',
        driveNote: '17:00頃 岡山市南区東新田着',
        badge: { text: '帰路', type: 'rurubu' }
      }
    ]
  }
};

export const RURUBU_TRIVIA = [
  {
    id: 'bbc',
    area: '長門湯本',
    page: 'BBC 2026.11 / P.104',
    title: '世界が注目！BBC「2027年に行くべき世界の20か所」選出',
    body: '英国BBC Travelが2026年11月に発表した「2027年に行くべき世界の20か所」に、日本から伊勢志摩と並んで長門湯本温泉が選出されました。2027年は開湯600年の節目の年！岩盤から直接湧く「恩湯」と音信川のそぞろ歩きが世界的に高く評価されています。'
  },
  {
    id: 'kawarasoba',
    area: '瓦そば',
    page: 'るるぶ P.38',
    title: '瓦そばは明治・西南戦争の故事から生まれた！',
    body: '昭和36年（1961年）、川棚温泉の「たかせ」創業者が、西南戦争で薩摩軍の兵士が瓦を使って野草や肉を焼いて食べたという故事をヒントに考案。熱した瓦で底の茶そばをパリパリのおこげにし、レモンともみじおろしを溶いた温つゆで食べるのが正統派です。'
  },
  {
    id: 'motonosumi',
    area: '元乃隅',
    page: 'るるぶ P.100–101',
    title: '高さ6mの賽銭箱＆冬こそ見たい「龍宮の潮吹」',
    body: '元乃隅神社の鳥居は全部で123基（約100m）。大鳥居の上部（高さ約6m）に賽銭箱があり、投げ入れられると願いが叶うと言われます。すぐ横の「龍宮の潮吹」は北風が強く海が荒れる冬こそ海水が高く吹き上がる大迫力スポット！御朱印は無人授与所で自分で日付を書くスタイル（全5種）。'
  },
  {
    id: 'tsunoshima',
    area: '角島',
    page: 'るるぶ P.50',
    title: '角島大橋は「海士ヶ瀬公園」がベスト撮影ポイント',
    body: '全長1,780mの角島大橋は橋上での駐停車が禁止されています。本州側の高台にある「海士ヶ瀬公園」（24時間無料・46台）のウッドデッキから見下ろすのが映画やCMでおなじみの王道アングル。島内は北端の「牧崎風の公園」や明治9年初点灯の石造り「角島灯台」も見どころ。'
  },
  {
    id: 'grandma',
    area: '安心メモ',
    page: 'るるぶ P.56 / P.106',
    title: 'おばあちゃん連れでも安心の冬の山口ポイント',
    body: '①岡山から角島までは約4時間半の長距離なので、宮島SA・美東SA等でこまめに休憩を。②元乃隅神社は第1駐車場が鳥居の上部すぐ横なので、長い階段を下りなくても上から絶景を楽しめます。③秋芳洞は冬でも洞内17℃と暖かく、正面入口から300mは車椅子でも見学可能です。'
  }
];

export const HOLIDAY_HOURS_MATRIX = [
  { name: '角島大橋・海士ヶ瀬公園', d1231: '24h開放', s1231: 'open', d0101: '24h開放', s0101: 'open' },
  { name: '元祖 瓦そば たかせ（川棚）', d1231: '10:30–17:00', s1231: 'open', d0101: '店休日', s0101: 'closed' },
  { name: '瓦そば柳屋（長門湯本）', d1231: '休業', s1231: 'closed', d0101: '休業', s0101: 'closed' },
  { name: '道の駅 北浦街道 豊北', d1231: '10:00–15:00', s1231: 'warn', d0101: '10:00–17:00', s0101: 'open' },
  { name: '元乃隅神社', d1231: '9:30–16:30', s1231: 'open', d0101: '9:30–16:30', s0101: 'warn' },
  { name: '長門湯本温泉 恩湯', d1231: '10:00–18:00', s1231: 'open', d0101: '8:00–20:00', s0101: 'open' },
  { name: '秋芳洞・秋吉台', d1231: '9:00–16:30', s1231: 'open', d0101: '9:00–16:30', s0101: 'open' },
  { name: '唐戸市場（参考）', d1231: '通常営業', s1231: 'open', d0101: '休業(1/5〜)', s0101: 'closed' }
];

export const QUIZ_ITEMS = [
  {
    q: '元乃隅神社に並ぶ朱色の鳥居は、全部で何基ある？',
    options: ['88基', '123基', '365基'],
    answer: 1,
    exp: '正解は「123基」！約100mの参道に連なり、日本海の青とのコントラストが圧巻です（るるぶ P.101）。'
  },
  {
    q: '長門湯本温泉が2026年11月に英国BBCから選出された栄誉は？',
    options: ['世界で最も歴史ある旅館ベスト10', '2027年に行くべき世界の20か所', '世界一の美肌温泉ランキング1位'],
    answer: 1,
    exp: '正解は「2027年に行くべき世界の20か所」！開湯600年を迎える2027年に向けて世界中から注目されています。'
  },
  {
    q: '山口県のガードレールが「黄色」なのは、何の名産品にちなんでいる？',
    options: ['夏みかん', 'ふぐ（ふく）', 'ういろう'],
    answer: 0,
    exp: '正解は「夏みかん」！1963年の山口国体に合わせて特産品の夏みかん色に塗られたのが始まりです。'
  },
  {
    q: '冬でも暖かい「秋芳洞」の洞内気温は、一年中およそ何度？',
    options: ['約10℃', '約17℃', '約24℃'],
    answer: 1,
    exp: '正解は「約17℃」！真冬の元旦でも上着を羽織るだけで快適に歩ける、家族連れに優しい天然の空調空間です。'
  }
];

export const CHECKLIST_DEFAULT = [
  { id: 'c1', text: 'ETCカード・運転免許証・冬用タイヤ（山間部冷え込み対策）' },
  { id: 'c2', text: 'おばあちゃん用の防寒着・カイロ・歩きやすい靴（日本海側は強風）' },
  { id: 'c3', text: '山村別館の予約確認メール・連絡先（0837-25-3011）' },
  { id: 'c4', text: '小銭（元乃隅神社の6m賽銭箱チャレンジ＆初詣用）' },
  { id: 'c5', text: 'モバイルバッテリー・車載充電器・常備薬' },
  { id: 'c6', text: 'るるぶ山口2027（Googleドライブ）をオフライン保存' }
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
