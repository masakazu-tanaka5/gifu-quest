import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spots} from "./spots.js";
import {quests} from "./quests.js";
import {answerQuest,spotState,readCompletions,saveCompletions,questStorageKey,readRecords,storageKey} from "./logic.js";
const ids=spots.map(s=>s.id);
function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}}
test("each spot has a three-choice quest, official source and future card media",()=>{
  assert.deepEqual(Object.keys(quests).sort(),[...ids].sort());
  for(const id of ids){const q=quests[id];assert.equal(q.choices.length,3);assert.ok(q.choices[q.answer]);assert.ok(q.question&&q.explanation&&q.card.description);assert.equal(q.card.id,id);assert.equal(q.card.media,null);assert.match(q.sourceUrl,/^https:\/\/(www.kankou-gifu.jp|g-mediacosmos.jp)\//)}
});
test("undiscovered quests are locked; discovered quests work away from location",()=>{
  const records=new Set(),completed=new Set(),id="castle";
  assert.equal(spotState(id,records,completed),"undiscovered");
  assert.equal(answerQuest(id,quests[id].answer,records,completed,quests).allowed,false);
  records.add(id);
  assert.equal(spotState(id,records,completed),"discovered");
  assert.equal(answerQuest(id,1,records,completed,quests).correct,false);
  assert.equal(completed.size,0);
  assert.deepEqual(answerQuest(id,0,records,completed,quests),{allowed:true,correct:true,acquired:true});
  assert.equal(spotState(id,records,completed),"completed");
  assert.equal(answerQuest(id,0,records,completed,quests).acquired,false);
  assert.equal(completed.size,1);
  answerQuest(id,1,records,completed,quests);
  assert.equal(completed.size,1);
  for(const value of [-1,3,NaN,"0"])assert.equal(answerQuest(id,value,records,completed,quests).allowed,false);
});
test("legacy discoveries survive; completion persists independently by mode; reset is isolated",()=>{
  const storage=memory();
  storage.setItem(storageKey("demo"),'["castle","park","castle"]');
  storage.setItem(storageKey("gps"),'["park"]');
  const demo=readRecords(storage,"demo",ids),gps=readRecords(storage,"gps",ids);
  assert.equal(readCompletions(storage,"demo",demo,ids).size,0);
  const completed=new Set();
  answerQuest("castle",0,demo,completed,quests);
  assert.equal(saveCompletions(storage,"demo",completed),true);
  assert.deepEqual([...readCompletions(storage,"demo",readRecords(storage,"demo",ids),ids)],["castle"]);
  assert.equal(readCompletions(storage,"gps",gps,ids).size,0);
  saveCompletions(storage,"gps",new Set(["park"]));
  storage.setItem(storageKey("demo"),"[]");saveCompletions(storage,"demo",new Set());
  assert.equal(readRecords(storage,"demo",ids).size,0);
  assert.equal(readCompletions(storage,"demo",new Set(),ids).size,0);
  assert.deepEqual([...readRecords(storage,"gps",ids)],["park"]);
  assert.deepEqual([...readCompletions(storage,"gps",gps,ids)],["park"]);
});
test("corrupt and inconsistent saved records are tolerated",()=>{
  const storage=memory(),records=new Set(["castle"]);
  for(const data of ["invalid","null","[]",'{"version":2,"completed":{}}','{"version":1,"completed":["castle"]}']){
    storage.setItem(questStorageKey("demo"),data);assert.equal(readCompletions(storage,"demo",records,ids).size,0);
  }
  storage.setItem(questStorageKey("demo"),'{"version":2,"completed":["castle","castle","park","unknown",null]}');
  assert.deepEqual([...readCompletions(storage,"demo",records,ids)],["castle"]);
  const blocked={getItem(){throw Error("blocked")},setItem(){throw Error("quota")}};
  assert.equal(readCompletions(blocked,"demo",records,ids).size,0);
  assert.equal(saveCompletions(blocked,"demo",records),false);
});
test("Leaflet integrity, selected marker and separated CSS are preserved",()=>{
  const html=readFileSync(new URL("./index.html",import.meta.url),"utf8"),app=readFileSync(new URL("./app.js",import.meta.url),"utf8"),css=readFileSync(new URL("./style.css",import.meta.url),"utf8");
  assert.ok(html.includes("sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="));
  assert.ok(app.includes("is-selected"));assert.ok(css.includes(".pin.is-selected"));
  assert.doesNotMatch(html,/<style|style=/);assert.doesNotMatch(app,/style=/);
  assert.ok(app.includes('document.querySelector("dialog[open]")'));
});
