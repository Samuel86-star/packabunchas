import test from 'node:test';
import assert from 'node:assert/strict';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {soundEvents} from '../tools/working-dock-hero/audio.js';
import {dockFrame,assemblyTime,entryRect,dockLayout,IDLE_START,PERIOD} from '../tools/working-dock-hero/motion.js';

test('回访过站及落签后保留安静识别窗口，左侧6.3秒才启动',()=>{
  for(let t=0;t<6.3;t+=.01){const f=dockFrame(t,'return');for(const k of ['crew','peach','gaze','wave','joy','workLight'])assert.equal(f[k],0,k);assert.equal(f.armTime,null);}
  assert.equal(dockFrame(6.3,'return').armTime,.37);
  assert.ok(dockFrame(1.5,'return').cart!==null);
  assert.equal(dockFrame(2.76,'return').cart,null);
  assert.ok(Math.abs(dockFrame(2.25,'return').tagAngle)>.01);
});
test('时间重映射单调且保留已验收接触区间，不改变装配路径',()=>{
  assert.equal(assemblyTime(1.5),1.07);assert.equal(assemblyTime(2.05),1.53);
  let last=0;for(let t=0;t<3.45;t+=.001){const now=assemblyTime(t);assert.ok(now>=last-1e-12);last=now;}
  assert.equal(assemblyTime(-.1),null);assert.equal(assemblyTime(3.45),null);
});
test('装配与过站错峰，伙伴先看工具再回应，工作灯只随装配亮起',()=>{
  assert.equal(dockFrame(.7,'first').gaze,0);assert.ok(dockFrame(1.2,'first').gaze>.8);
  assert.ok(dockFrame(2.2,'first').workLight>.6);assert.ok(dockFrame(3,'first').wave>.5);
  for(const visit of ['first','return'])for(let t=0;t<400;t+=.013){const f=dockFrame(t,visit);assert.ok(f.armTime===null||f.cart===null);if(f.armTime===null)assert.equal(f.workLight,0);}
});
test('连续驻留重复工作，不在周期边界跳回初始入场',()=>{
  for(let n=0;n<40;n++){
    const t=IDLE_START+n*PERIOD;
    assert.ok(dockFrame(t+1,'return').cart!==null);assert.ok(dockFrame(t+9,'return').armTime!==null);
    assert.ok(dockFrame(t+14.2,'return').exchange>.9);assert.equal(dockFrame(t+17.9,'return').armTime,null);
  }
});
test('减动态全场稳定并保留首访回访焦点及固定触区',()=>{
  for(const visit of ['first','return'])assert.deepEqual(dockFrame(0,visit,true),dockFrame(90,visit,true));
  for(const w of [320,390,430]){
    const l=dockLayout(w,w===320?568:w===390?844:932),r=entryRect('convoy',true,l);
    assert.ok(r.w>=44&&r.h>=44);assert.ok(r.y+r.h>=l.top+1478*l.scale-1e-8);assert.ok(r.x+r.w<w);
  }
});
test('首访预演顺着伙伴到空槽的箭头运动，回访保持静态预演',()=>{
  assert.equal(dockFrame(2.5,'first').previewProgress,0);
  assert.ok(dockFrame(3,'first').previewProgress>.1);assert.equal(dockFrame(3.5,'first').previewProgress,1);
  assert.ok(Math.abs(dockFrame(3.6,'first').tagAngle)>.01);
  for(let t=0;t<100;t++)assert.equal(dockFrame(t,'return').previewProgress,0);
});
test('声音按实际事件触发，暂停恢复不补播，回访早段没有检修声',()=>{
  const early=soundEvents(-.01,6,'return');assert.ok(early.some(e=>e.id==='rail'));assert.ok(!early.some(e=>e.id==='servo'));
  const entire=soundEvents(0,50,'first'),parts=[...soundEvents(0,2,'first'),...soundEvents(2,12,'first'),...soundEvents(12,50,'first')];
  assert.deepEqual(entire,parts);assert.deepEqual(soundEvents(2,2,'first'),[]);
});
test('新切件可溯源，Spine 起止均有表情与手部，运行库原样本地分发',async()=>{
  const base=new URL('../../assets/art/journal-source/home/handmade/working-dock/hero/',import.meta.url);
  const manifest=JSON.parse(await readFile(new URL('manifest.json',base)));
  for(const a of manifest.assets)assert.equal(createHash('sha256').update(await readFile(new URL(a.file,base))).digest('hex'),a.sha256,a.file);
  const rig=JSON.parse(await readFile(new URL('companions.json',base)));
  assert.equal(rig.bones.find(b=>b.name==='mint-hand').rotation,-105);
  assert.ok(rig.animations['work-response'].slots['mint-happy']);
  const vendor=new URL('../tools/working-dock-hero/vendor/',import.meta.url);
  assert.match(await readFile(new URL('LICENSE',vendor),'utf8'),/Esoteric Software LLC/);
  const display=fontCodepoints(await readFile(new URL('../life/dock-display.ttf',base)));
  for(const char of '续玩第 2 关推荐')assert.ok(display.has(char.codePointAt(0)),char);
  assert.equal(createHash('sha256').update(await readFile(new URL('spine-canvas.mjs',vendor))).digest('hex'),'c568cfe6818d61bdea3ec3db4331465591fc949f5df56cf65882670068c4b7dc');
});
