export const ID = 'com.lawnnice.action-economy';
export const KEY = `${ID}/state`;
export const BADGE = `${ID}/badge`;
export const TYPES = ['action','bonus','reaction'];
export const MAX_NOTES = 12;
export const isToken = i => i?.type === 'IMAGE' && i.layer === 'CHARACTER';
export const isTracked = i => isToken(i) && !!i.metadata?.[KEY];
export const visibleTo = (i, role) => role === 'GM' || i.visible !== false;
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const int = (v,fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
export const imageUrl = v => {try {const u=new URL(v);return ['https:','http:'].includes(u.protocol) ? u.href : '';} catch {return '';}};
export const fresh = () => ({version:1,action:1,bonus:1,reaction:1,maxAction:1,maxBonus:1,maxReaction:1,movement:30,maxMovement:30,step:5,notes:[]});
export function normalize(raw) {
  const s = {...fresh(), ...(raw && typeof raw === 'object' ? raw : {})};
  for (const [key,maxKey,cap] of [['action','maxAction',9],['bonus','maxBonus',9],['reaction','maxReaction',9],['movement','maxMovement',9999]]) {
    s[maxKey] = clamp(int(s[maxKey],fresh()[maxKey]),0,cap);
    s[key] = clamp(int(s[key],s[maxKey]),0,s[maxKey]);
  }
  s.step=clamp(int(s.step,5),1,9999);
  s.notes=Array.isArray(s.notes)?s.notes.filter(n=>n && typeof n.id==='string' && imageUrl(n.url)).slice(0,MAX_NOTES).map(n=>({id:n.id,sourceId:String(n.sourceId??''),title:String(n.title??'Image note').slice(0,100),url:imageUrl(n.url)})):[];
  return {version:1,action:s.action,bonus:s.bonus,reaction:s.reaction,maxAction:s.maxAction,maxBonus:s.maxBonus,maxReaction:s.maxReaction,movement:s.movement,maxMovement:s.maxMovement,step:s.step,notes:s.notes};
}
export function change(raw, command) {
  const s=normalize(raw);
  switch(command.type) {
    case 'toggle': {const k=command.key;if(!TYPES.includes(k))return s;const max=s['max'+k[0].toUpperCase()+k.slice(1)];s[k]=s[k]>0?s[k]-1:max;break;}
    case 'move': s.movement=clamp(s.movement+int(command.delta,0),0,s.maxMovement);break;
    case 'reset': s.action=s.maxAction;s.bonus=s.maxBonus;s.reaction=s.maxReaction;s.movement=s.maxMovement;break;
    case 'configure': for(const k of ['maxAction','maxBonus','maxReaction','maxMovement','step']) if(command[k]!==undefined)s[k]=command[k];return change(normalize(s),{type:'reset'});
    case 'note-add': if(s.notes.length<MAX_NOTES && command.note && !s.notes.some(n=>n.id===command.note.id))s.notes.push(command.note);break;
    case 'note-remove': s.notes=s.notes.filter(n=>n.id!==command.id);break;
  }
  return normalize(s);
}
export function badgeText(raw) {
  const s=normalize(raw);
  const mark=(v,max)=>max===1?(v?'●':'○'):`${v}/${max}`;
  return `A ${mark(s.action,s.maxAction)}   B ${mark(s.bonus,s.maxBonus)}   R ${mark(s.reaction,s.maxReaction)}   M ${s.movement}${s.notes.length?`   ▣ ${s.notes.length}`:''}`;
}
export function noteFromImage(item,title,id) {
  const src=imageUrl(item?.image?.url);
  if(item?.type!=='IMAGE'||!src||!String(item.image.mime??'').startsWith('image/'))throw Error('Choose a still image from the scene.');
  return {id,sourceId:item.id,title:(String(title??'').trim()||item.name||'Image note').slice(0,100),url:src};
}
export const imageCandidates=(items,role,targetId)=>items.filter(i=>i.id!==targetId&&i.type==='IMAGE'&&String(i.image?.mime??'').startsWith('image/')&&imageUrl(i.image.url)&&visibleTo(i,role));
export function noteURL(note,items){return imageUrl(items.find(i=>i.id===note.sourceId&&i.type==='IMAGE')?.image?.url)||imageUrl(note.url);}
export async function applyCommand(obr, ids, command) {
  const set=new Set(ids);
  await obr.scene.items.updateItems(i=>set.has(i.id)&&isToken(i),draft=>{
    for(const i of draft){
      if(command.type==='stop') delete i.metadata[KEY];
      else if(command.type==='start') i.metadata[KEY]??=fresh();
      else if(i.metadata[KEY] || command.type==='note-add') i.metadata[KEY]=change(i.metadata[KEY],command);
    }
  });
}
export function desiredBadges(items,role,dpi=150) {
  return items.filter(i=>isTracked(i)&&visibleTo(i,role)).map(i=>{
    const state=normalize(i.metadata[KEY]);
    const fontSize=Math.max(10,Math.min(20,dpi*.095));
    const height=(i.image?.height??dpi)*dpi/(i.grid?.dpi||dpi)*Math.abs(i.scale?.y??1);
    const width=(i.image?.width??dpi)*dpi/(i.grid?.dpi||dpi)*Math.abs(i.scale?.x??1);
    const angle=(i.rotation??0)*Math.PI/180;
    const extent=(height*Math.abs(Math.cos(angle))+width*Math.abs(Math.sin(angle)))/2;
    return {parent:i.id,text:badgeText(state),position:{x:i.position.x,y:i.position.y-extent-fontSize*.9},fontSize,visible:i.visible!==false,notes:state.notes.length};
  });
}
