import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {getBridgeLevel} from '../../demo/phase-one/bridge-levels.js';
const require=createRequire(import.meta.url);
const {render}=require('./presentation.js');
const {createSessionStore}=require('./session.js');

function context(){
 const calls=[];
 const c=new Proxy({calls,measureText(value){return {width:String(value).length*8,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};}}, {get(target,key){if(key in target)return target[key];if(key==='canvas')return {};return (...args)=>{calls.push([key,...args]);};},set(target,key,value){target[key]=value;return true;}});
 return c;
}
function memory(){const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};}
function fixture(id='bridge:04'){
 const game=createBridge(getBridgeLevel(id)),store=createSessionStore({game,storage:memory(),key:'test',hintKey:'hint',completionKey:'done'});
 return {game,store,ui:{panel:null,guidePage:0,cut:0,view:0,pressed:null,drag:null,candidate:null,bounce:null}};
}
function draw(f,width=320,height=568,safeBottom=34){const c=context(),frame={width,height,safeBottom,capsuleCenter:width===320?32:42,capsuleLeft:width===320?240:310,pixelRatio:1};const out=render(c,frame,f.game,f.store.snapshot(),f.ui,new Map());return {c,out};}
function apply(store,actions){for(const action of actions)store.dispatch(action);}

test('B04 opening paints every approved structural component from dynamic data',()=>{
 const f=fixture(),{c,out}=draw(f);
 for(const id of ['back','menu','observe','layer-down','layer-up','undo','hint','trial','piece-A','piece-B','piece-C'])assert.ok(out.hits.some(hit=>hit.id===id),id);
 assert.ok(out.parts.sky&&out.parts.emblem&&out.parts.targetDivider&&out.parts.workbenchRims>=2);assert.equal(out.parts.toolBase,true);assert.equal(out.parts.trayDoubleBorder,true);assert.equal(out.parts.workbenchSidewall,true);assert.equal(out.parts.toolFontSize,14);
 assert.ok(out.parts.upperRoute&&out.parts.lowerRoute&&out.parts.stitches);assert.equal(out.parts.trayRivets.length,2);
 assert.deepEqual(out.parts.pieceLabels.sort(),['A','B','C']);assert.equal(out.parts.receipt,false);
 assert.ok(c.calls.some(call=>call[0]==='fillText'&&call[1]==='0 / 3'));
 assert.ok(out.hits.find(hit=>hit.id==='undo').disabled);assert.equal(out.textIssues.length,0);
});

test('B04 invalid ghost marks real A conflicts; legal preview and ready states stay distinct',()=>{
 const f=fixture();apply(f.store,[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}]);
 f.ui.candidate=f.store.candidate('B',{x:0,y:1,z:0});let {out}=draw(f);
 assert.equal(out.parts.conflictCells.length,3);assert.ok(out.parts.conflictCells.every(cell=>cell.id==='A'));
 assert.ok(out.parts.feedback.includes('与 A 重叠'));assert.equal(out.parts.ready,false);
 apply(f.store,[{type:'place',id:'A',x:1,y:0,z:0}]);f.ui.candidate=f.store.candidate('B',{x:0,y:1,z:0});({out}=draw(f));
 assert.equal(out.parts.conflictCells.length,0);assert.ok(out.parts.feedback.includes('可放置'));
 apply(f.store,[{type:'place',id:'B',x:0,y:1,z:0}]);f.ui.candidate=null;({out}=draw(f));
 assert.equal(out.parts.ready,true);assert.ok(out.parts.feedback.includes('点击试跑'));assert.equal(out.parts.receipt,false);assert.equal(out.parts.trayPlateCopy,'待装构件 · 0件');assert.equal(out.parts.trayEmptyCopy,'构件已全部上台');
});

test('390 feedback preserves the approved second helper lines',()=>{
 const f=fixture();let {out}=draw(f,390,844,0);assert.ok(out.parts.feedback.includes('双指翻转'));
 apply(f.store,[{type:'place',id:'A',x:1,y:0,z:0},{type:'place',id:'C',x:0,y:0,z:0},{type:'place',id:'B',x:0,y:1,z:0}]);({out}=draw(f,390,844,0));
 assert.ok(out.parts.feedback.includes('试跑将分别检查两路和构件'));
});

test('lower observation uses shallow occupied cells and exposes the full hollow route',()=>{
 const f=fixture();apply(f.store,[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}]);f.ui.cut=2;
 const {out}=draw(f);assert.equal(out.parts.lowerSection,'flat');assert.equal(out.parts.upperRoute,false);assert.equal(out.hits.some(hit=>hit.id==='clear-selection'),false);
 assert.ok(out.surfaces.filter(face=>face.location==='world').every(face=>face.axis==='Z'&&face.cell[2]===-1));
});

test('trial failure and receipt use real three-part reports and a real exit action',()=>{
 const f=fixture();apply(f.store,[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0},{type:'trial'}]);
 let {out}=draw(f);assert.deepEqual(out.parts.report,[true,true,false]);assert.ok(out.parts.feedback.includes('构件未齐'));
 apply(f.store,[{type:'place',id:'A',x:1,y:0,z:0},{type:'place',id:'B',x:0,y:1,z:0},{type:'trial'}]);({out}=draw(f));
 assert.equal(out.parts.receipt,true);assert.deepEqual(out.parts.report,[true,true,true]);
 assert.ok(out.hits.some(hit=>hit.id==='exit'));assert.ok(!out.hits.some(hit=>hit.id==='trial'&&!hit.disabled));
});

test('B01 straighten, three hint levels and descriptive ghost do not mutate progress',()=>{
 const f=fixture('bridge:01');f.store.dispatch({type:'rotate',id:'B',axis:'X'});f.store.dispatch({type:'select',id:'B'});
 let {out}=draw(f);assert.ok(out.hits.some(hit=>hit.id==='straighten'));assert.equal(out.parts.straighten,true);
 f.store.dispatch({type:'straighten',id:'B'});f.store.dispatch({type:'hint'});({out}=draw(f));assert.ok(out.parts.hintCopy.includes('分别看上层桥头'));assert.ok(out.hits.some(hit=>hit.id==='hint-more'));
 f.store.hintMore();({out}=draw(f));assert.ok(out.parts.hintCopy.includes('上层要有实体连接'));
 f.store.hintMore();({out}=draw(f));assert.equal(out.parts.hintGhost.id,'B');assert.deepEqual(out.parts.hintGhost.pose,{x:2,y:1,z:0});
 assert.equal(f.store.snapshot().session.state.poses.B,undefined);assert.ok(out.hits.some(hit=>hit.id==='hint-close'));
});

test('B01 onboarding copy, blocked diagnosis and close action match the approved states',()=>{
 const f=fixture('bridge:01');let {out}=draw(f);assert.ok(out.hits.some(hit=>hit.id==='clear-teach'));
 f.ui.candidate=f.store.candidate('B',{x:2,y:1,z:0});({out}=draw(f));assert.ok(out.parts.feedback.includes('松手放下'));
 apply(f.store,[{type:'place',id:'B',x:1,y:0,z:0},{type:'trial'}]);f.ui.candidate=null;f.ui.cut=2;({out}=draw(f));
 assert.ok(out.parts.feedback.includes('下层入口被挡'));assert.ok(out.parts.feedback.includes('移回或撤销'));
});

test('conflict overlay stays above held art and 390 adds current orientation and layer detail',()=>{
 const f=fixture();apply(f.store,[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}]);f.ui.candidate=f.store.candidate('B',{x:0,y:1,z:0});f.ui.drag={id:'B',last:{x:150,y:370},start:{x:150,y:420},grab:[.5,.5,.5],z:0,pickup:{y:420,u:14}};
 let {out}=draw(f,390,844,0);assert.equal(out.parts.conflictOverlay,true);assert.ok(out.parts.feedback.includes('保持初始朝向 · 落层「下」'));assert.equal(out.parts.conflictCells.length,3);assert.ok(out.parts.candidateMarker.x>290&&out.parts.candidateMarker.y<380);
 for(const view of [0,90,180,270]){f.ui.view=view;({out}=draw(f,390,844,0));const marker=out.parts.candidateMarker,board=out.layout.board,bounds=out.parts.conflictBounds;assert.ok(marker.x-12>bounds.right,`marker is not right of conflict body at ${view}`);assert.ok(marker.x>=board.x+12&&marker.x<=board.x+board.w-12&&marker.y>=board.y+12&&marker.y<=board.y+board.h-12,`marker outside at ${view}`);}
 f.ui.view=0;({out}=draw(f));assert.ok(out.parts.candidateMarker.x>220&&out.parts.candidateMarker.y<240);
 apply(f.store,[{type:'place',id:'A',x:1,y:0,z:0}]);f.ui.candidate=f.store.candidate('B',{x:0,y:1,z:0});({out}=draw(f,390,844,0));assert.equal(out.parts.conflictCells.length,0);assert.equal(out.parts.conflictOverlay,true);assert.equal(out.parts.candidateStatus,'valid');
});

test('hollow route has three clear cell outlines and placement selection uses approved green',()=>{
 const f=fixture();apply(f.store,[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}]);f.ui.cut=2;let {out}=draw(f);
 assert.equal(out.parts.hollowRouteBorders.length,3);assert.equal(out.parts.hollowRouteInset,.1);assert.equal(out.parts.hollowRouteStroke,'#4c8594');assert.deepEqual(out.parts.layerFills,{selected:'#c7d0a8',unselected:'#f0dfad'});assert.equal(out.parts.layerTextureAlpha,.22);
 f.store.dispatch({type:'layer',value:1});({out}=draw(f));assert.equal(out.parts.selectedLayer,1);
});

test('B01 teaching markers and real blocked-cell cross use rule coordinates',()=>{
 const f=fixture('bridge:01');let {out}=draw(f);assert.deepEqual(out.parts.teachMarkers.map(marker=>marker.key).sort(),['lower','upper']);
 f.store.dispatch({type:'hint'});({out}=draw(f));assert.equal(out.parts.teachMarkers.length,2);
 apply(f.store,[{type:'hint-close'},{type:'place',id:'B',x:1,y:0,z:0},{type:'trial'}]);f.ui.cut=2;({out}=draw(f));assert.deepEqual(out.parts.blockedCells,[[1,0,0]]);assert.ok(out.parts.failureCrosses[0].y>230&&out.parts.failureCrosses[0].y<250);
});

test('menu secondary actions are paper and guide close has a framed hit face',()=>{
 const f=fixture();f.ui.panel='menu';let {out}=draw(f);assert.equal(out.parts.menuSecondary,'paper');f.ui.panel='guide';f.ui.guidePage=0;({out}=draw(f));assert.equal(out.parts.guideCloseFrame,true);
});

test('menu and guide replace hit sets, draw real toggles, page dots and selected size guide',()=>{
 const f=fixture();f.ui.panel='menu';let {out}=draw(f);
 for(const id of ['toggle-music','toggle-sound','toggle-motion','rules','reset','continue'])assert.ok(out.hits.some(hit=>hit.id===id),id);
 assert.ok(!out.hits.some(hit=>hit.id==='piece-A'));assert.equal(out.parts.switches.length,3);
 for(let page=0;page<3;page++){
  f.ui.panel='guide';f.ui.guidePage=page;({out}=draw(f));assert.equal(out.parts.guideImage,`guide-0${page+1}-320`);
  assert.equal(out.parts.guideDots.length,3);assert.equal(out.parts.guideDots.filter(dot=>dot.active).length,1);assert.equal(out.parts.pageLabel,`${page+1} / 3`);
  assert.ok(out.hits.some(hit=>hit.id==='guide-close'));assert.ok(out.hits.some(hit=>hit.id==='continue'));assert.ok(!out.hits.some(hit=>hit.id==='piece-A'));
 }
});
