// Uses the approved data, atlas, bone transforms and near-rim jaw order intact.
const base=new URL('../../../assets/art/journal-source/home/handmade/working-dock/assembly/',import.meta.url);
export const officialRuntime='https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs';
export async function createAssembly(context,loadImage,defaultRuntime=officialRuntime){
  const params=new URLSearchParams(location.search);
  const override=params.get('runtime');
  const runtime=override?new URL(override,location.href):new URL(defaultRuntime,location.href);
  if(override&&runtime.origin!==location.origin)throw new Error('本地运行库需与预览同源');
  const read=async(name,type)=>{const r=await fetch(new URL(name,base),{cache:'no-store'});if(!r.ok)throw new Error(name);return r[type]();};
  const [spine,text,image,json,cuts]=await Promise.all([import(runtime.href),read('assembly.atlas','text'),loadImage(new URL('assembly.png',base)),read('assembly.json','json'),read('source/cuts.json','json')]);
  const atlas=new spine.TextureAtlas(text);atlas.pages[0].setTexture(new spine.CanvasTexture(image));
  const reader=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
  const data=reader.readSkeletonData(json),skeleton=new spine.Skeleton(data),animation=data.findAnimation('assemble');
  const renderer=new spine.SkeletonRenderer(context);
  return seconds=>{
    skeleton.setToSetupPose();
    if(seconds!==null)animation.apply(skeleton,0,seconds,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);
    skeleton.updateWorldTransform(spine.Physics.none);
    context.save();context.translate(...cuts.origin);context.scale(1,-1);renderer.draw(skeleton);context.restore();
  };
}

export async function createCompanions(context,loadImage){
  const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/life/',import.meta.url);
  const params=new URLSearchParams(location.search),override=params.get('runtime');
  const runtime=override?new URL(override,location.href):new URL(officialRuntime);
  if(override&&runtime.origin!==location.origin)throw new Error('本地运行库需与预览同源');
  const [spine,text,image,json]=await Promise.all([import(runtime.href),fetch(new URL('companions.atlas',source),{cache:'no-store'}).then(r=>r.text()),loadImage(new URL('companions.png',source)),fetch(new URL('companions.json',source),{cache:'no-store'}).then(r=>r.json())]);
  const atlas=new spine.TextureAtlas(text);atlas.pages[0].setTexture(new spine.CanvasTexture(image));
  const reader=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
  const skeleton=new spine.Skeleton(reader.readSkeletonData(json)),renderer=new spine.SkeletonRenderer(context);
  return (mint,peach,blink)=>{
    skeleton.setToSetupPose();
    for(const [id,amount]of [['mint',mint],['peach',peach]]){
      const bone=skeleton.findBone(id);bone.rotation=4.87*amount;bone.scaleX=1+.018*amount;bone.scaleY=1-.025*amount;
      if(blink)skeleton.setAttachment(id+'-eyes',id+'-eyes');
    }
    skeleton.updateWorldTransform(spine.Physics.none);context.save();context.scale(1,-1);renderer.draw(skeleton);context.restore();
  };
}
