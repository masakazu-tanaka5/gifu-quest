export const openingStorageKey="gifu-quest-story-opening";
export const storyStorageKey=mode=>"gifu-quest-v3-"+mode;
export function openingSeen(storage){
  try{return JSON.parse(storage.getItem(openingStorageKey)||"null")?.seen===true}catch{return false}
}
export function markOpeningSeen(storage){
  try{storage.setItem(openingStorageKey,JSON.stringify({version:1,seen:true}));return true}catch{return false}
}
export function collectionSignature(ids){return JSON.stringify([...new Set(ids)].sort())}
export function readStoryProgress(storage,mode){
  try{
    const data=JSON.parse(storage.getItem(storyStorageKey(mode))||"null");
    return new Set(data?.version===3&&Array.isArray(data.achievements)?data.achievements.filter(v=>typeof v==="string"):[]);
  }catch{return new Set()}
}
export function saveStoryProgress(storage,mode,achievements){
  try{storage.setItem(storyStorageKey(mode),JSON.stringify({version:3,achievements:[...achievements]}));return true}catch{return false}
}
export function shouldCelebrate(ids,completed,achievements){
  return ids.length>0&&ids.every(id=>completed.has(id))&&!achievements.has(collectionSignature(ids));
}
