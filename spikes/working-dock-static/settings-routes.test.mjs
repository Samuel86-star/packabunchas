import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {buildBridge} from './bridge-build.mjs';
import {buildChart} from './chart-build.mjs';
import * as convoyModel from '../../demo/starport-convoy/model.js';
import {LEVELS} from '../../demo/starport-convoy/levels.js';
import {rounded} from '../../demo/packing-draw.js';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),clone=v=>JSON.parse(JSON.stringify(v));
const levels=LEVELS.slice(0,2).map(l=>({...l,key:'convoy:0'+l.id,version:'settings-test'}));
const ctx=new Proxy({measureText:t=>({width:t.length*6,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2})},{get:(o,k)=>k in o?o[k]:(()=>({addColorStop(){}})),set:(o,k,v)=>(o[k]=v,true)});
const view=(width=320)=>({width,height:width===320?568:844,insetTop:68,insetBottom:20,insetLeft:0,insetRight:0,navigation:{top:24,center:46,right:width-96},offsetX:0,offsetY:0,scale:1,pixelRatio:1});
const options={wx:{loadSubpackage:o=>o.success(),loadFont:()=> 'serif'},image:async()=>({width:941,height:1672})};
function journal(name){let saved={order:0,finished:[],draft:null},fail=false,writes=0;return {get [name](){return clone(saved)},issue:'',nextOrder:()=>saved.order+1,[`save${name[0].toUpperCase()+name.slice(1)}`](v){if(fail)throw Error('quota');saved=clone(v);writes++;},get writes(){return writes},fail(v){fail=v},record(){return clone(saved)}};}
async function opened(route){await new Promise(resolve=>route.open(resolve));return route;}
function nav(route,prefix,back){for(const width of [320,390]){const buttons=route.draw(ctx,view(width)),menu=buttons.find(b=>b.id===prefix+'-menu'),exit=buttons.find(b=>b.id===back);assert.equal(menu?.action,'menu');assert.equal(buttons.filter(b=>b.action==='menu').length,1);assert.ok(menu.w>=44-1e-6&&menu.h>=44-1e-6);assert.ok(menu.x-exit.x-exit.w>=8-1e-6);assert.ok(menu.y>=24&&menu.y+menu.h<=68+1e-6);assert.ok(menu.x+menu.w<=width-96);}}
async function loadConvoy(){const dependencies={'./convoy-levels.js':{levels},'./convoy-model.js':convoyModel,'./dist/packing-draw.js':{rounded}};for(const name of ['convoy-view','convoy-route']){const module={exports:{}};vm.runInNewContext(await readFile(path.join(here,name+'.js'),'utf8'),{module,require:id=>dependencies[id],console},{filename:name+'.js'});dependencies['./'+name+'.js']=module.exports;}return dependencies['./convoy-route.js'];}
const art=new Proxy({},{get:()=>({width:100,height:100})});

test('formal route settings preserve committed sessions, expose real help and reversible restarts',async t=>{
 const pack=await mkdtemp(path.join(tmpdir(),'dock-settings-routes-'));
 try{
  await buildBridge({root,pack,here});await buildChart({root,pack,here});
  const require=createRequire(path.join(pack,'entry.js'));
  await t.test('bridge keeps selection, cancels only pending placement, and restarts through history',async()=>{
   const {createBridgeRoute}=require('./bridge-route.js'),j=journal('bridge'),r=await opened(createBridgeRoute(j,options));
   nav(r,'bridge','dock-home');assert.deepEqual(r.settingsMenu(),{mode:'browse'});assert.equal(j.writes,0);
   r.action('bridge-start-1');nav(r,'bridge','bridge-map');assert.equal(r.settingsMenu().mode,'play');
   r.action('bridge-piece-A');r.draw(ctx,view());const before=clone(r.snapshot().session),selected=r.snapshot().selected;
   const p=r.snapshot().grid.cells.find(c=>c.x===0&&c.y===0&&c.z===0),point={x:p.px,y:p.py};
   assert.equal(r.down(point),true);r.cancel();r.up(point);assert.deepEqual(r.snapshot().session,before);assert.equal(r.snapshot().selected,selected);
   r.action('settings-rules');assert.equal(r.settingsMenu(),null);r.draw(ctx,view());assert.match(r.snapshot().parts.guideImage,/guide-01/);assert.equal(r.closeOverlay(),true);assert.equal(r.closeOverlay(),false);assert.equal(r.snapshot().selected,selected);
   r.action('bridge-rotate-Z');const edited=clone(r.snapshot().session);assert.notDeepEqual(edited,before);
   r.action('settings-restart');assert.equal(r.snapshot().session.history.length,edited.history.length+1);r.action('bridge-undo');assert.deepEqual(r.snapshot().session.state,edited.state);
   const stored=j.record(),stable=clone(r.snapshot().session);j.fail(true);r.action('settings-restart');assert.deepEqual(j.record(),stored);assert.deepEqual(r.snapshot().session,stable);assert.match(r.snapshot().status,/保存未确认/);
   j.fail(false);j.issue='受保护';r.action('bridge-map');nav(r,'bridge','dock-home');r.action('bridge-start-1');assert.equal(r.snapshot().page,'map');assert.deepEqual(j.record(),stored);
  });
  await t.test('chart uses the host guide/reference and undoable restart without preference copies',async()=>{
   const {createChartRoute}=require('./chart-route.js'),j=journal('chart'),r=await opened(createChartRoute(j,options));
   nav(r,'chart','dock-home');assert.equal(j.writes,0);r.action('chart-start-1');nav(r,'chart','chart-map');
   r.action('chart-piece-J01-r1c1');r.action('chart-rotate');const before=clone(r.snapshot().state),stored=j.record();
   r.cancel();r.action('settings-rules');assert.equal(r.settingsMenu(),null);r.draw(ctx,view());assert.match(r.snapshot().parts.guideImage,/guide-01/);r.closeOverlay();assert.deepEqual(r.snapshot().state.turns,before.turns);assert.equal(r.snapshot().state.selected,before.selected);assert.deepEqual(j.record(),stored);
   r.action('chart-reference');assert.equal(r.settingsMenu(),null);r.closeOverlay();assert.equal(r.settingsMenu().mode,'play');
   r.action('settings-restart');assert.equal(r.snapshot().session.restartAvailable,true);r.action('chart-undo');assert.deepEqual(r.snapshot().state.turns,before.turns);assert.deepEqual(r.snapshot().state.history,before.history);
   const stable=j.record();j.fail(true);r.action('settings-restart');assert.equal(r.snapshot().saveStatus,'failed');assert.deepEqual(j.record(),stable);r.action('chart-restore-old');assert.deepEqual(j.record(),stable);assert.deepEqual(r.snapshot().state.turns,before.turns);
   j.fail(false);j.issue='受保护';r.action('chart-map');nav(r,'chart','dock-home');r.action('chart-start-1');assert.equal(r.snapshot().page,'map');assert.deepEqual(j.record(),stable);
  });
  await t.test('convoy cancels an uncommitted stroke and restores a reset with undo',async()=>{
   const {createConvoyRoute}=await loadConvoy(),j=journal('convoy'),r=await opened(createConvoyRoute(j,async()=>art));
   nav(r,'convoy','dock-home');assert.equal(j.writes,0);r.action('convoy-start-1');nav(r,'convoy','convoy-map');r.draw(ctx,view());
   const cell=(x,y)=>{const g=r.snapshot().grid;return {x:g.x+(x+.5)*g.cell,y:g.y+(y+.5)*g.cell}};
   const initial=clone(r.snapshot().tracks);r.down(cell(1,2));r.move(cell(1,3));r.cancel();r.up(cell(1,3));assert.deepEqual(clone(r.snapshot().tracks),initial);
   r.down(cell(1,2));r.move(cell(1,3));r.up(cell(1,3));const edited=clone(r.snapshot().tracks),history=clone(r.snapshot().history);assert.notDeepEqual(edited,initial);
   r.action('convoy-erase');r.action('settings-rules');assert.equal(r.settingsMenu(),null);assert.equal(r.snapshot().guidePage,0);const controls=r.draw(ctx,view());assert.deepEqual(clone(controls.map(b=>b.id)),['convoy-guide-close','convoy-guide-continue']);assert.equal(r.closeOverlay(),true);assert.equal(r.snapshot().tool,'erase');assert.deepEqual(clone(r.snapshot().tracks),edited);assert.deepEqual(clone(r.snapshot().history),history);
   r.action('settings-restart');assert.deepEqual(clone(r.snapshot().tracks),initial);assert.equal(r.snapshot().history.length,history.length+1);r.action('convoy-undo');assert.deepEqual(clone(r.snapshot().tracks),edited);assert.deepEqual(clone(r.snapshot().history),history);
   const stored=j.record();j.fail(true);r.action('settings-restart');assert.deepEqual(j.record(),stored);assert.deepEqual(clone(r.snapshot().tracks),edited);assert.match(r.snapshot().status,/保存未确认/);
   j.fail(false);j.issue='受保护';r.action('convoy-map');nav(r,'convoy','dock-home');r.action('convoy-start-1');assert.equal(r.snapshot().page,'map');assert.deepEqual(j.record(),stored);
  });
  await t.test('bridge and convoy results have no settings entry and preserve completion on replay reset',async()=>{
   const {createBridgeRoute}=require('./bridge-route.js'),j=journal('bridge'),b=await opened(createBridgeRoute(j,options));b.action('bridge-start-1');b.draw(ctx,view());b.action('bridge-piece-B');
   const p=b.snapshot().grid.cells.find(c=>c.x===2&&c.y===1&&c.z===0),point={x:p.px,y:p.py};b.down(point);b.up(point);b.action('bridge-run');assert.equal(b.snapshot().page,'result');assert.equal(b.settingsMenu(),null);assert.ok(!b.draw(ctx,view()).some(c=>c.action==='menu'));
   const finished=j.record();b.action('bridge-map');b.action('bridge-start-1');b.action('settings-restart');assert.deepEqual(j.record(),finished);
   const {createConvoyRoute}=await loadConvoy(),cj=journal('convoy'),c=await opened(createConvoyRoute(cj,async()=>art));c.action('convoy-start-1');c.draw(ctx,view());const g=c.snapshot().grid;
   const route=LEVELS[0].solution[0].map(([x,y])=>({x:g.x+(x+.5)*g.cell,y:g.y+(y+.5)*g.cell}));c.down(route[0]);for(const point of route.slice(1))c.move(point);c.up(route.at(-1));c.action('convoy-run');assert.equal(c.snapshot().page,'result');assert.equal(c.settingsMenu(),null);assert.ok(!c.draw(ctx,view()).some(b=>b.action==='menu'));
   const receipt=cj.record();c.action('convoy-map');c.action('convoy-start-1');c.action('settings-restart');assert.deepEqual(cj.record(),receipt);
  });
  await t.test('unloaded and failed routes expose retry rather than a settings panel',async()=>{
   const {createBridgeRoute}=require('./bridge-route.js'),{createChartRoute}=require('./chart-route.js'),{createConvoyRoute}=await loadConvoy();
   for(const [name,create]of [['bridge',createBridgeRoute],['chart',createChartRoute],['convoy',createConvoyRoute]]){
    const r=create(journal(name),name==='convoy'?async()=>{throw Error('offline')}:{...options,image:async()=>{throw Error('offline')}});
    const done=new Promise(resolve=>r.open(resolve));assert.equal(r.settingsMenu(),null);await done;assert.equal(r.settingsMenu(),null);assert.ok(r.draw(ctx,view()).some(b=>b.id.includes('retry')));
   }
  });
 }finally{await rm(pack,{recursive:true,force:true});}
});
