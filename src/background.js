import OBR,{buildLabel} from '@owlbear-rodeo/sdk';
import {ID,BADGE,desiredBadges} from './core.js';
const base = new URL('.', location.href);
const url = name => new URL(name,base).href;
const TOKEN_FILTER=[{key:'layer',value:'CHARACTER'},{key:'type',value:'IMAGE'}];
async function openPanel(context,elementId,notes=false){
  const page=new URL('index.html',base);
  page.searchParams.set('tokens',JSON.stringify(context.items.map(i=>i.id)));
  if(notes)page.searchParams.set('notes','1');
  await OBR.popover.open({id:`${ID}/panel`,url:page.href,width:420,height:610,anchorElementId:elementId});
}
async function registerMenus(){
  await OBR.contextMenu.create({id:`${ID}/edit`,icons:[{icon:url('icon.svg'),label:'Action Economy',filter:{every:TOKEN_FILTER}}],onClick:(context,elementId)=>openPanel(context,elementId)});
  await OBR.contextMenu.create({id:`${ID}/notes`,icons:[{icon:url('note.svg'),label:'Image Notes',filter:{max:1,every:TOKEN_FILTER}}],onClick:(context,elementId)=>openPanel(context,elementId,true)});
}
let pending=false,running=false,ready=false;
function queue(){pending=true;if(!running)void reconcile();}
async function reconcile(){
  running=true;
  try {
    while(pending){
      pending=false;
      if(!ready||!await OBR.scene.isReady())continue;
      const [items,local,role,dpi]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems(i=>!!i.metadata?.[BADGE]),OBR.player.getRole(),OBR.scene.grid.getDpi()]);
      if(!ready)continue;
      const wanted=desiredBadges(items,role,dpi);
      const desired=new Map(wanted.map(b=>[b.parent,b]));
      const kept=new Set(),remove=[],add=[];
      for(const item of local){
        const old=item.metadata[BADGE]; const next=desired.get(old.parent);
        if(!next||kept.has(old.parent)||JSON.stringify(old)!==JSON.stringify(next))remove.push(item.id);
        else kept.add(old.parent);
      }
      for(const b of wanted){
        if(kept.has(b.parent))continue;
        const item=buildLabel().name('Action economy indicator').plainText(b.text).fontSize(b.fontSize).fontWeight(700).fillColor('#e5fff4').backgroundColor('#132e2a').backgroundOpacity(.94).cornerRadius(7).padding(5).pointerWidth(0).pointerHeight(0).textAlign('CENTER').position(b.position).attachedTo(b.parent).layer('ATTACHMENT').locked(true).disableHit(true).visible(b.visible).metadata({[BADGE]:b}).build();
        item.disableAttachmentBehavior=['POSITION','SCALE','ROTATION'];
        add.push(item);
      }
      if(!ready)continue;
      if(remove.length)await OBR.scene.local.deleteItems(remove);
      if(add.length&&ready)await OBR.scene.local.addItems(add);
    }
  } catch(e){console.error('Action Economy badge sync',e);}
  finally{running=false;if(pending&&ready)queue();}
}
OBR.onReady(async()=>{
  try{await registerMenus();}catch(e){console.error('Action Economy menu registration',e);}
  OBR.scene.items.onChange(queue);
  OBR.scene.grid.onChange(queue);
  OBR.player.onChange(queue);
  OBR.scene.onReadyChange(value=>{ready=value;if(value)queue();});
  ready=await OBR.scene.isReady();if(ready)queue();
});
