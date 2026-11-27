import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CART_BEAT, ENTRIES, VIEWPORTS, dockFrame, dockLayout, entryRect} from '../tools/working-dock-lobby/motion.js';

test('首访检修先于伙伴回应，开场动作结束后恢复静止', () => {
  assert.ok(dockFrame(.48,'first').arm > .5);
  assert.equal(dockFrame(.50,'first').crew,0);
  assert.ok(dockFrame(.68,'first').crew > .5);
  assert.equal(dockFrame(1.7,'first').arm,0);
  assert.equal(dockFrame(1.7,'first').crew,0);
});

test('回访先行车后检修，场景动效停用时仍可定位真实焦点', () => {
  for(let time=CART_BEAT.start;time<CART_BEAT.end;time+=.02) {
    const state=dockFrame(time,'return');
    assert.equal(state.focus,'convoy');
    assert.notEqual(state.cart,null);
    assert.equal(state.arm,0);
    assert.equal(state.crew,0);
  }
  assert.equal(dockFrame(2.01,'return').cart,null);
  assert.ok(dockFrame(2.01,'return').arm > .5);
  assert.deepEqual(dockFrame(2.01,'return',true),{
    focus:'convoy',arm:0,crew:0,cart:null,distantCart:null,blink:0,lightMotion:0,
  });
  assert.equal(dockFrame(.8,'first',true).focus,'packing');
});

test('回访对照只推迟检修和伙伴的开场动作', () => {
  for(let time=0;time<=5;time+=.025) {
    const {arm,crew,...other}=dockFrame(time,'return',false,true);
    const {arm:baselineArm,crew:baselineCrew,...baseline}=dockFrame(time,'return');
    assert.deepEqual(other,baseline);
    assert.deepEqual(dockFrame(time,'first',false,true),dockFrame(time,'first'));
    assert.deepEqual(dockFrame(time,'return',true,true),dockFrame(time,'return',true));
    if(time<3) assert.deepEqual([arm,crew],[0,0]);
    if(time>=3 && time<=4.22) {
      const delayed=dockFrame(time-1.15,'return');
      assert.ok(Math.abs(arm-delayed.arm)<1e-9 && Math.abs(crew-delayed.crew)<1e-9);
    }
  }
  assert.ok(dockFrame(2.02,'return').arm > .5);
  assert.ok(dockFrame(3.17,'return',false,true).arm > .5);
  assert.equal(dockFrame(3.17,'return',false,true).crew,0);
  assert.ok(dockFrame(3.41,'return',false,true).crew > .5);
});

test('常态动效把伙伴、检修和远轨小车错开，入口边光保持静态', () => {
  assert.ok(dockFrame(8.64,'return').crew > .6);
  assert.ok(dockFrame(24.27,'return').arm > .4);
  assert.ok(dockFrame(11.62,'return').distantCart > .3);
  assert.equal(dockFrame(11.62,'return',true).distantCart,null);
  for(let time=5;time<60;time+=.04){
    const frame=dockFrame(time,'return');
    assert.equal(frame.lightMotion,0);
    assert.equal(frame.cart,null);
    assert.ok(Number(!!frame.arm)+Number(!!frame.crew)+Number(frame.distantCart!==null)<=1);
    assert.deepEqual(dockFrame(time,'return',false,true),frame);
  }
});

test('三档视口下五个入口与设置触区都完整并相互独立', () => {
  for(const [w,h] of Object.entries(VIEWPORTS)) {
    const layout=dockLayout(Number(w),h);
    for(const returning of [false,true]) {
      const areas=Object.keys(ENTRIES).map(id=>entryRect(id,returning,layout));
      for(const [i,box] of areas.entries()) {
        assert.ok(box.w>=44&&box.h>=44);
        assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=layout.width&&box.y+box.h<=layout.height);
        for(const other of areas.slice(i+1)){
          assert.ok(box.x+box.w<=other.x||other.x+other.w<=box.x||box.y+box.h<=other.y||other.y+other.h<=box.y);
        }
      }
    }
  }
});

test('环形船坞预览素材可追溯至已认可原图', async () => {
  const repo=new URL('../../',import.meta.url);
  const assets=new URL('assets/art/journal-source/home/handmade/working-dock/',repo);
  const manifest=JSON.parse(await readFile(new URL('manifest.json',assets),'utf8'));
  for(const [base,records] of [[repo,manifest.sources],[assets,manifest.assets]]) {
    for(const record of records) {
      const bytes=await readFile(new URL(record.file,base));
      assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,record.file);
    }
  }
});
