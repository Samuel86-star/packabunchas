import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createTrack,cartPose,project,activeProgress} from '../tools/working-dock-cart/rig.js';
const root=new URL('../../',import.meta.url),base=new URL('assets/art/journal-source/home/handmade/working-dock/cart/',root);
const config=JSON.parse(await readFile(new URL('source/model.json',base))),track=createTrack(config);
const angle=a=>Math.atan2(a[1],a[0]);
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test('车身与前后轮轴连续转向，车身方向由两轮轴连线决定',()=>{
  let previous=null,maxBogieDifference=0,first,last;
  for(let i=0;i<=1000;i++){
    const p=cartPose(track,config,i/1000),heading=angle(p.direction),back=p.axles[0],front=p.axles[1];
    assert.ok(Math.abs(diff(heading,Math.atan2(front.center[1]-back.center[1],front.center[0]-back.center[0])))<1e-10);
    const headings=[heading,...p.axles.map(a=>angle(a.tangent))];
    if(previous)headings.forEach((a,k)=>assert.ok(Math.abs(diff(a,previous[k]))<.025,'No yaw snapping'));
    maxBogieDifference=Math.max(maxBogieDifference,Math.abs(diff(headings[1],headings[2])));
    if(i===0)first=heading;if(i===1000)last=heading;previous=headings;
  }
  assert.ok(last-first>1.4,'Side and end views really change across the painted bend');
  assert.ok(maxBogieDifference>.07,'Front and rear bogies do not share a frozen direction');
});
test('四轮最低点落在两根轨道上，轮轴间距全程不被压缩',()=>{
  for(let i=0;i<=200;i++){
    const p=cartPose(track,config,i/200);
    assert.ok(Math.abs(p.axles[1].distance-p.axles[0].distance-config.body.axleSpacing*p.scale)<1e-8);
    for(const w of p.wheels){
      const rail=track.rail(p.axles[w.axle].distance,w.side);
      assert.ok(Math.hypot(w.contact[0]-rail[0],w.contact[1]-rail[1])<1e-8);
      assert.deepEqual(project([w.center[0],w.center[1],w.center[2]-w.radius],config),project([...w.contact,0],config));
      assert.ok(Math.abs(w.tangent[0]*w.normal[0]+w.tangent[1]*w.normal[1])<1e-8);
    }
  }
});
test('轮子按各自轨道的行程滚动，外轮比内轮转得多',()=>{
  assert.ok(track.railDistance(track.total,-1)-track.railDistance(track.total,1)>40);
  const a=cartPose(track,config,.25),b=cartPose(track,config,.75);
  for(let i=0;i<4;i++)assert.ok(b.wheels[i].roll<a.wheels[i].roll);
  assert.ok(Math.abs(b.wheels[0].roll-a.wheels[0].roll)>Math.abs(b.wheels[1].roll-a.wheels[1].roll));
});
test('循环空档不留小车，减少动态不依赖倒计时',()=>{
  assert.equal(activeProgress(0,config),null);assert.equal(activeProgress(4.1,config),null);
  assert.equal(activeProgress(.5,config),0);assert.ok(Math.abs(activeProgress(2.1,config)-.5)<1e-12);
  assert.equal(activeProgress(4.5,config),null);
});
test('材质、遮挡、原画及可编辑模型均可追溯',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.json',base)));
  for(const [where,records]of [[root,manifest.sources],[base,manifest.assets]])for(const record of records){const bytes=await readFile(new URL(record.file,where));assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,record.file);}
});
