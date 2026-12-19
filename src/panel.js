import OBR from '@owlbear-rodeo/sdk';
import {KEY,MAX_NOTES,isToken,isTracked,visibleTo,normalize,applyCommand,imageCandidates,noteFromImage,noteURL,imageUrl} from './core.js';
const app=document.querySelector('#app'), notice=document.querySelector('#notice');
const params=new URLSearchParams(location.search), notesOnly=params.has('notes');
let fixed=null;try{const parsed=JSON.parse(params.get('tokens'));if(Array.isArray(parsed))fixed=parsed.filter(x=>typeof x==='string');}catch{}
let items=[],selection=[],role='PLAYER',ready=false,busy=false,query='',showAll=false,canEdit=false,ownerOnly=false;
let noticeTimer;
function message(text){notice.textContent=text;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,6500);}
function el(tag,classes='',text=''){const e=document.createElement(tag);if(classes)e.className=classes;if(text)e.textContent=text;return e;}
function button(text,fn,cls='',disabled=false){const b=el('button',cls,text);b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b;}
function img(src,alt,cls){const e=el('img',cls);e.alt=alt;e.src=imageUrl(src);e.referrerPolicy='no-referrer';return e;}
function editable(item){return role==='GM'||(canEdit&&(!ownerOnly||item.createdUserId===OBR.player.id));}
function visibleTokens(){return items.filter(i=>isToken(i)&&visibleTo(i,role));}
function targets(){const ids=fixed??selection;return visibleTokens().filter(i=>ids.includes(i.id));}
async function refresh(){if(!ready)return;items=await OBR.scene.items.getItems();render();}
async function run(ids,command){
  if(busy||!ready||!ids.length)return;
  busy=true;render();
  try{await applyCommand(OBR,ids,command);await refresh();}
  catch(e){console.error(e);message('Unable to update token. Check room permissions or try again.');}
  finally{busy=false;render();}
}
function modal(title){
  const d=el('dialog');const r=el('div','row space');r.append(el('h2','',title),button('Close',()=>d.close()));d.append(r);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});return d;
}
function field(label,input){const f=el('label','field');f.append(el('span','',label),input);return f;}
function configure(item,s){
  const d=modal('Resource settings');const form=el('form');const inputs={};
  for(const [k,label,max,min] of [['maxAction','Actions',9,0],['maxBonus','Bonus actions',9,0],['maxReaction','Reactions',9,0],['maxMovement','Movement maximum (ft)',9999,0],['step','Movement step (ft)',9999,1]]){
    const x=el('input');x.type='number';x.min=min;x.max=max;x.step=1;x.required=true;x.value=s[k];inputs[k]=x;form.append(field(label,x));
  }
  form.append(el('p','muted','Saving settings also refills this token’s resources.'),button('Save & refill',()=>{},'primary'));form.lastChild.type='submit';
  form.addEventListener('submit',e=>{e.preventDefault();const command={type:'configure'};for(const [k,x] of Object.entries(inputs))command[k]=x.valueAsNumber;d.close();void run([item.id],command);});d.append(form);d.showModal();
}
function viewNote(item,note){
  const d=modal(note.title);const asset=img(noteURL(note,items),note.title,'viewer');asset.addEventListener('error',()=>{asset.hidden=true;d.append(el('p','muted','Image unavailable. Ask the owner to place the original Owlbear asset on the scene again and reattach it.'));});d.append(asset,el('p','muted',`Shared image note · ${item.name||'Token'}`));d.showModal();
}
function pickImage(item){
  const candidates=imageCandidates(items,role,item.id);const d=modal('Add image note');
  if(!candidates.length){d.append(el('p','muted','Drag an uploaded image from the Owlbear asset dock onto the scene, then open this picker again.'));d.showModal();return;}
  const form=el('form');const select=el('select');const title=el('input');title.maxLength=100;title.placeholder='Optional note title';
  for(const c of candidates){const opt=el('option','',`${c.name||'Unnamed image'} · ${c.layer}`);opt.value=c.id;select.append(opt);}
  const preview=img(candidates[0].image.url,'Selected image','picker-preview');select.addEventListener('change',()=>{preview.src=imageUrl(candidates.find(c=>c.id===select.value)?.image.url);});
  form.append(el('p','muted','Select a scene image uploaded to Owlbear. The note will be visible to everyone who can see the token.'),field('Image',select),preview,field('Title',title));
  const add=button('Attach note',()=>{},'primary');add.type='submit';form.append(add);
  form.addEventListener('submit',e=>{e.preventDefault();try{const source=candidates.find(c=>c.id===select.value);const note=noteFromImage(source,title.value,crypto.randomUUID());d.close();void run([item.id],{type:'note-add',note});}catch(err){message(err.message);}});d.append(form);d.showModal();
}
function noteSection(card,item,s,allowed){
  const notes=el('div','note-list');const row=el('div','row space');row.append(el('h3','',`Image notes (${s.notes.length})`),button('+ Add image',()=>pickImage(item),'',busy||!allowed||s.notes.length>=MAX_NOTES));notes.append(row);
  if(!s.notes.length)notes.append(el('small','','No shared notes yet.'));
  for(const n of s.notes){const r=el('div','note-row');r.append(img(noteURL(n,items),n.title,''),button(n.title,()=>viewNote(item,n)));if(allowed)r.append(button('Remove',()=>{const d=modal('Remove image note?');d.append(el('p','','This removes the note for everyone, not the original Owlbear asset.'),button('Remove note',()=>{d.close();void run([item.id],{type:'note-remove',id:n.id});},'danger'));d.showModal();},'danger',busy));notes.append(r);}
  card.append(notes);
}
function card(item){
  const s=normalize(item.metadata?.[KEY]);const tracked=isTracked(item),allowed=editable(item),disabled=busy||!allowed;
  const c=el('article','card');const heading=el('div','row');const name=el('div','name');name.append(el('h2','',item.name||'Unnamed token'),el('small','',tracked?'Tracking enabled':'Not tracked'));heading.append(img(item.image.url,item.name||'Token','portrait'),name);if(tracked)heading.append(el('span','pill',`${s.action+s.bonus+s.reaction} ready`));c.append(heading);
  if(!notesOnly&&!tracked)c.append(el('p','muted','Enable tracking to show the economy indicator on this token.'),button('Start tracking',()=>run([item.id],{type:'start'}),'primary',disabled));
  if(!notesOnly&&tracked){
    const r=el('div','resources');for(const [k,max,label] of [['action','maxAction','Action'],['bonus','maxBonus','Bonus'],['reaction','maxReaction','Reaction']]){const b=button('',()=>run([item.id],{type:'toggle',key:k}),`resource ${s[k]>0?'ready':'spent'}`,disabled||s[max]===0);b.append(el('b','',`${s[k]}/${s[max]}`),el('span','',label));b.title='Spend one; click again at zero to restore';r.append(b);}c.append(r);
    const m=el('div','movement'),label=el('div');label.append(el('small','','Movement remaining'),el('div','',`${s.movement} / ${s.maxMovement} ft`));const controls=el('div','steps');controls.append(button(`−${s.step}`,()=>run([item.id],{type:'move',delta:-s.step}),'',disabled||s.movement===0),button(`+${s.step}`,()=>run([item.id],{type:'move',delta:s.step}),'',disabled||s.movement===s.maxMovement));m.append(label,controls);const bar=el('div','bar'),fill=el('span');fill.style.width=`${s.maxMovement?100*s.movement/s.maxMovement:0}%`;bar.append(fill);c.append(m,bar);
    const a=el('div','actions');a.append(button('Reset turn',()=>run([item.id],{type:'reset'}),'primary',disabled),button('Settings',()=>configure(item,s),'',disabled),button('Stop tracking',()=>{const d=modal('Stop tracking?');d.append(el('p','','This removes the indicator, resource settings and all attached notes for this token.'),button('Stop tracking',()=>{d.close();void run([item.id],{type:'stop'});},'danger'));d.showModal();},'danger',disabled));c.append(a);
  }
  noteSection(c,item,s,allowed);return c;
}
function render(){
  app.replaceChildren();if(!ready){app.append(el('h1','','Action Economy'),el('p','muted','Open a scene in Owlbear Rodeo to begin.'));return;}
  const header=el('header','header'),title=el('div');title.append(el('h1','',notesOnly?'Image Notes':'Action Economy'),el('small','',notesOnly?'Shared token illustrations':'A Action · B Bonus · R Reaction · M Movement'));header.append(title);if(fixed&&!notesOnly)header.append(button('All tokens',()=>{fixed=null;showAll=true;render();}));app.append(header);
  let selected=targets(),list=(fixed||(!showAll&&selected.length))?selected:visibleTokens();
  if(!notesOnly){const modes=el('div','row');if(!fixed){modes.append(button('Selected',()=>{showAll=false;render();},!showAll?'primary':'',!selected.length),button('All tokens',()=>{showAll=true;render();},showAll?'primary':''));}if(selected.length>1){const available=selected.filter(editable),tracked=available.filter(isTracked);modes.append(button(`Track ${available.length}`,()=>run(available.map(i=>i.id),{type:'start'}),'',busy||!available.length),button(`Reset ${tracked.length}`,()=>run(tracked.map(i=>i.id),{type:'reset'}),'',busy||!tracked.length));}if(role==='GM'&&visibleTokens().some(isTracked)){modes.append(button('Reset all tracked',()=>{const d=modal('Reset all tracked tokens?');d.append(el('p','','Refill actions, reactions and movement without removing image notes.'),button('Reset all',()=>{d.close();void run(visibleTokens().filter(isTracked).map(i=>i.id),{type:'reset'});},'primary'));d.showModal();},'',busy));}app.append(modes);
    if(list.length>4){const input=el('input','search');input.type='search';input.placeholder='Find a token…';input.value=query;input.style.marginTop='10px';input.addEventListener('input',()=>{query=input.value;for(const node of app.querySelectorAll('[data-token-name]'))node.hidden=!node.dataset.tokenName.includes(query.toLowerCase());});app.append(input);}
  }
  if(!list.length){app.append(el('div','empty','No visible character tokens. Drag a character onto the scene or select a token.'));return;}
  for(const token of list){const c=card(token);c.dataset.tokenName=(token.name||'').toLowerCase();c.hidden=!!query&&!c.dataset.tokenName.includes(query.toLowerCase());app.append(c);}
}
if(!OBR.isAvailable){app.replaceChildren(el('h1','','Action Economy Tracker'),el('p','muted','Install the manifest in your Owlbear Rodeo room to use this extension.'));}
else OBR.onReady(async()=>{
  try{
    role=await OBR.player.getRole();canEdit=role==='GM'||await OBR.player.hasPermission('CHARACTER_UPDATE');ownerOnly=role!=='GM'&&await OBR.player.hasPermission('CHARACTER_OWNER_ONLY');
    selection=await OBR.player.getSelection()||[];
    OBR.scene.items.onChange(next=>{items=next;render();});
    OBR.player.onChange(p=>{selection=p.selection||[];role=p.role;render();});
    OBR.scene.onReadyChange(async value=>{ready=value;if(value)await refresh();else{items=[];render();}});
    ready=await OBR.scene.isReady();if(ready)await refresh();else render();
  }catch(e){console.error(e);message('Could not connect to Owlbear Rodeo. Reload this extension.');}
});
