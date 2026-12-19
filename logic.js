const rad = n => n * Math.PI / 180;
export function distanceMeters(a,b) {
  const dlat = rad(b.lat-a.lat), dlng = rad(b.lng-a.lng);
  const h = Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlng/2)**2;
  return 6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function canDiscover(position, spot, mode, now = Date.now()) {
  if (!position || !spot || !["gps","demo"].includes(mode)) return false;
  if (mode === "gps" && (!Number.isFinite(position.accuracy) || position.accuracy > 50 || !Number.isFinite(position.timestamp) || now-position.timestamp>30000 || now<position.timestamp)) return false;
  return distanceMeters(position,spot) <= spot.radius;
}
export function storageKey(mode) { return "gifu-quest-v1-"+mode; }
// Approximate local movement within a city; Leaflet handles the visual map projection.
export function stepPosition(position,direction,meters=35){
  const delta=meters/6371000*180/Math.PI;
  if(direction==="north")return {...position,lat:position.lat+delta};
  if(direction==="south")return {...position,lat:position.lat-delta};
  const longitudeDelta=delta/Math.cos(rad(position.lat));
  if(direction==="east")return {...position,lng:position.lng+longitudeDelta};
  if(direction==="west")return {...position,lng:position.lng-longitudeDelta};
  return {...position};
}
export function interpolatePosition(from,to,t){
  const ratio=Math.min(1,Math.max(0,t));
  return {lat:from.lat+(to.lat-from.lat)*ratio,lng:from.lng+(to.lng-from.lng)*ratio};
}
export function readRecords(storage, mode, validIds) {
  try {
    const records = JSON.parse(storage.getItem(storageKey(mode)) || "[]");
    return new Set(Array.isArray(records) ? records.filter(id=>validIds.includes(id)) : []);
  } catch { return new Set(); }
}

export function questStorageKey(mode) { return "gifu-quest-v2-"+mode; }
// One set represents both completion and the corresponding unique card ownership.
export function readCompletions(storage, mode, records, validIds) {
  try {
    const data=JSON.parse(storage.getItem(questStorageKey(mode)) || "null");
    return new Set(data?.version===2 && Array.isArray(data.completed)
      ? data.completed.filter(id=>validIds.includes(id)&&records.has(id)) : []);
  } catch { return new Set(); }
}
export function saveCompletions(storage, mode, completed) {
  try { storage.setItem(questStorageKey(mode),JSON.stringify({version:2,completed:[...completed]}));return true; }
  catch { return false; }
}
export function spotState(id, records, completed) {
  return !records.has(id)?"undiscovered":completed.has(id)?"completed":"discovered";
}
export function answerQuest(id, choice, records, completed, quests) {
  const quest=quests[id];
  if(!records.has(id)||!quest||!Number.isInteger(choice)||choice<0||choice>=quest.choices.length)return {allowed:false};
  const correct=choice===quest.answer, acquired=correct&&!completed.has(id);
  if(correct)completed.add(id);
  return {allowed:true,correct,acquired};
}
