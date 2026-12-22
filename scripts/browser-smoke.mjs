// Optional real-Chrome integration check; no npm dependencies.
import {createServer} from "node:http";
import {readFile,mkdtemp,rm,writeFile,mkdir} from "node:fs/promises";
import {spawn} from "node:child_process";
import {tmpdir} from "node:os";
import {join,extname,resolve} from "node:path";
import assert from "node:assert/strict";
const root=resolve(import.meta.dirname,"..");
const server=createServer(async(req,res)=>{
  try{
    const file=resolve(root,"."+new URL(req.url,"http://localhost").pathname.replace(/\/$/,"/index.html"));
    if(!file.startsWith(root+"\\")){res.writeHead(403);res.end();return}
    const body=await readFile(file);
    res.setHeader("Content-Type",({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"})[extname(file)]||"application/octet-stream");res.end(body);
  }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const profile=await mkdtemp(join(tmpdir(),"gifu-quest-browser-"));
const chrome=spawn(process.env.CHROME_PATH||"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",["--headless=new","--disable-gpu","--no-first-run","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore",windowsHide:true});
let socket;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
  let port;
  for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]);break}catch{await pause(100)}}
  assert.ok(port,"Chrome debugging port");
  const tabs=await(await fetch("http://127.0.0.1:"+port+"/json")).json();
  socket=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise(r=>socket.addEventListener("open",r,{once:true}));
  let seq=0;const pending=new Map(),errors=[];
  socket.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails)});
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>{const r=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  const waitFor=async expression=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await pause(100)}throw Error("Timed out: "+expression)};
  const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
  const mode=async next=>{
    await click("#modeButton");await click(next==="gps"?"#chooseGPS":"#chooseDemo");
    await waitFor('!document.querySelector("#modeDialog").open && document.querySelector("#modeButton").textContent.includes('+JSON.stringify(next==="gps"?"GPS":"お試し")+')');
  };
  const navigate=async()=>{await cdp("Page.navigate",{url:origin});await waitFor('!!document.querySelector("#quiz")')};
  const storyIs=kind=>'document.querySelector("#storyDialog").open && document.querySelector("#storyDialog").dataset.scene==='+JSON.stringify(kind);
  const closeStory=async(action="continue")=>{
    await click('[data-story-action="'+action+'"]');
    await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    await waitFor('!document.querySelector("#storyDialog").open');
  };
  const discoveryQuiz=async()=>{
    await waitFor(storyIs("discovery"));
    assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),1);
    await click('[data-story-action="skip"]');await click('[data-story-action="quiz"]');
    await waitFor('document.querySelector("#quizDialog").open');
  };
  const fit=async selector=>{
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'),"No page overflow");
    assert.ok(await evaluate('(()=>{const d=document.querySelector('+JSON.stringify(selector)+'),r=d.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth})()'),selector+" fits");
    assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),1);
  };
  await mkdir(join(root,"verification"),{recursive:true});
  const capture=async name=>{const shot=await cdp("Page.captureScreenshot",{format:"png"});await writeFile(join(root,"verification",name+".png"),Buffer.from(shot.data,"base64"))};
  await cdp("Runtime.enable");await cdp("Page.enable");
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await navigate();
  await waitFor(storyIs("opening"));await fit("#storyDialog");await capture("opening-desktop");
  for(const width of [375,320]){
    await cdp("Emulation.setDeviceMetricsOverride",{width,height:740,deviceScaleFactor:1,mobile:true});
    await fit("#storyDialog");
  }
  await capture("opening-mobile");
  await closeStory("demo");await navigate();
  assert.equal(await evaluate('document.querySelector("#storyDialog").open'),false,"Opening only once");
  await cdp("Browser.grantPermissions",{origin,permissions:["geolocation"]});
  await cdp("Emulation.setGeolocationOverride",{latitude:35.4341464,longitude:136.7744833,accuracy:10});
  await click("#storyButton");await closeStory("gps");
  await waitFor('document.querySelector("#positionStatus").textContent.includes("GPS取得済み")');
  await click("#storyButton");await closeStory("demo");
  assert.ok(await evaluate('document.querySelector("#modeButton").textContent.includes("お試し")'));
  await click("#storyButton");await closeStory();
  await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  assert.equal(await evaluate('document.querySelector("#quiz").disabled'),true);
  await waitFor('!!document.querySelector(".traveler")');
  assert.ok(await evaluate('document.querySelector(".leaflet-pane") && getComputedStyle(document.querySelector(".leaflet-pane")).position==="absolute"'),"Leaflet CSS loaded");
  await click('[data-id="city-hall"]');
  assert.ok(await evaluate('document.querySelector(".city-overview").textContent.includes("県庁所在地")'));
  assert.equal(await evaluate('!!document.querySelector("#discover") || !!document.querySelector("#quiz")'),false);
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"0 / 5");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  await capture("city-hall-desktop");
  for(const width of [375,320]){
    await cdp("Emulation.setDeviceMetricsOverride",{width,height:740,deviceScaleFactor:1,mobile:true});
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
    assert.ok(await evaluate('document.querySelector(".city-overview").scrollWidth<=document.querySelector(".city-overview").clientWidth'));
  }
  await evaluate('document.querySelector("#details").scrollIntoView()');await capture("city-hall-mobile");
  await click('[data-id="park"]');await click(".pin.information");
  assert.ok(await evaluate('!!document.querySelector(".pin.information.is-selected") && !!document.querySelector("#cityOverviewTitle")'));
  await mode("gps");
  assert.ok(await evaluate('!!document.querySelector(".city-overview") && !document.querySelector("#quiz")'));
  await mode("demo");await click("#atlasButton");
  assert.equal(await evaluate('document.querySelectorAll("#atlasCards article").length'),5);
  await click("#atlasDialog form button");
  await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await evaluate("scrollTo(0,0)");await click('[data-id="park"]');
  await click("#jump");await click("#discover");
  await fit("#storyDialog");await capture("discovery-desktop");
  await discoveryQuiz();
  assert.equal(await evaluate('document.querySelector("#quiz").disabled'),false);
  await click('[data-choice="0"]');
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  assert.ok(await evaluate('document.querySelector("#quizResult").textContent.includes("不正解")'));
  await click("#retryQuiz");await click('[data-choice="1"]');
  await waitFor(storyIs("reward"));await fit("#storyDialog");await capture("reward-desktop");
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".reward-card")).animationName'),"none");
  await closeStory();
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await click("#quiz");await click('[data-choice="1"]');
  assert.equal(await evaluate('document.querySelector("#storyDialog").open'),false,"No duplicate reward");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await click("#quizDialog form button");await navigate();
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  assert.ok(await evaluate('document.querySelector(".pin.completed").textContent==="★"'));
  await click("#atlasButton");
  assert.equal(await evaluate('document.querySelectorAll("#atlasCards article").length'),5);
  await capture("atlas-desktop");
  for(const width of [375,320]){
    await cdp("Emulation.setDeviceMetricsOverride",{width,height:740,deviceScaleFactor:1,mobile:true});
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'),"No page overflow at "+width);
    assert.ok(await evaluate('(()=>{const r=document.querySelector("#atlasDialog").getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight})()'),"Atlas fits "+width);
  }
  await capture("atlas-mobile");
  await click('[data-quest="park"]');
  assert.ok(await evaluate('(()=>{const r=document.querySelector("#quizDialog").getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight})()'));
  await click('[data-choice="1"]');await capture("quiz-mobile");
  await click("#quizDialog form button");
  assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0);
  await capture("map-mobile");
  await cdp("Browser.grantPermissions",{origin,permissions:["geolocation"]});
  await cdp("Emulation.setGeolocationOverride",{latitude:35.4341464,longitude:136.7744833,accuracy:10});
  await mode("gps");
  await waitFor('document.querySelector("#positionStatus").textContent.includes("GPS取得済み")');
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"0 / 5");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  await click("#discover");await discoveryQuiz();await click('[data-choice="1"]');await closeStory();
  await mode("demo");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await cdp("Page.addScriptToEvaluateOnNewDocument",{source:"window.confirm=()=>true"});
  await evaluate("window.confirm=()=>true");await click("#reset");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  await mode("gps");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await mode("demo");
  const before=await evaluate('document.querySelector(".traveler-marker").style.transform');
  await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39});
  await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39});
  assert.notEqual(await evaluate('document.querySelector(".traveler-marker").style.transform'),before);
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
  await evaluate('document.querySelector("#map").dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:100,clientY:400}))');
  await waitFor('!!document.querySelector(".traveler.walking")');
  assert.equal(await evaluate('document.querySelector("#discover").disabled'),true);
  await waitFor('!document.querySelector(".traveler.walking")');
  await click("#atlasButton");
  const stationary=await evaluate('document.querySelector(".traveler-marker").style.transform');
  await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39});
  assert.equal(await evaluate('document.querySelector(".traveler-marker").style.transform'),stationary);
  await click("#atlasDialog form button");
  await evaluate('localStorage.setItem("gifu-quest-v1-demo",JSON.stringify(["castle","park"]))');
  await navigate();
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"2 / 5");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  await evaluate('localStorage.setItem("gifu-quest-v1-demo","invalid");localStorage.setItem("gifu-quest-v2-demo","null")');await navigate();
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"0 / 5");
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  // Play all places end-to-end, with dialogue replay and reward/achievement sequencing.
  const {spots}=await import("../spots.js"),{quests}=await import("../quests.js");
  const seenTitles=new Set();
  for(const [i,spot] of spots.entries()){
    await click('[data-id="'+spot.id+'"]');await click("#jump");await click("#discover");
    await waitFor(storyIs("discovery"));
    seenTitles.add(await evaluate('document.querySelector("#storyTitle").textContent'));
    for(const width of [1280,375,320]){
      await cdp("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<760});
      await fit("#storyDialog");
    }
    // A normal next action and a skip both reach the final choices.
    await click('[data-story-action="next"]');
    await closeStory();
    await click('[data-id="'+spot.id+'"]');
    assert.equal(await evaluate('document.querySelector("#storyDialog").open'),false,"Selection must not replay discovery");
    await click("#conversation");await discoveryQuiz();
    if(i===0)await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
    await click('[data-choice="'+quests[spot.id].answer+'"]');
    await waitFor(storyIs("reward"));
    if(i===0){
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".reward-card")).animationName'),"card-arrive");
      await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".reward-card")).animationName'),"none");
    }
    assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),1);
    assert.ok(await evaluate('document.querySelector(".reward-explanation").textContent.includes("正解")'));
    for(const width of [1280,375,320]){
      await cdp("Emulation.setDeviceMetricsOverride",{width,height:740,deviceScaleFactor:1,mobile:width<760});
      await fit("#storyDialog");
    }
    if(i===0)await capture("reward-mobile");
    if(i<spots.length-1){
      await closeStory("atlas");
      await waitFor('document.querySelector("#atlasDialog").open');
      assert.equal(await evaluate('document.querySelectorAll("#atlasCards .history-card.completed").length'),i+1);
      await click("#atlasDialog form button");
    }else{
      await click('[data-story-action="atlas"]');
      await waitFor(storyIs("achievement"));
      for(const width of [1280,375,320]){
        await cdp("Emulation.setDeviceMetricsOverride",{width,height:740,deviceScaleFactor:1,mobile:width<760});
        await fit("#storyDialog");
        if(width===1280)await capture("achievement-desktop");
      }
      await capture("achievement-mobile");
      await closeStory();
      await waitFor('document.querySelector("#atlasDialog").open');
      await click("#atlasDialog form button");
    }
  }
  assert.equal(seenTitles.size,spots.length);
  await navigate();
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),spots.length+" / "+spots.length);
  assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0,"No repeat achievement after reload");
  await click('[data-id="media"]');await click("#quiz");await click('[data-choice="1"]');
  assert.equal(await evaluate('document.querySelector("#storyDialog").open'),false,"No repeat reward or achievement");
  await click("#quizDialog form button");
  // v0.2.0 all-complete GPS records get their own first achievement, without changing them.
  const allIds=JSON.stringify(spots.map(s=>s.id));
  await evaluate('localStorage.setItem("gifu-quest-v1-gps",'+JSON.stringify(allIds)+');localStorage.setItem("gifu-quest-v2-gps",'+JSON.stringify(JSON.stringify({version:2,completed:spots.map(s=>s.id)}))+')');
  await mode("gps");await waitFor(storyIs("achievement"));await closeStory();
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("gifu-quest-v3-gps")).achievements.length'),1);
  await mode("demo");await click("#reset");
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("gifu-quest-v3-demo")).achievements.length'),0);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("gifu-quest-v3-gps")).achievements.length'),1);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("gifu-quest-story-opening")).seen'),true);
  await mode("gps");
  assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0);
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"5 / 5");
  await mode("demo");
  // Opening a modal during walking must stop the current animation, not merely block new input.
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
  await click("#jump");await waitFor('!!document.querySelector(".traveler.walking")');
  await click("#storyButton");
  const stopped=await evaluate('document.querySelector(".distance").textContent');
  assert.equal(await evaluate('!!document.querySelector(".traveler.walking")'),false);
  await pause(450);
  assert.equal(await evaluate('document.querySelector(".distance").textContent'),stopped);
  assert.equal(await evaluate('!!document.querySelector(".traveler.walking")'),false);
  await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
  assert.ok(await evaluate('document.querySelector("#storyDialog").contains(document.activeElement)'));
  await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
  await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
  await waitFor('!document.querySelector("#storyDialog").open');
  assert.ok(await evaluate('!document.querySelector("dialog[open]")'));
  // Corrupt v3 records do not block startup or destroy v1/v2 records.
  await evaluate('localStorage.setItem("gifu-quest-v3-demo","invalid");localStorage.setItem("gifu-quest-story-opening","invalid")');
  await navigate();await waitFor(storyIs("opening"));await closeStory();
  await cdp("Page.addScriptToEvaluateOnNewDocument",{source:'Object.defineProperty(window,"localStorage",{get(){throw new Error("storage denied")}})'});
  await navigate();await waitFor(storyIs("opening"));
  assert.ok(await evaluate('!!document.querySelector("#storyContent .save-warning")'));
  await closeStory();
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"0 / 5");
  assert.deepEqual(errors,[]);
  console.log("PASS: v0.2 regressions plus opening/start modes/replay, all discovery dialogues/replay, unique rewards, achievements per mode/reload/reset, 1280/375/320 modal layouts, reduced motion, keyboard focus/Escape and interrupted walking; no JS exceptions.");
}finally{
  socket?.close();chrome.kill();server.close();
  await new Promise(r=>chrome.once("exit",r));await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
