// Official sources checked 2026-12-19. IDs link to spots.js; media can later hold an image/illustration.
export const quests = {
  castle: {
    question:"岐阜城がある山はどれでしょう？", choices:["金華山","伊吹山","乗鞍岳"], answer:0,
    explanation:"岐阜城は金華山の山頂にあります。斎藤道三や織田信長にゆかりのある城です。",
    sourceUrl:"https://www.kankou-gifu.jp/spot/detail_912.html",
    card:{id:"castle",number:"GIFU-001",description:"金華山の頂に立つ岐阜城。戦国時代には道三や信長の拠点となり、今もまちを見渡しています。",media:null}
  },
  park: {
    question:"岐阜公園に居館があったとされる戦国武将の組み合わせは？", choices:["武田信玄と上杉謙信","斎藤道三と織田信長","毛利元就と長宗我部元親"], answer:1,
    explanation:"岐阜公園は、斎藤道三や織田信長の居館があったとされる場所です。園内には信長居館跡もあります。",
    sourceUrl:"https://www.kankou-gifu.jp/spot/detail_916.html",
    card:{id:"park",number:"GIFU-002",description:"金華山のふもとに広がる岐阜公園。武将の居館の記憶と、季節ごとに変わる自然が重なる場所です。",media:null}
  },
  buddha: {
    question:"岐阜大仏の骨格を組むために使われた素材は？", choices:["鉄骨","石材","木材"], answer:2,
    explanation:"岐阜大仏は木材で骨格を組み、外側に竹材や粘土を使っています。経典を張り、漆と金箔で仕上げられています。",
    sourceUrl:"https://www.kankou-gifu.jp/spot/detail_918.html",
    card:{id:"buddha",number:"GIFU-003",description:"正法寺に安置される岐阜大仏。木や竹、経典、漆、金箔を重ねる造りに、工夫と祈りが息づいています。",media:null}
  },
  inaba: {
    question:"伊奈波神社は、古くは美濃の何と呼ばれていたでしょう？", choices:["三ノ宮","一ノ宮","二ノ宮"], answer:0,
    explanation:"岐阜県観光公式サイトでは、伊奈波神社は古くは「美濃三ノ宮」と紹介されています。桜の名所としても親しまれています。",
    sourceUrl:"https://www.kankou-gifu.jp/spot/detail_6695.html",
    card:{id:"inaba",number:"GIFU-004",description:"古くは美濃三ノ宮と呼ばれた伊奈波神社。楼門や拝殿などが並ぶ境内には、春になると桜の彩りが加わります。",media:null}
  },
  media: {
    question:"ぎふメディアコスモスで「知の拠点」を担う施設は？", choices:["天文台","市立中央図書館","水族館"], answer:1,
    explanation:"市立中央図書館が「知の拠点」を担っています。市民活動交流センターや多文化交流プラザなどもある複合文化施設です。",
    sourceUrl:"https://g-mediacosmos.jp/cosmos/about/",
    card:{id:"media",number:"GIFU-005",description:"本と人、活動と文化が出会う複合施設。木製格子屋根の下に広がる中央図書館は、学びと交流の場になっています。",media:null}
  }
};
