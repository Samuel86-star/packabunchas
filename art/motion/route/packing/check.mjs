import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as spine from '../../../../demo/tools/working-dock-hero/vendor/spine-canvas.mjs';
import {applyPackingPose} from './pose.mjs';
const json=JSON.parse(await readFile(new URL('packing_berth.json',import.meta.url),'utf8'));
const atlas=new spine.TextureAtlas(await readFile(new URL('packing_berth.atlas',import.meta.url),'utf8'));
const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json);
const first=new spine.Skeleton(data),second=new spine.Skeleton(data);
const pose=(s,input)=>applyPackingPose(spine,s,data,input);
const epsilon=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} != ${b}`);
for(const total of [1,5,6,10]){
 for(let modules=1;modules<=total;modules++){
  const before=pose(first,{modules:modules-1,total});
  const start=pose(first,{modules,total,animation:'packing_advance_module',frame:0});
  epsilon(before.hingeY,start.hingeY);
  const final=pose(first,{modules,total,animation:'packing_advance_module',frame:18});
  const stable=pose(first,{modules,total});
  epsilon(final.hingeY,stable.hingeY);epsilon(before.hingeY-final.hingeY,20/total);
 }
}
for(const frame of [0,54,90,138,180])assert.equal(pose(first,{animation:'ambient_idle',frame,powered:false}).windowAlpha,0);
for(const flag of ['interrupted','reducedMotion']){
 const a=pose(first,{animation:'packing_close_and_light',frame:12,powered:true,modules:5,[flag]:true});
 const b=pose(first,{powered:true,modules:5});
 assert.equal(a.windowAlpha,b.windowAlpha);epsilon(a.hingeY,b.hingeY);epsilon(a.clipY,b.clipY);epsilon(a.clipRotation,0);
}
pose(first,{modules:2,powered:false});
const remembered=first.findBone('hinge_01').y;
pose(second,{modules:5,powered:true,animation:'packing_close_and_light',frame:26});
assert.equal(first.findBone('hinge_01').y,remembered);
assert.equal(first.findSlot('window_warm').color.a,0);
const f0=pose(first,{animation:'ambient_idle',powered:true,frame:0});
const f180=pose(first,{animation:'ambient_idle',powered:true,frame:180});
epsilon(f0.windowAlpha,f180.windowAlpha);epsilon(f0.berthAlpha,f180.berthAlpha);
console.log('PASS: 22 first-clear steps across 1/5/6/10-section totals, unpowered loop, interrupted/reduced restoration, instance independence, ambient seam');
