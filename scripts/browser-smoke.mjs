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
  await cdp("Runtime.enable");await cdp("Page.enable");
  await cdp("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  await cdp("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await navigate();
  assert.equal(await evaluate('document.querySelector("#quiz").disabled'),true);
  await waitFor('!!document.querySelector(".traveler")');
  assert.ok(await evaluate('document.querySelector(".leaflet-pane") && getComputedStyle(document.querySelector(".leaflet-pane")).position==="absolute"'),"Leaflet CSS loaded");
  await click("#jump");await click("#discover");
  assert.equal(await evaluate('document.querySelector("#quiz").disabled'),false);
  await click("#quiz");await click('[data-choice="0"]');
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  assert.ok(await evaluate('document.querySelector("#quizResult").textContent.includes("不正解")'));
  await click("#retryQuiz");await click('[data-choice="1"]');
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await click("#retryQuiz");await click('[data-choice="1"]');
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  await click("#quizDialog form button");await navigate();
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"1 / 5");
  assert.ok(await evaluate('document.querySelector(".pin.completed").textContent==="★"'));
  await click("#atlasButton");
  assert.equal(await evaluate('document.querySelectorAll("#atlasCards article").length'),5);
  await mkdir(join(root,"verification"),{recursive:true});
  const capture=async name=>{const shot=await cdp("Page.captureScreenshot",{format:"png"});await writeFile(join(root,"verification",name+".png"),Buffer.from(shot.data,"base64"))};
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
  await click("#quizDialog form button");await click("#atlasDialog form button");
  await capture("map-mobile");
  await cdp("Browser.grantPermissions",{origin,permissions:["geolocation"]});
  await cdp("Emulation.setGeolocationOverride",{latitude:35.4341464,longitude:136.7744833,accuracy:10});
  await mode("gps");
  await waitFor('document.querySelector("#positionStatus").textContent.includes("GPS取得済み")');
  assert.equal(await evaluate('document.querySelector("#progress").textContent'),"0 / 5");
  assert.equal(await evaluate('document.querySelector("#cardProgress").textContent'),"0 / 5");
  await click("#discover");await click("#quiz");await click('[data-choice="1"]');await click("#quizDialog form button");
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
  assert.deepEqual(errors,[]);
  console.log("PASS: real Leaflet/CSS, quiz locking/wrong/correct/retry/reload, atlas, 1280/375/320 widths, simulated GPS isolation/reset, keyboard and map walking/animation, legacy/corrupt storage; no JS exceptions.");
}finally{
  socket?.close();chrome.kill();server.close();
  await new Promise(r=>chrome.once("exit",r));await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
