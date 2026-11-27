import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dockFrame,makeTrack,IDLE_START,PERIOD} from '../tools/working-dock-motion/motion.js';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';

test('回访前三秒左侧待机，小车和续玩焦点保留',()=>{
  for(let t=0;t<3;t+=.025){const f=dockFrame(t,'return');assert.equal(f.armTime,null);assert.equal(f.crew,0);assert.equal(f.peach,0);assert.equal(f.focus,'convoy');}
  assert.notEqual(dockFrame(1.2,'return').cart,null);
  assert.notEqual(dockFrame(3.4,'return').armTime,null);
});
test('回访检修提前到3.2秒，常态进入12秒错峰循环',()=>{
  assert.equal(dockFrame(.399,'first').armTime,null);
  assert.ok(Math.abs(dockFrame(.4,'first').armTime)<1e-10);
  assert.ok(Math.abs(dockFrame(.58,'first').crew)<1e-10);
  assert.equal(dockFrame(.299,'return').cart,null);
  assert.ok(Math.abs(dockFrame(.3,'return').cart)<1e-10);
  assert.ok(Math.abs(dockFrame(1.4,'return').cart-.5)<1e-10);
  assert.equal(dockFrame(2.501,'return').cart,null);
  assert.ok(Math.abs(dockFrame(2.7,'return').edge)<1e-10);
  assert.equal(dockFrame(3.199,'return').armTime,null);
  assert.ok(Math.abs(dockFrame(3.2,'return').armTime)<1e-10);
  assert.equal(dockFrame(IDLE_START-.001,'first').cart,null);
  assert.ok(Math.abs(dockFrame(IDLE_START+1.1,'first').cart-.5)<1e-10);
  assert.equal(dockFrame(IDLE_START+2.201,'first').cart,null);
  assert.ok(Math.abs(dockFrame(IDLE_START+5.9,'first').armTime)<1e-10);
  assert.equal(PERIOD,12);
});
test('伙伴晚于机械臂0.18秒，装配和行车错开，常态可重复',()=>{
  assert.notEqual(dockFrame(.5,'first').armTime,null);assert.equal(dockFrame(.57,'first').crew,0);assert.ok(dockFrame(.8,'first').crew>.5);
  for(const visit of ['first','return'])for(let t=0;t<100;t+=.01){const f=dockFrame(t,visit);assert.ok(f.armTime===null||f.cart===null);}
  for(const local of [.4,3.2,6.3,10.4]){
    const a=dockFrame(IDLE_START+local,'return'),b=dockFrame(IDLE_START+PERIOD+local,'return');
    for(const key of Object.keys(a))if(typeof a[key]==='number')assert.ok(Math.abs(a[key]-b[key])<1e-10,key);else assert.equal(a[key],b[key],key);
  }
});
test('长时间驻留仍会重复装配和行车，循环边界恢复自然休息',()=>{
  for(const visit of ['first','return'])for(let cycle=0;cycle<100;cycle++){
    const start=IDLE_START+PERIOD*cycle;
    assert.notEqual(dockFrame(start+1,visit).cart,null);
    assert.notEqual(dockFrame(start+6.5,visit).armTime,null);
    const rest=dockFrame(start+11.8,visit);
    assert.equal(rest.armTime,null);assert.equal(rest.cart,null);assert.equal(rest.crew,0);
  }
});
test('减动态保留焦点，长时间驻留也不触发动作',()=>{
  for(const visit of ['first','return'])assert.deepEqual(dockFrame(1,visit,true),dockFrame(67,visit,true));
});
test('小车沿弧长前进，没有路径跳变或逆行',async()=>{
  const cuts=JSON.parse(await readFile(new URL('../../assets/art/journal-source/home/handmade/working-dock/life/source/cuts.json',import.meta.url)));
  const track=makeTrack(cuts.track),distances=[];let previous=track(0);
  for(let p=.005;p<=1;p+=.005){const point=track(p);distances.push(Math.hypot(point.x-previous.x,point.y-previous.y));assert.ok(Number.isFinite(point.angle));previous=point;}
  assert.ok(Math.max(...distances)<4);assert.ok(Math.min(...distances)>2);
  assert.equal(track(0).x,cuts.track[0][0]);assert.equal(track(1).y,cuts.track.at(-1)[1]);
});
test('每项分层素材哈希对应实际文件，保留补绘源和定位',async()=>{
  const base=new URL('../../assets/art/journal-source/home/handmade/working-dock/life/',import.meta.url);
  const manifest=JSON.parse(await readFile(new URL('manifest.json',base)));
  for(const record of manifest.assets){const b=await readFile(new URL(record.file,base));assert.equal(createHash('sha256').update(b).digest('hex'),record.sha256,record.file);}
  const placements=JSON.parse(await readFile(new URL('placements.json',base)));
  assert.ok(placements['mint.png'][2]<100);assert.ok(placements['plates/packing-frame.png'][2]<450);
});
test('实际分发的标题和续玩字体覆盖全部文案',async()=>{
  const root=new URL('../../',import.meta.url);
  const display=fontCodepoints(await readFile(new URL('assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf',root)));
  const copy=fontCodepoints(await readFile(new URL('assets/fonts/star-journal.ttf',root)));
  for(const c of '星讯编织拼合星图陨石立交船舱拼装星港编队推荐')assert.ok(display.has(c.codePointAt(0)),c);
  for(const c of '续玩第 2 关')assert.ok(copy.has(c.codePointAt(0)),c);
});
test('伙伴 Spine 独立导出保留脚底锚点和可替换眼睛',async()=>{
  const base=new URL('../../assets/art/journal-source/home/handmade/working-dock/life/',import.meta.url);
  const rig=JSON.parse(await readFile(new URL('companions.json',base)));
  const cuts=JSON.parse(await readFile(new URL('source/cuts.json',base)));
  for(const id of ['mint','peach']){
    const bone=rig.bones.find(b=>b.name===id);assert.deepEqual([bone.x,-bone.y],cuts.crew[id].pivot);
    assert.equal(rig.slots.find(s=>s.name===id+'-eyes').attachment,undefined);
    assert.ok(rig.animations.respond.bones[id]);assert.equal(rig.animations.blink.slots[id+'-eyes'].attachment.at(-1).name,null);
  }
});
