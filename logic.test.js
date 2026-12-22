import test from "node:test";
import assert from "node:assert/strict";
import {distanceMeters,canDiscover,readRecords,storageKey,stepPosition,interpolatePosition} from "./logic.js";
import {spots,cityHall,mapLocations} from "./spots.js";
test("distance calculation",()=>{
  assert.equal(distanceMeters(spots[0],spots[0]),0);
  assert.ok(Math.abs(distanceMeters({lat:0,lng:0},{lat:0,lng:1})-111195)<1);
  assert.ok(distanceMeters(spots[0],spots[1])>600);
});
test("trial mode checks distance",()=>{
  assert.equal(canDiscover(spots[0],spots[0],"demo"),true);
  assert.equal(canDiscover(spots[0],spots[1],"demo"),false);
  assert.equal(canDiscover(null,spots[0],"demo"),false);
});
test("GPS needs recent and sufficiently accurate fix",()=>{
  const now=Date.now(),s=spots[0],p={lat:s.lat,lng:s.lng,accuracy:20,timestamp:now};
  assert.equal(canDiscover(p,s,"gps",now),true);
  assert.equal(canDiscover({...p,accuracy:51},s,"gps",now),false);
  assert.equal(canDiscover({...p,timestamp:now-30001},s,"gps",now),false);
  assert.equal(canDiscover({...p,timestamp:now+1},s,"gps",now),false);
  assert.equal(canDiscover(s,s,"gps",now),false);
});
test("records isolated by mode and validated",()=>{
  const m=new Map([[storageKey("demo"),'["castle","castle","unknown"]'],[storageKey("gps"),"invalid"]]);
  const storage={getItem:k=>m.get(k)};
  assert.deepEqual([...readRecords(storage,"demo",spots.map(s=>s.id))],["castle"]);
  assert.equal(readRecords(storage,"gps",[]).size,0);
  assert.notEqual(storageKey("demo"),storageKey("gps"));
});
test("five valid, distinct spot records",()=>{
  assert.equal(spots.length,5);
  assert.equal(new Set(spots.map(s=>s.id)).size,5);
  for(const s of spots){assert.ok(s.lat>35.4&&s.lat<35.5);assert.ok(s.lng>136.7&&s.lng<136.9);assert.ok(s.radius>0);assert.match(s.source,/^https:\/\//);}
});
test("city hall is a selectable information location outside collectible spots",()=>{
  assert.equal(mapLocations.length,spots.length+1);
  assert.equal(new Set(mapLocations.map(s=>s.id)).size,mapLocations.length);
  assert.ok(mapLocations.includes(cityHall));
  assert.ok(!spots.some(s=>s.id===cityHall.id));
  assert.equal(cityHall.type,"information");
  assert.ok(cityHall.lat>35.42&&cityHall.lat<35.43&&cityHall.lng>136.75&&cityHall.lng<136.77);
  assert.ok(cityHall.overview.paragraphs.length>0);
  assert.match(cityHall.overview.sourceUrl,/^https:\/\/www.city.gifu.lg.jp\//);
  const storage={getItem:()=>JSON.stringify(["castle",cityHall.id])};
  assert.deepEqual([...readRecords(storage,"demo",spots.map(s=>s.id))],["castle"]);
});
test("directional movement advances approximately 35 meters",()=>{
  const p={lat:35.43,lng:136.77};
  for(const dir of ["north","south","east","west"]){
    assert.ok(Math.abs(distanceMeters(p,stepPosition(p,dir))-35)<0.01);
  }
  assert.ok(stepPosition(p,"north").lat>p.lat);
  assert.ok(stepPosition(p,"west").lng<p.lng);
});
test("walking interpolation reaches target without overshoot",()=>{
  const from={lat:35.4,lng:136.7},to={lat:35.5,lng:136.8};
  assert.deepEqual(interpolatePosition(from,to,-1),from);
  assert.deepEqual(interpolatePosition(from,to,2),to);
  const halfway=interpolatePosition(from,to,0.5);
  assert.ok(Math.abs(halfway.lat-35.45)<1e-9);
  assert.ok(Math.abs(halfway.lng-136.75)<1e-9);
});
