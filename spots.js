// Trial coordinates, not surveyed access points. Check in the field before release.
export const spots = [
  {id:"castle", name:"岐阜城", category:"歴史", symbol:"城", lat:35.433927,lng:136.782034,radius:80,description:"金華山の頂に建つ、岐阜の歴史を見守る城。", source:"https://geoshape.ex.nii.ac.jp/nrct-poi/resource/21/210000161100.html", info:"https://www.kankou-gifu.jp/spot/detail_912.html"},
  {id:"park",name:"岐阜公園",category:"自然・歴史",symbol:"森",lat:35.4341464,lng:136.7744833,radius:100,description:"金華山のふもとで、戦国の記憶と四季の自然に出会う公園。",source:"https://mapfan.com/spots/SCC35%2CJ%2CP",info:"https://www.kankou-gifu.jp/spot/detail_916.html"},
  {id:"buddha",name:"岐阜大仏（正法寺）",category:"文化",symbol:"仏",lat:35.432571,lng:136.771774,radius:80,description:"木材や竹などで形づくられた大仏が安置される寺院。",source:"https://geoshape.ex.nii.ac.jp/nrct-poi/resource/21/210000167900.html",info:"https://www.kankou-gifu.jp/spot/detail_918.html"},
  {id:"inaba",name:"伊奈波神社",category:"歴史・文化",symbol:"社",lat:35.427856,lng:136.769699,radius:100,description:"山の緑に包まれる、長い歴史を持つ神社。",source:"https://geoshape.ex.nii.ac.jp/nrct-poi/resource/21/210000165300.html",info:"https://www.kankou-gifu.jp/spot/detail_6695.html"},
  {id:"media",name:"ぎふメディアコスモス",category:"まち・文化",symbol:"本",lat:35.42753,lng:136.75990,radius:100,description:"本や交流を通して、新しい発見に出会える文化施設。",source:"https://arch.hilo-ba.com/buildings/gifu-media-cosmos",info:"https://g-mediacosmos.jp/"}
];

// Information-only location: excluded from discovery, quizzes and collection progress.
// Coordinates come from the Google Maps link on the city's official facility page.
export const cityHall = {
  id:"city-hall",type:"information",name:"岐阜市役所",category:"市の案内",symbol:"市",
  lat:35.42617,lng:136.75977,
  description:"岐阜市の概要を知る案内スポットです。地図のピンや一覧から、いつでも紹介を読むことができます。",
  address:"岐阜県岐阜市司町40番地1",
  source:"https://www.city.gifu.lg.jp/info/chousha/1009515/1010758.html",
  info:"https://www.city.gifu.lg.jp/info/chousha/1009515/1010758.html",
  overview:{
    title:"岐阜市について",
    paragraphs:[
      "岐阜市は岐阜県の県庁所在地です。まちの中心部には長良川が流れ、金華山がそびえる、自然豊かなまちです。",
      "ぎふ長良川の鵜飼や国史跡の岐阜城跡など、歴史と文化に出会えます。戦国時代には斎藤道三や織田信長が活躍した地でもあります。"
    ],
    sourceUrl:"https://www.city.gifu.lg.jp/foreign/jpn/2000004.html",
    sourceLabel:"岐阜市の紹介（岐阜市公式）",
    checkedAt:"2026-12-22"
  }
};
export const mapLocations = [...spots,cityHall];
