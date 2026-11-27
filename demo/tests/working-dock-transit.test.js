import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dockFrame,portPlanets,transitFrame,workStart,cartStart,PERIOD,TRANSIT_DURATION,TRANSIT_PERIOD,transitStart} from '../tools/working-dock-transit/motion.js';
test('无环远景在窗外进出，小屏直径保持在 60–80 px，尺寸变化低于 8%',()=>{
 const start=transitStart('first');
 assert.equal(transitFrame(start-.001).transit,null);
 const a=transitFrame(start).transit,b=transitFrame(start+TRANSIT_DURATION-.001).transit;
 assert.ok(a.x+128*a.scale<0&&b.x-128*b.scale>941);
 assert.equal(transitFrame(start+TRANSIT_DURATION).transit,null);
 for(let t=0;t<TRANSIT_DURATION;t+=.05){
  const f=transitFrame(start+t),diameter=f.transit.scale*256*320/941;
  assert.ok(diameter>=60&&diameter<=80);
 }
 assert.ok(b.scale/a.scale>1.05&&b.scale/a.scale<1.08);
});
test('检修每 11 秒完整播放，窗外航行可重叠，车与机械臂错峰',()=>{
 for(let t=0;t<6.3;t+=.01){const f=dockFrame(t,'return');assert.equal(f.armTime,null);assert.equal(f.crew,0);}
 for(const visit of ['first','return']){
  let overlaps=0;
  for(let t=0;t<180;t+=.037){
   const f=dockFrame(t,visit);
   const age=t-workStart(visit);
   assert.equal(f.armTime!==null,age>=0&&age%PERIOD<3.45);
   if(f.armTime!==null){assert.equal(f.cart,null);if(f.transit)overlaps++;}
  }
  assert.ok(overlaps>0);
  const start=cartStart(visit);
  assert.equal(dockFrame(start+1.5,visit).cart,.5);
  assert.equal(dockFrame(start+3,visit).cart,null);
  assert.equal(dockFrame(workStart(visit)+PERIOD+2.45,visit).joy,0);
 }
});
test('远景、反光与注视共享空间时钟，回访车辆首段先行',()=>{
 for(const visit of ['first','return'])for(let n=0;n<8;n++){
  const start=transitStart(visit)+n*TRANSIT_PERIOD,f=transitFrame(start+9,visit);
  assert.equal(f.transitLight,.22);assert.equal(f.skyLook,.32);
  assert.equal(transitFrame(start+20,visit).transit,null);
 }
});
test('窗外两颗原画行星向航向外侧移动，近景退出后新行星才经过中窗',()=>{
 const start=portPlanets(0),after=portPlanets(5);
 const delta=id=>Math.hypot(after[id].x-start[id].x,after[id].y-start[id].y)*320/941;
 assert.ok(delta('near')>=20&&delta('near')<=23);
 assert.ok(delta('far')>.6&&delta('far')<1);
 assert.ok(Math.abs(after.near.scale-1.17)<1e-6);
 const atMiddle=portPlanets(transitStart('first')+9).near;
 assert.ok(atMiddle.x-55*atMiddle.scale>941);
});
test('上方三处受光分别由灯芯、星点和车辆驱动',()=>{
 assert.ok(dockFrame(9.16,'first').stallLight>.7);
 assert.ok(dockFrame(13.43,'first').chartLightA>.99);
 assert.ok(dockFrame(14.16,'first').chartLightB>.99);
 assert.ok(dockFrame(.35+3*.165,'return').bridgeLight>.99);
 assert.equal(dockFrame(3.8,'return').bridgeLight,0);
});
test('天体、遮罩、伙伴切件和注视导出有当前资源哈希',async()=>{
 const root=new URL('../../assets/art/journal-source/home/handmade/working-dock/transit/',import.meta.url);
 const manifest=JSON.parse(await readFile(new URL('manifest.json',root)));
 for(const a of manifest.assets)assert.equal(createHash('sha256').update(await readFile(new URL(a.file,root))).digest('hex'),a.sha256,a.file);
 const rig=JSON.parse(await readFile(new URL('companions.json',root)));assert.ok(rig.animations['voyage-look'].bones['mint-gaze']);
});
test('首访每 22 秒、回访第 30.38 秒起每 44 秒完整演示装舱，减动态静止',()=>{
 for(const [visit,start,gap] of [['first',2.63,22],['return',30.38,44]]){
  assert.deepEqual(dockFrame(0,visit,true),dockFrame(999,visit,true));
  for(let t=0;t<start;t+=.1)assert.equal(dockFrame(t,visit).previewProgress,0);
  for(let cycle=0;cycle<7;cycle++){
   const at=age=>dockFrame(start+cycle*gap+age,visit);
   assert.ok(Math.abs(at(.39).previewProgress-.5)<1e-8);
   assert.equal(at(.82).previewProgress,1);
   assert.equal(at(1.81).previewProgress,1);
   assert.ok(at(1.86).miniLook>.9);
   assert.ok(at(2.28).hopHeight>25);
   assert.ok(at(2.83).hopHeight>13);
   assert.equal(at(3.16).previewProgress,0);
   for(let t=0;t<=3.12;t+=.05)assert.equal(at(t).cart,null);
  }
 }
});
test('入场签只回应第一次工作，后续车辆及装舱静默轮播',()=>{
 for(const [visit,peak] of [['first',.55+2.86+.12],['return',.35+2.15+.12]]){
  assert.ok(dockFrame(peak,visit).tagLift>0);
  for(let n=1;n<=4;n++){
   const f=dockFrame(peak+22*n,visit);
   assert.equal(f.tagLift,0);assert.equal(f.tagAngle,0);assert.equal(f.edge,null);
  }
 }
 assert.ok(cartStart('first')-(2.63+3.12)>=.99);
});
