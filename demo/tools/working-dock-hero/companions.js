import {crewPose} from './crew-pose.js';
export const heroRuntime=new URL('./vendor/spine-canvas.mjs',import.meta.url).href;
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/hero/',import.meta.url);
export async function createCompanions(context,loadImage,root=source){
  const override=new URLSearchParams(location.search).get('runtime');
  const runtime=override?new URL(override,location.href):new URL(heroRuntime);
  if(override&&runtime.origin!==location.origin)throw new Error('本地运行库需与预览同源');
  const [spine,json,text,image]=await Promise.all([import(runtime.href),fetch(new URL('companions.json',root)).then(r=>r.json()),fetch(new URL('companions.atlas',root)).then(r=>r.text()),loadImage(new URL('companions.png',root))]);
  const atlas=new spine.TextureAtlas(text);atlas.pages[0].setTexture(new spine.CanvasTexture(image));
  const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json);
  const skeleton=new spine.Skeleton(data),renderer=new spine.SkeletonRenderer(context);
  return (_mint,_peach,blink,state)=>{
    skeleton.setToSetupPose();
    for(const [name,pose]of Object.entries(crewPose(state))){
      const bone=skeleton.findBone(name);
      for(const [key,value]of Object.entries(pose))if(key==='x'||key==='y')bone[key]+=value;else bone[key]=value;
    }
    for(const id of ['mint','peach']){
      const happy=blink||(state.joy??0)>.5;
      skeleton.setAttachment(id+'-face',happy?null:id+'-face');
      skeleton.setAttachment(id+'-happy',happy?id+'-happy':null);
    }
    skeleton.updateWorldTransform(spine.Physics.none);
    // Contact shadow stays on the floor when the cloth bodies rise.
    context.save();context.fillStyle='#19161938';
    for(const [x,y,w]of [[363,1036,28],[446,1048,25]]){context.beginPath();context.ellipse(x,y,w,4.5,0,0,Math.PI*2);context.fill();}
    context.scale(1,-1);renderer.draw(skeleton);context.restore();
    globalThis.dockHeroCrew={bones:Object.fromEntries(['mint','peach','mint-hand','peach-hand'].map(n=>{const b=skeleton.findBone(n);return [n,{x:b.worldX,y:b.worldY,rotation:b.rotation}];})),happy:!!(blink||(state.joy??0)>.5)};
  };
}
