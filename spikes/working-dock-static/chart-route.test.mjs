import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {buildChart} from './chart-build.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),clone=value=>JSON.parse(JSON.stringify(value));

test('J01 native route keeps reversible touch drafts, atomic completion and isolated replay',async()=>{
 const pack=await mkdtemp(path.join(tmpdir(),'dock-chart-test-'));
 try{
  await buildChart({root,pack,here});
  const require=createRequire(path.join(pack,'entry.js')),{createChartRoute}=require('./chart-route.js'),{validateChart}=require('./chart-save.js'),{getStarChartLevel}=require('./chart-levels.js');
  let saved={order:0,finished:[],draft:null},fail=false;
  const journey={get chart(){return clone(saved)},issue:'',nextOrder:()=>saved.order+1,saveChart(value){if(fail)throw Error('write blocked');validateChart(value);saved=clone(value);}};
  const ctx=new Proxy({measureText:t=>({width:t.length*6,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2})},{get:(o,k)=>k in o?o[k]:(()=>({addColorStop(){}})),set:(o,k,v)=>(o[k]=v,true)});
  const viewport={width:390,height:844,insetLeft:0,insetRight:0,insetBottom:0,offsetX:0,offsetY:0,scale:1,pixelRatio:1};
  const options={wx:{loadSubpackage:o=>o.success(),loadFont:()=> 'serif'},image:async()=>({width:941,height:1672})};
  async function route(){const r=createChartRoute(journey,options);await new Promise(resolve=>r.open(resolve));r.draw(ctx,viewport);r.action('chart-start-1');r.draw(ctx,viewport);return r;}
  function drag(r,id,targetId=id){
   r.draw(ctx,viewport);const s=r.snapshot(),piece=s.pieces.find(p=>p.id===id&&p.zone==='tray'),cell=s.grid.cells.find(p=>p.id===targetId);
   assert.ok(piece);
   const hostHit=s.controls.find(b=>piece.center.x>=b.x&&piece.center.x<=b.x+b.w&&piece.center.y>=b.y&&piece.center.y<=b.y+b.h);
   assert.equal(hostHit?.id,'chart-piece-'+id,'first host hit must reach the piece, not the encompassing tray');assert.equal(hostHit.dockDrag,true);
   assert.equal(r.down(piece.center),true);r.move({x:cell.px,y:cell.py});r.draw(ctx,viewport);
   assert.equal(r.snapshot().state.drag.id,id);assert.equal(r.snapshot().parts.dragTone,'neutral');
   r.up({x:cell.px,y:cell.py});r.draw(ctx,viewport);
  }
  const r=await route();assert.equal(r.snapshot().state.placed.length,3);assert.equal(saved.order,1);assert.throws(()=>getStarChartLevel('J04'));assert.deepEqual(Object.keys(require('./chart-data.js').puzzles),['J01']);assert.equal(getStarChartLevel('J01').globalNo,6,'shared canonical numbering remains unchanged');
  drag(r,'J01-r1c1','J01-r0c1');assert.equal(r.snapshot().state.placed.length,3,'wrong slot retains the real board');
  drag(r,'J01-r1c1');assert.equal(saved.draft.session.board.history.length,1);
  const partial=clone(saved),resumed=await route();assert.equal(resumed.snapshot().state.placed.length,4);
  resumed.action('chart-undo');resumed.draw(ctx,viewport);assert.equal(resumed.snapshot().state.placed.length,3);assert.equal(saved.draft.session.board.history.length,0);
  saved=partial;const q=await route();drag(q,'J01-r2c1');fail=true;drag(q,'J01-r0c1');
  assert.equal(q.snapshot().state.phase,'complete');assert.equal(q.settingsMenu(),null);assert.ok(!q.draw(ctx,viewport).some(b=>b.action==='menu'));assert.equal(q.snapshot().resultStatus,'failed');assert.deepEqual(saved.finished,[]);assert.equal(saved.draft.session.board.placed.length,5);
  fail=false;q.action('chart-retry');q.draw(ctx,viewport);assert.equal(q.snapshot().resultStatus,'confirmed');assert.deepEqual(saved.finished,['jigsaw:01']);assert.equal(saved.draft,null);assert.equal(q.snapshot().target,null);assert.equal(q.action('dock-home'),'home');
  const before=clone(saved),replay=await route();assert.equal(replay.snapshot().replay,true);
  for(const id of ['J01-r1c1','J01-r2c1','J01-r0c1'])drag(replay,id);
  assert.deepEqual(saved,before,'replays leave normal order and completion intact');
  const bad=clone(partial);bad.draft.session.board.history=[];assert.throws(()=>validateChart(bad),'reject a corrupt undo chain');
 }finally{await rm(pack,{recursive:true,force:true});}
});
