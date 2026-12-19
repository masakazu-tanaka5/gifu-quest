// Original fiction. Historical information belongs to the sourced quests.js data.
export const characters = {
  tsumugi: {
    name:"つむぎ", role:"記憶を見守る案内役",
    description:"岐阜のまちに眠る記憶を見守る、好奇心旺盛で親しみやすい案内役。",
    portrait:{type:"css",className:"tsumugi",src:null,alt:"糸の輪飾りと緑の羽織をまとった案内役つむぎ"}
  }
};
export const story = {
  title:"ぎふ探訪クエスト ～時をつむぐ旅人～",
  fictionNotice:"物語と案内役「つむぎ」はフィクションです。歴史・文化の情報は、クイズの解説と公式出典で確認できます。",
  opening:{
    characterId:"tsumugi",title:"時をつむぐ旅へ",
    lines:[
      "岐阜のまちには、いくつもの時代の記憶が眠っています。お城や神社、川や街並みには、それぞれの物語があります。",
      "私はつむぎ。このまちの記憶を見守りながら、まだ知らない物語を探しています。",
      "さあ、旅人さん。名所を訪れ、クイズを通じて学びながら、記憶を記した歴史カードを集める旅に出ましょう！"
    ]
  },
  discoveries:{
    castle:{characterId:"tsumugi",title:"城に重なる記憶",lines:["岐阜城を発見しましたね、旅人さん！ 空を見上げると、冒険の続きが気になってきます。","この場所にはどんな記憶があるのでしょう。クイズで学んで、カードに記してみましょう！"]},
    park:{characterId:"tsumugi",title:"緑の中の小さな発見",lines:["岐阜公園に着きましたね。私は、景色の中で自分だけの発見を探す時間が大好きです。","旅人さんは何が気になりましたか？ 次はクイズで、この場所の記憶をたどってみましょう。"]},
    buddha:{characterId:"tsumugi",title:"かたちに込める思い",lines:["岐阜大仏のある正法寺を発見しました！ 私は、ものをつくる人の工夫を知るとわくわくします。","どんな工夫が隠れているのでしょう。クイズの解説を読んで、記憶のカードを集めましょう。"]},
    inaba:{characterId:"tsumugi",title:"静けさをたどって",lines:["伊奈波神社を発見しましたね。少し立ち止まって、まちの音に耳を澄ませてみませんか。","私と一緒に、この場所をもっと知る一歩を。準備ができたらクイズに挑戦しましょう！"]},
    media:{characterId:"tsumugi",title:"新しい記憶の入り口",lines:["ぎふメディアコスモスを発見しました！ 知らないことに出会うと、新しい旅の扉が開く気がします。","過去を学ぶことも、今日の発見も、旅の大切な記憶です。ここでのクイズも楽しみましょう！"]}
  },
  correct:{characterId:"tsumugi",title:"正解です、旅人さん！",lines:["また一つ、このまちへの理解が深まりましたね。一緒に次の発見を探しましょう！"]},
  reward:{characterId:"tsumugi",title:"記憶のカードを獲得！",lines:["この場所で学んだことが、一枚の歴史カードになりました。旅人さんの大切な記憶として、図鑑に残しておきましょう！"]},
  achievement:{characterId:"tsumugi",title:"まちの記憶をつむいだ旅人へ",lines:["おめでとうございます、旅人さん！ 岐阜のまちに眠る記憶をすべて集めました。","でも、あなたの冒険はまだ始まったばかりです。カードを読み返したら、いつもの景色にも新しい発見が待っているかもしれません。"]}
};
