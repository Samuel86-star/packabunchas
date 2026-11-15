import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['spikes/wechat-jigsaw/build.mjs'],{stdio:'pipe'});
const require=createRequire(import.meta.url),{createPreview}=require('./preview/runtime.js');
const {getStarChartLevel}=await import('../../demo/star-chart-puzzle/levels.js');
const {createStarChartSession}=await import('../../demo/star-chart-puzzle/session.js');
const {render}=await import('../../demo/star-chart-puzzle/presentation.js');
const {STAR_CHART_ART}=await import('../../demo/star-chart-puzzle/art.js');

function context(){const calls=[];return new Proxy({calls,measureText(value){const width=[...String(value)].length*8;return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};}},{get(target,key){if(key in target)return target[key];if(key==='canvas')return {};return ()=>{};},set(target,key,value){target[key]=value;return true;}});}
function makeHost(shared=new Map(),{writeMode='confirmed',manualCompletion=false}={}){
 const listeners={},fault={writeMode},wx={
  getWindowInfo:()=>({windowWidth:320,windowHeight:568,safeArea:{bottom:534},pixelRatio:1}),getMenuButtonBoundingClientRect:()=>({left:231,top:9,bottom:35}),
  getStorageSync:key=>shared.get(key)??'',setStorageSync:(key,value)=>shared.set(key,String(value)),createImage:()=>{const image={onload:null};Object.defineProperty(image,'src',{set(){queueMicrotask(()=>image.onload?.());}});return image;},loadFont:file=>file==='assets/storybook-display.ttf'?'jigsaw-count':'jigsaw-journal',
 };
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+name]=fn=>listeners[name]=fn,wx['off'+name]=()=>delete listeners[name];
 const canvas={width:0,height:0,getContext:()=>context()},host={manualCompletion,write(record){shared.set(record.key,record.value);return {status:fault.writeMode,attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};
 return {wx,canvas,listeners,shared,fault,host};
}
async function open(id='J04',options={}){const h=makeHost(new Map(),options),game=await createPreview(h.wx,h.canvas,{levelId:id,host:h.host});return {...h,game,state:()=>game.state()};}
async function openDefault(id='J04',options={}){const h=makeHost(new Map(),options);h.wx.createCanvas=()=>h.canvas;h.wx.getLaunchOptionsSync=()=>({query:id==='J04'?{}:{level:id}});h.wx.__jigsawHost=h.host;globalThis.wx=h.wx;delete require.cache[require.resolve('./preview/game.js')];require('./preview/game.js');for(let i=0;i<20&&!h.wx.__jigsawGame;i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(h.wx.__jigsawGame,'default game.js must expose the started preview for host verification');return {...h,game:h.wx.__jigsawGame,state:()=>h.wx.__jigsawGame.state()};}
const touch=(x,y,id=1)=>({identifier:id,clientX:x,clientY:y}),center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
function hit(h,id){const value=h.state().painted.hits.findLast(item=>item.id===id);assert.ok(value,`missing ${id}`);return value;}
function start(h,p){h.listeners.TouchStart({changedTouches:[touch(p.x,p.y)],touches:[touch(p.x,p.y)]});}function move(h,p){h.listeners.TouchMove({changedTouches:[touch(p.x,p.y)],touches:[touch(p.x,p.y)]});}function end(h,p){h.listeners.TouchEnd({changedTouches:[touch(p.x,p.y)],touches:[]});}
function tap(h,id){const p=center(hit(h,id));start(h,p);end(h,p);}
function pieceCenter(h,id){assert.ok(h.state().painted.drawnPieces.some(piece=>piece.id===id&&piece.zone==='tray'),`missing ${id}`);return center(hit(h,`piece-${id}`));}
function boardCenter(h,id){const piece=h.state().painted.layout.level.pieces.find(item=>item.id===id),b=h.state().painted.layout.board,u=h.state().painted.layout.cell;return {x:b.x+(piece.col+.5)*u,y:b.y+(piece.row+.5)*u};}
function drag(h,id){const from=pieceCenter(h,id),to=boardCenter(h,id);start(h,from);move(h,{x:from.x,y:from.y-12});move(h,to);const before=h.state();end(h,to);return before;}
function complete(h){for(const id of h.state().painted.layout.level.trayOrder)drag(h,id);}
function storage(){const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};}
function place(session,id){const level=session.level,piece=level.pieces.find(item=>item.id===id);session.dispatch({type:'lift',id});session.dropDrag({x:(piece.col+.5)*70,y:(piece.row+.5)*70},{x:0,y:0,width:level.cols*70,height:level.rows*70});}
function draw(session,width=320,height=568,ui={}){const assets=new Proxy(new Map([['fontFamily','jigsaw-journal'],['countFontFamily','jigsaw-count']]),{get(target,key){if(key==='get')return id=>target.get(id)??{id,width:id.startsWith('net-')?1086:256,height:id.startsWith('net-')?1448:256};return target[key];}}),frame={width,height,safeBottom:width===320?34:0,capsuleCenter:width===320?22:41,capsuleLeft:width===320?231:301,pixelRatio:1};return render(context(),frame,session.level,session.snapshot(),{pressed:null,drag:null,...ui},assets);}
function withClock(run){const original={setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout},tasks=new Map();let id=0;globalThis.setTimeout=(fn,ms)=>{const key=++id;tasks.set(key,{fn,ms});return key;};globalThis.clearTimeout=key=>tasks.delete(key);const fire=()=>{const pending=[...tasks.values()];tasks.clear();for(const task of pending)task.fn();};return Promise.resolve(run(tasks,fire)).finally(()=>{globalThis.setTimeout=original.setTimeout;globalThis.clearTimeout=original.clearTimeout;});}

test('default game.js back renders an operable route and re-enters J04',async()=>{
 const h=await openDefault();tap(h,'back');assert.equal(h.state().view,'route');assert.equal(h.state().painted.route,true);assert.ok(hit(h,'enter-J04'));tap(h,'enter-J04');assert.equal(h.state().view,'play');assert.equal(h.state().currentGame.id,'J04');assert.equal(h.state().session.view.count,6);
});

test('pending and confirmed completion exits render the same operable route',async()=>{
 for(const writeMode of ['pending','confirmed']){const h=await openDefault('J04',{writeMode});complete(h);h.game.advanceTime(1700);assert.equal(h.state().session.resultStatus,writeMode);tap(h,'leave');assert.equal(h.state().view,'route');assert.equal(h.state().painted.route,true);tap(h,'enter-J04');assert.equal(h.state().view,'play');}
});

test('deferred share success after Hide and Show persists the entitlement and counts once on re-request',async()=>{
 const h=await open('J01');let succeed;h.host.requestHintGate=()=>new Promise(resolve=>{succeed=()=>resolve(true);});tap(h,'teaching-skip');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');drag(h,'J01-r0c1');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');h.listeners.Hide();h.listeners.Show();succeed();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.state().session.hintLedger.pendingByTarget['J01-r1c1'].gate,'share');assert.equal(h.state().session.hintLedger.revealedKeys.length,1);tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');assert.equal(h.state().session.view.answerVisible,true);assert.equal(h.state().session.hintLedger.revealedKeys.length,2);
});

test('deferred J01 reward is delivered to its originating session while J04 stays unchanged',async()=>{
 const h=await open('J01');let succeed;h.host.requestHintGate=()=>new Promise(resolve=>{succeed=()=>resolve(true);});tap(h,'teaching-skip');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');drag(h,'J01-r0c1');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');h.listeners.Hide();h.listeners.Show();tap(h,'back');tap(h,'enter-J04');const before=h.state().session;succeed();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.state().currentGame.id,'J04');assert.equal(h.state().session.hintLedger.revealedKeys.length,0);assert.equal(h.state().session.state.selected,before.state.selected);assert.equal(h.state().session.state.hint,before.state.hint);
 tap(h,'back');tap(h,'enter-J01');assert.equal(h.state().session.hintLedger.pendingByTarget['J01-r1c1'].gate,'share');assert.equal(h.state().session.hintLedger.revealedKeys.length,1);tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');assert.equal(h.state().session.view.answerVisible,true);assert.equal(h.state().session.hintLedger.revealedKeys.length,2);succeed();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.state().session.hintLedger.revealedKeys.length,2,'duplicate success must not count again');
 const coldHost=makeHost(h.shared),coldGame=await createPreview(coldHost.wx,coldHost.canvas,{levelId:'J01',host:coldHost.host}),cold={...coldHost,game:coldGame,state:()=>coldGame.state()};assert.equal(cold.state().session.hintLedger.revealedKeys.length,2);tap(cold,'hint');tap(cold,'hint-next');tap(cold,'hint-next');tap(cold,'hint-reveal');assert.equal(cold.state().session.hintLedger.revealedKeys.length,2);assert.equal(cold.state().session.view.answerVisible,true);
});

test('ordinary save failure hides restore-old while restart failure preserves it',()=>{
 const session=createStarChartSession({level:getStarChartLevel('J04'),storage:storage(),key:'restore-old'});place(session,'J04-r2c1');session.dispatch({type:'save-failed'});let out=draw(session);assert.ok(out.hits.some(hit=>hit.id==='retry'));assert.equal(out.hits.some(hit=>hit.id==='restore-old'),false);
 session.dispatch({type:'restart'});session.dispatch({type:'save-failed'});out=draw(session);assert.ok(out.hits.some(hit=>hit.id==='restore-old'));assert.ok(out.hits.some(hit=>hit.id==='retry'));
});

test('completion finishes normally, resumes after Hide and supports skip and reduced motion',async()=>{
 await withClock(async(tasks,fire)=>{const h=await open();complete(h);assert.equal([...tasks.values()].filter(task=>task.ms>16).length,1);fire();assert.equal(h.state().session.state.phase,'complete');});
 await withClock(async(tasks,fire)=>{const h=await open();complete(h);assert.equal(h.state().session.state.phase,'completing');h.listeners.Hide();assert.equal([...tasks.values()].filter(task=>task.ms>16).length,0);h.listeners.Show();assert.equal([...tasks.values()].filter(task=>task.ms>16).length,1);fire();assert.equal(h.state().session.state.phase,'complete');});
 await withClock(async()=>{const h=await open();complete(h);tap(h,'skip-animation');assert.equal(h.state().session.state.phase,'complete');});
 await withClock(async()=>{const h=await open();tap(h,'menu');tap(h,'preference-reducedMotion');tap(h,'continue');complete(h);assert.equal(h.state().session.state.phase,'complete');});
});

test('completion receipt softens its own leather and paper while calibrating bundled-font metrics at both sizes',()=>{
 for(const [width,height]of [[320,568],[390,844]]){
  const compact=width===320,session=createStarChartSession({level:getStarChartLevel('J04'),storage:storage(),key:`completion-button-${width}`});for(const id of session.level.trayOrder)place(session,id);session.dispatch({type:'skip-animation'});const out=draw(session,width,height),pressed=draw(session,width,height,{pressed:'leave'}),opening=draw(createStarChartSession({level:getStarChartLevel('J04'),storage:storage(),key:`opening-count-${width}`}),width,height);
  assert.equal(out.parts.completionButtonSliceScale,.34);assert.equal(out.parts.completionButtonSoftEdge,true);assert.deepEqual(out.parts.completionPrimaryEdge,{outer:.45,inner:.25});assert.deepEqual(out.parts.completionPrimaryEdgeColors,{outer:'#5b372266',inner:'#a8794930'});assert.equal(out.parts.completionPanelSliceScale,.36);
  assert.equal(out.parts.completionButtonAsset,'leather-receipt');assert.equal(pressed.parts.completionButtonAsset,'leather-receipt-pressed');assert.notEqual(pressed.parts.completionButtonAsset,out.parts.completionButtonAsset);assert.ok(STAR_CHART_ART['leather-receipt']);assert.ok(STAR_CHART_ART['leather-receipt-pressed']);
  for(const metric of out.textMetrics){assert.equal(metric.family,['count','count-label'].includes(metric.kind)?'jigsaw-count':'jigsaw-journal');assert.equal(metric.weight,400);}assert.deepEqual(out.textIssues,[]);
  const sizes=compact?{'第23关 · 第一张航图':14,'拼合星图 · 拼完这幅航图':9.5,'12/12':20,'成果已确认':16,'第一张航图 · 已拼合 12/12':12,'返回航线':13}:{'第23关 · 第一张航图':17,'拼合星图 · 拼完这幅航图':11.5,'12/12':24,'成果已确认':21,'第一张航图 · 已拼合 12/12':14,'返回航线':13};
  for(const [text,size]of Object.entries(sizes)){const metric=out.textMetrics.find(item=>item.text===text);assert.ok(metric,`${width}: missing ${text}`);assert.equal(metric.size,size,`${width}: ${text}`);assert.ok(metric.bounds.top>=metric.rect.y-1&&metric.bounds.bottom<=metric.rect.y+metric.rect.h+1,`${width}: ${text} baseline`);}
  const count=out.textMetrics.find(item=>item.text==='12/12'),initial=opening.textMetrics.find(item=>item.text==='6/12'),countLabel=out.textMetrics.find(item=>item.text==='已拼合'),title=out.textMetrics.find(item=>item.text==='成果已确认'),copy=out.textMetrics.find(item=>item.text==='第一张航图 · 已拼合 12/12');
  assert.equal(count.kind,'count');assert.equal(initial.kind,'count');assert.equal(initial.family,count.family);assert.equal(countLabel.family,count.family);assert.ok(Math.abs((count.bounds.left+count.bounds.right)/2-(initial.bounds.left+initial.bounds.right)/2)<.01,'6/12 and 12/12 must share the visible center axis');assert.ok(Math.abs((count.bounds.left+count.bounds.right)/2-(countLabel.bounds.left+countLabel.bounds.right)/2)<.01,'count label and value must share the visible center axis');assert.ok(countLabel.bounds.bottom<count.bounds.top,'count label must not overlap its value');assert.equal(count.color,'#543821');assert.equal(title.color,'#4b301d');assert.ok(title.bounds.bottom<copy.bounds.top,'receipt title and copy must not overlap');
  assert.equal(out.parts.primaryButtonSliceScale,.28);assert.deepEqual(out.parts.toolVisualPadding,{x:1,y:2});const leave=out.hits.find(hit=>hit.id==='leave');assert.deepEqual({x:leave.x,y:leave.y,w:leave.w,h:leave.h},out.layout.completion.primary);assert.ok(leave.y+leave.h<=(compact?534:844));
 }
});

test('button faces have visual padding and continuous pressed edges without shrinking touch targets',()=>{
 const session=createStarChartSession({level:getStarChartLevel('J04'),storage:storage(),key:'button-padding'}),out=draw(session);assert.equal(out.parts.toolbarBaseSliceScale,.23);assert.deepEqual(out.parts.toolVisualPadding,{x:1,y:2});assert.equal(out.parts.primaryButtonSliceScale,.28);assert.equal(out.parts.primaryEdgeSoftness,true);assert.equal(out.parts.paperButtonSliceScale,.23);assert.equal(out.parts.leatherEdgeContinuous,true);
 for(const tool of out.parts.tools){assert.deepEqual(tool.visualPadding,{x:1,y:2});assert.equal(tool.continuousEdge,true);}for(const button of out.layout.toolbar.buttons){assert.deepEqual(button.face,button.touch);assert.ok(button.touch.y+button.touch.h<=534);}
 for(const id of ['leather-tool','leather-tool-pressed','leather-tool-disabled'])assert.equal(STAR_CHART_ART[id].sliceScale,.23,id);for(const id of ['leather-primary','leather-primary-pressed','leather-primary-disabled'])assert.equal(STAR_CHART_ART[id].sliceScale,.28,id);
 const hintHit=out.hits.find(hit=>hit.id==='hint');assert.ok(hintHit);assert.ok(out.hits.every(hit=>hit.y+hit.h<=534));
});
