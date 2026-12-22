import {quests} from "./quests.js";
import {characters,story} from "./story.js";
import {openingSeen,markOpeningSeen,readStoryProgress,saveStoryProgress,collectionSignature,shouldCelebrate} from "./story-logic.js";
import {answerQuest,spotState,readCompletions,saveCompletions} from "./logic.js";
import {spots,mapLocations} from "./spots.js";
import {distanceMeters,canDiscover,readRecords,storageKey,stepPosition,interpolatePosition} from "./logic.js";
const $ = id=>document.getElementById(id);
const ids = spots.map(s=>s.id);
let mode="demo", selected=spots[1], position={lat:35.4319,lng:136.7749}, watch=null, generation=0;
let records=load(), map, player, accuracyCircle, markers=new Map(), range, toastTimer;
let completed=loadCompleted(), quizSpot=null;
let walking=false,frame=null,face="right";
let scene=null,sceneAction=null,returnToAtlas=false,focusOrigin=null;
let achievements=loadStoryProgress();
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
const travelerHTML='<div class="traveler"><div class="traveler-shadow"></div><div class="traveler-sprite"><i class="traveler-leg leg-a"></i><i class="traveler-leg leg-b"></i><i class="traveler-pack"></i><i class="traveler-coat"></i><i class="traveler-arm arm-a"></i><i class="traveler-arm arm-b"></i><i class="traveler-scarf"></i><i class="traveler-head"></i><i class="traveler-hat"></i><i class="traveler-eye"></i></div></div>';
function load(){try{return readRecords(localStorage,mode,ids)}catch{return new Set()}}
function loadCompleted(){try{return readCompletions(localStorage,mode,records,Object.keys(quests))}catch{return new Set()}}
function persistCompleted(){try{return saveCompletions(localStorage,mode,completed)}catch{return false}}
function loadStoryProgress(){try{return readStoryProgress(localStorage,mode)}catch{return new Set()}}
function persistStory(){try{return saveStoryProgress(localStorage,mode,achievements)}catch{return false}}
function modalOpen(){return !!document.querySelector("dialog[open]")}
// Only one modal is open. Cancel movement before moving focus into it.
function showDialog(dialog){
  if(dialog.open)return;
  if(!modalOpen())focusOrigin=document.activeElement;
  map?.stop();
  if(walking){cancelWalk();setPosition(position)}
  document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  dialog.returnValue="";
  dialog.showModal();
  dialog.scrollTop=0;
}
function restoreFocus(){
  if(!modalOpen())(focusOrigin?.isConnected?focusOrigin:($("quiz")??$("atlasButton"))).focus({preventScroll:true});
}
const stateLabels={undiscovered:"○ 未発見",discovered:"✓ 発見済み",completed:"★ 攻略済み"};
function state(id){return spotState(id,records,completed)}
function save(){try{localStorage.setItem(storageKey(mode),JSON.stringify([...records]));return true}catch{return false}}
function toast(message){const el=$("toast");el.textContent=message;el.className="toast";clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.textContent=""},3800)}
function formatDistance(m){return m<1000?Math.round(m)+" m":(m/1000).toFixed(1)+" km"}
function draw(){
  $("modeButton").textContent=mode==="demo"?"お試しモード ▾":"GPSモード ▾";
  $("modeDescription").textContent=mode==="demo"?"地図をタップするか、方向キーで旅人を歩かせよう。":"実際に名所を訪れ、到着範囲内で発見しましょう。";
  $("walkControls").hidden=mode!=="demo"||!map;
  $("progress").textContent=records.size+" / "+spots.length;
  $("progressBar").value=records.size;
  $("progressBar").max=spots.length;
  $("cardProgress").textContent=completed.size+" / "+Object.keys(quests).length;
  $("locate").disabled=!position||!map;
  const d=position?distanceMeters(position,selected):null;
  const information=selected.type==="information";
  const done=records.has(selected.id), eligible=!walking&&canDiscover(position,selected,mode);
  $("details").innerHTML=`<div class="spot-title"><span class="emblem">${selected.symbol}</span><div><p class="category">${selected.category}</p><h2>${selected.name}</h2></div></div>
  <p class="desc">${selected.description}</p><p class="distance">${d===null?"現在地を取得すると距離が表示されます":("現在地から "+formatDistance(d)+(information?"":" ・ 発見範囲 "+selected.radius+" m"))}</p>
  ${information?`<section class="city-overview" aria-labelledby="cityOverviewTitle"><h3 id="cityOverviewTitle">${selected.overview.title}</h3>${selected.overview.paragraphs.map(p=>`<p>${p}</p>`).join("")}<p class="city-address">市役所所在地：${selected.address}</p><a class="source" href="${selected.overview.sourceUrl}" target="_blank" rel="noopener noreferrer">${selected.overview.sourceLabel} ↗</a></section>`:`
  <button id="discover" class="primary" type="button" ${!eligible||done?"disabled":""}>${done?stateLabels[state(selected.id)]:walking?"移動中…":eligible?"この名所を発見する":mode==="gps"&&position&&position.accuracy>50?"GPSの精度向上を待っています":"発見範囲に近づこう"}</button>
  <button id="quiz" class="quiz-button" type="button" ${!done||!quests[selected.id]?"disabled":""}>${completed.has(selected.id)?"クイズを再閲覧・再挑戦":"クイズに挑戦する"}</button>
  `}
  ${done&&story.discoveries[selected.id]?'<button id="conversation" class="quiz-button" type="button">つむぎとの会話を読む</button>':""}
  ${mode==="demo"?'<button id="jump" type="button" class="jump-button">この名所へお試し移動</button>':""}
  <a class="source" href="${selected.info}" target="_blank" rel="noopener noreferrer">${information?"市役所の施設案内":"名所の紹介ページ"} ↗</a>`;
  if($("discover"))$("discover").onclick=discover;
  if($("quiz"))$("quiz").onclick=()=>openQuiz(selected.id);
  if($("conversation"))$("conversation").onclick=()=>openScene("discovery",selected.id);
  if(mode==="demo") $("jump").onclick=()=>walkTo({lat:selected.lat,lng:selected.lng},true);
  $("spots").innerHTML=mapLocations.map(s=>`<button type="button" class="spot-row ${s.id===selected.id?"active":""}" data-id="${s.id}" aria-pressed="${s.id===selected.id}"><span class="emblem">${s.symbol}</span><span><strong>${s.name}</strong><small>${s.category}${position?" ・ "+formatDistance(distanceMeters(position,s)):""}</small></span><span class="state ${s.type==="information"?"information":state(s.id)}">${s.type==="information"?"ⓘ 市の案内":stateLabels[state(s.id)]}</span></button>`).join("");
  if(map){
    markers.forEach((marker,id)=>{const s=mapLocations.find(s=>s.id===id),info=s.type==="information",label=info?"市の案内":stateLabels[state(id)];marker.setIcon(L.divIcon({className:"",html:`<div class="pin ${info?"information":state(id)} ${selected.id===id?"is-selected":""}">${info?s.symbol:completed.has(id)?"★":records.has(id)?"✓":s.symbol}</div>`,iconSize:[34,34],iconAnchor:[17,17]}));marker.bindTooltip(s.name+"："+label);marker.getElement()?.setAttribute("aria-label",s.name+"："+label);});
    range.setLatLng([selected.lat,selected.lng]).setRadius(information?0:selected.radius);
    if(position){
      const ll=[position.lat,position.lng];
      if(!player)player=L.marker(ll,{icon:L.divIcon({className:"traveler-marker",html:travelerHTML,iconSize:[40,48],iconAnchor:[20,44]}),interactive:false,zIndexOffset:1000}).addTo(map);
      else player.setLatLng(ll);
      updateTraveler();
      if(mode==="gps"){if(!accuracyCircle)accuracyCircle=L.circle(ll,{radius:position.accuracy,weight:1,color:"#2477c9",fillOpacity:.10,interactive:false}).addTo(map);else accuracyCircle.setLatLng(ll).setRadius(position.accuracy)}
    }else{if(player){player.remove();player=null}if(accuracyCircle){accuracyCircle.remove();accuracyCircle=null}}
    if(mode==="demo"&&accuracyCircle){accuracyCircle.remove();accuracyCircle=null}
  }
}
function updateTraveler(){
  const sprite=player?.getElement()?.querySelector(".traveler");
  if(sprite){sprite.classList.toggle("walking",walking);sprite.classList.toggle("face-left",face==="left")}
}
function cancelWalk(){
  if(frame!==null)cancelAnimationFrame(frame);
  frame=null;
  walking=false;
  updateTraveler();
}
function walkTo(target,follow=false){
  if(mode!=="demo"||!position||modalOpen())return;
  cancelWalk();
  const origin={lat:position.lat,lng:position.lng},distance=distanceMeters(origin,target);
  if(target.lng<origin.lng)face="left";
  else if(target.lng>origin.lng)face="right";
  if(!map||distance<1||reducedMotion.matches){
    setPosition(target);
    if(follow)map?.panTo([target.lat,target.lng]);
    return;
  }
  walking=true;
  $("positionStatus").textContent="旅人が歩いています…";
  draw();
  // Demo motion is deliberately accelerated; it is not navigation or simulated GPS.
  const duration=Math.min(4200,Math.max(400,distance*13));
  const started=performance.now();
  const tick=now=>{
    const t=Math.min(1,(now-started)/duration);
    position=interpolatePosition(origin,target,t);
    player?.setLatLng([position.lat,position.lng]);
    if(follow)map.panInside([position.lat,position.lng],{padding:[70,70],animate:false});
    if(t<1){frame=requestAnimationFrame(tick);return}
    frame=null;walking=false;
    setPosition(target);
  };
  frame=requestAnimationFrame(tick);
}
function walkDirection(direction){
  if(mode!=="demo"||!position)return;
  walkTo(stepPosition(position,direction),true);
}
function select(s){selected=s;draw();map?.panTo([s.lat,s.lng]);}
function setPosition(p){
  position=p;
  $("positionStatus").textContent=mode==="demo"?"お試し位置を更新しました":"GPS取得済み（精度 ±"+Math.round(p.accuracy)+" m）";
  draw();
}
function discover(){
  if(selected.type==="information"||modalOpen()||walking||!canDiscover(position,selected,mode)||records.has(selected.id))return;
  records.add(selected.id);
  const persisted=save();
  draw();
  toast(selected.name+"を発見しました！"+(persisted?"":"（保存できませんでした）"));
  if(story.discoveries[selected.id])openScene("discovery",selected.id);
}
function switchMode(next){
  if(next===mode)return;
  cancelWalk();
  generation++;
  if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}
  mode=next;records=load();completed=loadCompleted();achievements=loadStoryProgress();position=null;
  if(mode==="demo"){setPosition({lat:35.4319,lng:136.7749});return}
  $("positionStatus").textContent="現在地を取得しています…";
  draw();
  if(!window.isSecureContext||!navigator.geolocation){$("positionStatus").textContent="GPSはHTTPSまたはlocalhostで利用できます。";return}
  const token=generation;
  watch=navigator.geolocation.watchPosition(p=>{
    if(token!==generation)return;
    const first=!position;
    setPosition({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp});
    if(first)map?.panTo([position.lat,position.lng]);
  },e=>{
    if(token!==generation)return;
    position=null;
    $("positionStatus").textContent=({1:"位置情報の許可が必要です。端末・ブラウザの設定をご確認ください。",2:"位置情報を取得できません。",3:"位置情報の取得がタイムアウトしました。"})[e.code]||"GPSを取得できません。";
    draw();
  },{enableHighAccuracy:true,maximumAge:0,timeout:20000});
}
$("spots").addEventListener("click",e=>{const row=e.target.closest("[data-id]");if(row)select(mapLocations.find(s=>s.id===row.dataset.id))});
$("walkControls").addEventListener("click",e=>{const button=e.target.closest("[data-direction]");if(button)walkDirection(button.dataset.direction)});
document.addEventListener("keydown",e=>{
  if(mode!=="demo"||!map||document.querySelector("dialog[open]")||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  if(e.target instanceof HTMLElement && (e.target.matches("input,textarea,select")||e.target.isContentEditable))return;
  const direction={ArrowUp:"north",ArrowDown:"south",ArrowLeft:"west",ArrowRight:"east"}[e.key];
  if(direction){e.preventDefault();e.stopPropagation();if(!e.repeat)walkDirection(direction)}
},true);
$("modeButton").onclick=()=>showDialog($("modeDialog"));
$("modeDialog").querySelector("form").addEventListener("submit",e=>{
  e.preventDefault();const next=e.submitter?.value;
  $("modeDialog").close();
  if(next==="gps"||next==="demo"){switchMode(next);maybeCelebrate()}
});
$("locate").onclick=()=>{if(map&&position)map.setView([position.lat,position.lng],Math.max(15,map.getZoom()))};
$("reset").onclick=()=>{if(confirm("このモードの発見・攻略・カード・達成演出の記録をすべて消去しますか？")){records.clear();completed.clear();achievements.clear();const discoveriesSaved=save(), completionsSaved=persistCompleted(), storySaved=persistStory();const saved=discoveriesSaved&&completionsSaved&&storySaved;draw();toast(saved?"記録を消去しました":"記録を保存できませんでした")}};

function cardHTML(s){
  const q=quests[s.id];
  return `<p class="card-number">記憶のカード No. ${q.card.number}</p><div class="spot-title"><span class="emblem">${s.symbol}</span><div><p class="category">${s.category}</p><h3>${s.name}</h3></div></div><p>${q.card.description}</p><a href="${q.sourceUrl}" target="_blank" rel="noopener noreferrer">公式紹介ページ ↗</a>`;
}
function openQuiz(id){
  if(!records.has(id)||!quests[id])return;
  quizSpot=spots.find(s=>s.id===id);
  renderQuiz();
  showDialog($("quizDialog"));
}
function renderQuiz(){
  const s=quizSpot,q=quests[s.id];
  $("quizTitle").textContent=s.name+"のクイズ";
  $("quizContent").innerHTML=`<p>${q.question}</p><div class="quiz-choices">${q.choices.map((c,i)=>`<button type="button" data-choice="${i}">${i+1}. ${c}</button>`).join("")}</div><div id="quizResult" role="status" aria-live="polite"></div>`;
}
$("quizContent").addEventListener("click",e=>{
  if(e.target.closest("#retryQuiz")){renderQuiz();return}
  const button=e.target.closest("[data-choice]");
  if(!button||!quizSpot)return;
  const q=quests[quizSpot.id], result=answerQuest(quizSpot.id,Number(button.dataset.choice),records,completed,quests);
  if(!result.allowed)return;
  const saved=result.correct?persistCompleted():true;
  $("quizContent").querySelectorAll("[data-choice]").forEach(b=>{b.disabled=true});
  $("quizResult").innerHTML=`<h3>${result.correct?"正解！":"不正解"}</h3><p>正解：${q.choices[q.answer]}</p><p>${q.explanation}</p><a href="${q.sourceUrl}" target="_blank" rel="noopener noreferrer">解説の出典（公式）↗</a>${result.correct?`<p>${result.acquired?"歴史カードを獲得しました！":"この歴史カードは獲得済みです。"}</p><article class="history-card">${cardHTML(quizSpot)}</article>`:""}${saved?"":'<p class="save-warning">保存できませんでした。再読み込みすると今回の記録が失われる場合があります。</p>'}<button id="retryQuiz" type="button">もう一度挑戦する</button>`;
  draw();
  if(result.correct){
    if(result.acquired)openScene("reward",quizSpot.id,!saved);
    else $("quizResult").insertAdjacentHTML("afterbegin",guideHTML(story.correct)+`<p class="guide-quote">${story.correct.lines.join(" ")}</p>`);
  }
});
function renderAtlas(){
  $("atlasProgress").textContent=(mode==="demo"?"お試しモード":"GPSモード")+" ｜ 発見済み "+records.size+" / "+spots.length+" ｜ 獲得カード "+completed.size+" / "+Object.keys(quests).length;
  $("atlasCards").innerHTML=spots.map(s=>`<article class="history-card ${state(s.id)}"><p class="card-state">${stateLabels[state(s.id)]}</p>${completed.has(s.id)?cardHTML(s):`<p class="card-number">No. ${quests[s.id]?.card.number??s.id} ・ 未獲得</p><div class="spot-title"><span class="emblem">${s.symbol}</span><h3>${s.name}</h3></div><p>${records.has(s.id)?"クイズ未攻略":"カード未獲得 — 名所を発見するとクイズに挑戦できます。"}</p>`}${records.has(s.id)&&quests[s.id]?`<button type="button" data-quest="${s.id}">${completed.has(s.id)?"クイズを再閲覧・再挑戦":"クイズに挑戦する"}</button>`:""}</article>`).join("");
}
$("atlasButton").onclick=openAtlas;
$("atlasCards").addEventListener("click",e=>{const b=e.target.closest("[data-quest]");if(b)openQuiz(b.dataset.quest)});
$("quizDialog").addEventListener("close",()=>{if(!$("quizDialog").open){quizSpot=null;$("quizContent").replaceChildren()}});

function openAtlas(){renderAtlas();showDialog($("atlasDialog"))}
function guideHTML(data){
  const c=characters[data.characterId],p=c.portrait;
  const portrait=p.type==="image"&&p.src
    ?`<img class="guide-image" src="${p.src}" alt="${p.alt}">`
    :`<span class="guide-portrait ${p.className}" role="img" aria-label="${p.alt}"><i class="guide-hair"></i><i class="guide-face"></i><i class="guide-coat"></i><i class="guide-thread"></i></span>`;
  return `<div class="guide"><div>${portrait}</div><div><p class="guide-name">${c.name}<span>${c.role}</span></p></div></div>`;
}
function openScene(kind,id=null,saveFailed=false){
  const data=kind==="discovery"?story.discoveries[id]:story[kind];
  if(!data||kind==="discovery"&&!records.has(id))return;
  scene={kind,id,data,page:0,saveFailed};
  sceneAction=null;
  renderScene();
  showDialog($("storyDialog"));
}
function renderScene(){
  const {kind,id,data,page,saveFailed}=scene;
  $("storyDialog").dataset.scene=kind;
  $("storyTitle").textContent=data.title;
  $("fictionNotice").textContent=story.fictionNotice;
  const lines=kind==="discovery"?[data.lines[page]]:data.lines;
  $("storyContent").innerHTML=guideHTML(data)+`<div class="story-lines" tabindex="-1">${lines.map(line=>`<p>${line}</p>`).join("")}</div>`+
    (kind==="reward"?`<article class="history-card completed reward-card">${cardHTML(spots.find(s=>s.id===id))}</article><section class="reward-explanation"><h3>クイズの解説</h3><p>正解：${quests[id].choices[quests[id].answer]}</p><p>${quests[id].explanation}</p></section>`:"")+
    (saveFailed?'<p class="save-warning">保存できませんでした。再読み込み後に記録が失われる場合があります。</p>':"");
  $("storyActions").innerHTML=kind==="opening"
    ?'<button type="button" class="primary" data-story-action="gps">冒険を始める（GPSモード）</button><button type="button" data-story-action="demo">お試しで冒険する</button><button type="button" data-story-action="continue">スキップ</button>'
    :kind==="discovery"&&page<data.lines.length-1
      ?`<p class="conversation-progress">${page+1} / ${data.lines.length}</p><button type="button" class="primary" data-story-action="next">次へ</button><button type="button" data-story-action="skip">会話をスキップ</button>`
      :kind==="discovery"
        ?'<button type="button" class="primary" data-story-action="quiz">クイズに挑戦する</button><button type="button" data-story-action="continue">探索を続ける</button>'
        :'<button type="button" class="primary" data-story-action="atlas">探索図鑑へ</button><button type="button" data-story-action="continue">探索を続ける</button>';
}
function openOpening(){
  let saved=false;
  try{saved=markOpeningSeen(localStorage)}catch{}
  openScene("opening",null,!saved);
}
function maybeCelebrate(){
  if(modalOpen()||!shouldCelebrate(ids,completed,achievements))return false;
  achievements.add(collectionSignature(ids));
  const saved=persistStory();
  openScene("achievement",null,!saved);
  return true;
}
$("storyActions").addEventListener("click",e=>{
  const action=e.target.closest("[data-story-action]")?.dataset.storyAction;
  if(!action||!scene)return;
  if(action==="next"||action==="skip"){
    scene.page=action==="skip"?scene.data.lines.length-1:scene.page+1;
    renderScene();$("storyContent").querySelector(".story-lines").focus({preventScroll:true});
    $("storyDialog").scrollTop=0;
    return;
  }
  sceneAction=action;
  $("storyDialog").close();
});
$("storyDialog").addEventListener("close",()=>{
  if($("storyDialog").open||!scene)return;
  const previous=scene,action=sceneAction;
  scene=null;sceneAction=null;
  if(previous.kind==="opening"&&(action==="gps"||action==="demo"))switchMode(action);
  if(action==="quiz"){openQuiz(previous.id);return}
  if(action==="atlas")returnToAtlas=true;
  if(maybeCelebrate())return;
  if(returnToAtlas){returnToAtlas=false;openAtlas()}
});
$("storyButton").onclick=openOpening;
document.querySelectorAll("dialog").forEach(d=>d.addEventListener("close",restoreFocus));

if(window.L){
  map=L.map("map",{scrollWheelZoom:true,keyboard:false}).setView([35.431,136.771],14);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  mapLocations.forEach(s=>{const marker=L.marker([s.lat,s.lng],{title:s.name,alt:s.name,keyboard:true}).addTo(map);marker.on("click",()=>select(s));markers.set(s.id,marker)});
  range=L.circle([selected.lat,selected.lng],{radius:selected.radius,color:"#9a763d",fillColor:"#d7b56b",fillOpacity:.16,weight:1.5,interactive:false}).addTo(map);
  map.on("click",e=>{if(mode==="demo")walkTo({lat:e.latlng.lat,lng:e.latlng.lng})});
  map.fitBounds(mapLocations.map(s=>[s.lat,s.lng]),{padding:[35,35],maxZoom:15});
}else{$("mapError").hidden=false}
draw();
let seen=false;
try{seen=openingSeen(localStorage)}catch{}
if(!seen)openOpening();
else maybeCelebrate();
// Re-evaluate GPS freshness if the device stops sending fixes.
setInterval(()=>{if(mode==="gps"&&position&&Date.now()-position.timestamp>30000){position=null;$("positionStatus").textContent="新しいGPS位置を待っています。";draw()}},1000);
