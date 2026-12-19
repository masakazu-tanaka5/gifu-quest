import test from "node:test";
import assert from "node:assert/strict";
import {story,characters} from "./story.js";
import {spots} from "./spots.js";
import {quests} from "./quests.js";
import {openingStorageKey,storyStorageKey,openingSeen,markOpeningSeen,readStoryProgress,saveStoryProgress,collectionSignature,shouldCelebrate} from "./story-logic.js";
const ids=spots.map(s=>s.id);
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("opening seen flag survives reload independently from both modes",()=>{
  const s=memory();assert.equal(openingSeen(s),false);
  assert.equal(markOpeningSeen(s),true);assert.equal(openingSeen(s),true);
  saveStoryProgress(s,"demo",new Set());saveStoryProgress(s,"gps",new Set());
  assert.equal(openingSeen(s),true);
  for(const data of ["invalid","null","[]",'{"seen":"true"}']){s.setItem(openingStorageKey,data);assert.equal(openingSeen(s),false)}
});
test("achievement uses the registered IDs, not a fixed count or Set size",()=>{
  const complete=new Set(ids),seen=new Set();
  assert.equal(shouldCelebrate(ids,complete,seen),true);
  assert.equal(shouldCelebrate([],complete,seen),false);
  assert.equal(shouldCelebrate([...ids,"new-place"],complete,seen),false);
  seen.add(collectionSignature(ids));
  assert.equal(shouldCelebrate([...ids].reverse(),complete,seen),false);
  complete.add("new-place");assert.equal(shouldCelebrate([...ids,"new-place"],complete,seen),true);
  assert.equal(shouldCelebrate(["a"],new Set(["unknown"]),new Set()),false);
});
test("mode-specific achievement persists, resets independently, and preserves old records",()=>{
  const s=memory(),signature=collectionSignature(ids);
  s.setItem("gifu-quest-v1-demo",'["castle"]');
  s.setItem("gifu-quest-v2-demo",'{"version":2,"completed":["castle"]}');
  saveStoryProgress(s,"demo",new Set([signature]));
  assert.deepEqual([...readStoryProgress(s,"demo")],[signature]);
  assert.equal(readStoryProgress(s,"gps").size,0);
  saveStoryProgress(s,"gps",new Set([signature]));saveStoryProgress(s,"demo",new Set());
  assert.equal(readStoryProgress(s,"demo").size,0);
  assert.equal(readStoryProgress(s,"gps").size,1);
  assert.equal(s.getItem("gifu-quest-v1-demo"),'["castle"]');
  assert.equal(s.getItem("gifu-quest-v2-demo"),'{"version":2,"completed":["castle"]}');
});
test("story storage tolerates corrupt data and denied access",()=>{
  const s=memory();
  for(const data of ["invalid","null","[]",'{"version":3,"achievements":{}}','{"version":2,"achievements":["x"]}']){
    s.setItem(storyStorageKey("demo"),data);assert.equal(readStoryProgress(s,"demo").size,0);
  }
  s.setItem(storyStorageKey("demo"),'{"version":3,"achievements":["x","x",null,12]}');
  assert.deepEqual([...readStoryProgress(s,"demo")],["x"]);
  const denied={getItem(){throw Error("denied")},setItem(){throw Error("denied")}};
  assert.equal(openingSeen(denied),false);assert.equal(markOpeningSeen(denied),false);
  assert.equal(readStoryProgress(denied,"demo").size,0);assert.equal(saveStoryProgress(denied,"demo",new Set()),false);
});
test("every scene has a replaceable original character; each place has unique dialogue",()=>{
  assert.deepEqual(Object.keys(story.discoveries).sort(),[...ids].sort());
  const scenes=[story.opening,story.correct,story.reward,story.achievement,...Object.values(story.discoveries)];
  for(const scene of scenes){assert.ok(scene.title);assert.ok(scene.lines.length);assert.ok(scene.lines.every(v=>typeof v==="string"&&v));assert.ok(characters[scene.characterId]?.portrait)}
  assert.equal(new Set(Object.values(story.discoveries).map(s=>s.lines.join(""))).size,ids.length);
  assert.match(story.fictionNotice,/フィクション/);
  assert.equal(characters.tsumugi.portrait.type,"css");assert.equal(characters.tsumugi.portrait.src,null);
});
test("card numbers are explicit, unique and independent of spot ordering",()=>{
  const expected={castle:"GIFU-001",park:"GIFU-002",buddha:"GIFU-003",inaba:"GIFU-004",media:"GIFU-005"};
  for(const s of [...spots].reverse())assert.equal(quests[s.id].card.number,expected[s.id]);
  assert.equal(new Set(ids.map(id=>quests[id].card.number)).size,ids.length);
});
