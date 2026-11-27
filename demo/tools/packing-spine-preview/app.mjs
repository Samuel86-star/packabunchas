import * as spine from '../working-dock-hero/vendor/spine-canvas.mjs';
import {applyPackingPose} from '../../../art/motion/route/packing/pose.mjs';
const root=new URL('../../../',import.meta.url), params=new URLSearchParams(location.search);
const width=Number(params.get('width')||390),height=width===320?568:844;
const canvas=document.querySelector('canvas');canvas.width=width;canvas.height=height;
if(params.has('capture'))document.body.classList.add('capture');
const ctx=canvas.getContext('2d'), asset='art/motion/route/packing/';
const load=async path=>{const i=new Image();i.src=new URL(path,root).href;await i.decode();return i;};
const [json,atlasText,atlasPage,scene,ramp,frame]=await Promise.all([
  fetch(new URL(asset+'packing_berth.json',root)).then(r=>r.json()),
  fetch(new URL(asset+'packing_berth.atlas',root)).then(r=>r.text()),
  load(asset+'packing_berth.png'),load('art/backgrounds/route/packing/scene_tile.png'),
  load('art/backgrounds/route/packing/occluder_ramp.png'),load('art/backgrounds/route/packing/occluder_hatch_frame.png')]);
const atlas=new spine.TextureAtlas(atlasText);atlas.pages[0].setTexture(new spine.CanvasTexture(atlasPage));
const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json);
const skeleton=new spine.Skeleton(data),renderer=new spine.SkeletonRenderer(ctx);
let input={animation:'ambient_idle',frame:0,modules:5,total:5,powered:true,reducedMotion:false,interrupted:false};
let output,playing=false,last=0;
function draw(){
  const scale=width/1440;
  // Derive the same level-18 focus and tile phase used by P1/P2 recomposition.
  const tileHeight=3463*scale,pitch=Math.round(1847*width/768)*.12;
  const offset=Math.round(height*.57)-tileHeight*.12-6*pitch+.315365*tileHeight;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
  ctx.save();ctx.translate(0,offset);ctx.scale(scale,scale);ctx.drawImage(scene,0,0);
  output=applyPackingPose(spine,skeleton,data,input);
  ctx.save();ctx.translate(1293.75,1183.125);ctx.scale(1,-1);renderer.draw(skeleton);ctx.restore();
  ctx.drawImage(ramp,1044,1533);ctx.drawImage(frame,1168,1457);ctx.restore();
  return snapshot();
}
function snapshot(){return {host:'Chromium + official Spine Canvas 4.2.119',productionClient:false,nativeProject:false,viewport:{width,height},input:{...input},pose:{...output},slots:skeleton.slots.map(s=>s.data.name),rootAnchorPx:[1293.75,1183.125],atlasPages:atlas.pages.map(p=>p.name)};}
window.packingSpinePreview={setPose(pose){input={...input,...pose};playing=false;return draw();},snapshot,draw};
window.render_game_to_text=()=>JSON.stringify(snapshot());
document.querySelector('#animation').onchange=e=>{input.animation=e.target.value;input.frame=0;draw();};
document.querySelector('#frame').oninput=e=>{playing=false;input.frame=Number(e.target.value);draw();};
document.querySelector('#powered').onchange=e=>{input.powered=e.target.checked;draw();};
document.querySelector('#reduced').onchange=e=>{input.reducedMotion=e.target.checked;draw();};
document.querySelector('#play').onclick=()=>{playing=!playing;last=performance.now();};
function tick(now){if(playing){input.frame+=(now-last)*.03;const max=input.animation==='ambient_idle'?180:input.animation==='packing_advance_module'?18:34;input.frame%=max;draw();}last=now;requestAnimationFrame(tick);}
draw();requestAnimationFrame(tick);
