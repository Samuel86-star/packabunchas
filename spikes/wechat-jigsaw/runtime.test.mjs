import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['spikes/wechat-jigsaw/build.mjs'],{stdio:'pipe'});
const require=createRequire(import.meta.url);
const {createPreview}=require('./preview/runtime.js');

function context(){const calls=[];return new Proxy({calls,measureText(value){const width=[...String(value)].length*8;return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};}},{get(target,key){if(key in target)return target[key];if(key==='canvas')return {};return ()=>{};},set(target,key,value){target[key]=value;return true;}});}
function makeHost(shared=new Map(),{writeMode='confirmed',audio=null}={}){
 const listeners={},fault={writeMode},wx={
  getWindowInfo:()=>({windowWidth:320,windowHeight:568,safeArea:{bottom:534},pixelRatio:1}),getMenuButtonBoundingClientRect:()=>({left:231,top:9,bottom:35}),
  getStorageSync:key=>shared.get(key)??'',setStorageSync:(key,value)=>shared.set(key,String(value)),createImage:()=>{const image={onload:null};Object.defineProperty(image,'src',{set(){queueMicrotask(()=>image.onload?.());}});return image;},loadFont:()=> 'jigsaw-journal',
 };
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+name]=fn=>listeners[name]=fn,wx['off'+name]=()=>delete listeners[name];
 const canvas={width:0,height:0,getContext:()=>context()};
 const host={audio,write(record){shared.set(record.key,record.value);return {status:fault.writeMode,attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};
 return {wx,canvas,listeners,shared,fault,host};
}
async function open(id='J04',hostOptions={}){const h=makeHost(new Map(),hostOptions),game=await createPreview(h.wx,h.canvas,{levelId:id,host:h.host});return {...h,game,state:()=>game.state()};}
const touch=(x,y,id=1)=>({identifier:id,clientX:x,clientY:y});
function center(r){return {x:r.x+r.w/2,y:r.y+r.h/2};}
function hit(h,id){const value=h.state().painted.hits.findLast(item=>item.id===id);assert.ok(value,`missing ${id}`);return value;}
function start(h,p){h.listeners.TouchStart({changedTouches:[touch(p.x,p.y)],touches:[touch(p.x,p.y)]});}
function move(h,p){h.listeners.TouchMove({changedTouches:[touch(p.x,p.y)],touches:[touch(p.x,p.y)]});}
function end(h,p){h.listeners.TouchEnd({changedTouches:[touch(p.x,p.y)],touches:[]});}
function tap(h,id){const p=center(hit(h,id));start(h,p);end(h,p);}
function pieceCenter(h,id){const piece=h.state().painted.drawnPieces.findLast(item=>item.id===id&&(item.zone==='tray'||item.zone==='placeholder'));assert.ok(piece,`missing drawn ${id}`);return center(hit(h,`piece-${id}`));}
function boardCenter(h,id){const level=h.game.state().currentGame.id,piece=h.state().painted.layout.level.pieces.find(item=>item.id===id),b=h.state().painted.layout.board,u=h.state().painted.layout.cell;return {x:b.x+(piece.col+.5)*u,y:b.y+(piece.row+.5)*u};}
function drag(h,id,to=boardCenter(h,id),{cancel=false,diagonal=false}={}){const from=pieceCenter(h,id);start(h,from);const first=diagonal?{x:from.x+8,y:from.y-12}:{x:from.x,y:from.y-12};move(h,first);move(h,to);const before=h.state();if(cancel)h.listeners.TouchCancel({changedTouches:[touch(to.x,to.y)],touches:[]});else end(h,to);return before;}
function swipe(h,dx=-90,from=null){const p=from??{x:288,y:444};start(h,p);move(h,{x:p.x+dx,y:p.y});end(h,{x:p.x+dx,y:p.y});}

test('J04 real touch lift, neutral preview, placement and undo stay above safe line',async()=>{
 const h=await open();assert.equal(h.state().session.view.count,6);const before=drag(h,'J04-r2c1');assert.equal(before.session.view.count,6);assert.equal(before.session.view.dragPreview.tone,'neutral');assert.equal(h.state().session.view.count,7);tap(h,'undo');assert.equal(h.state().session.view.count,6);assert.equal(h.state().session.state.selected,'J04-r2c1');
 for(const tool of h.state().painted.layout.toolbar.buttons)assert.ok(tool.touch.y+tool.touch.h<=534);assert.deepEqual(h.state().painted.textIssues,[]);
});

test('horizontal, upward and diagonal starts lock one gesture without cross actions',async()=>{
 const h=await open('J21'),from=pieceCenter(h,'J21-r1c2');start(h,from);move(h,{x:from.x-80,y:from.y});assert.equal(h.state().session.state.drag,null);end(h,{x:from.x-80,y:from.y});assert.equal(h.state().session.state.page,2);assert.equal(h.state().session.state.selected,null);
 const second=pieceCenter(h,'J21-r0c3');start(h,second);move(h,{x:second.x+12,y:second.y-20});assert.equal(h.state().session.state.drag.id,'J21-r0c3');h.listeners.TouchCancel({changedTouches:[],touches:[]});assert.equal(h.state().session.state.drag,null);assert.equal(h.state().session.state.page,2);end(h,{x:999,y:999});assert.equal(h.state().session.state.drag,null);
 swipe(h,-90);assert.equal(h.state().session.state.page,3);swipe(h,90);assert.equal(h.state().session.state.page,2);
});

test('J21 reaches last page, reverse returns and page dots stay read-only',async()=>{
 const h=await open('J21');for(let i=1;i<7;i++)swipe(h,-90);assert.equal(h.state().session.state.page,7);assert.deepEqual(h.state().session.view.pageIds,['J21-r3c1','J21-r3c2']);swipe(h,-90);assert.equal(h.state().session.state.page,7);swipe(h,90);assert.equal(h.state().session.state.page,6);assert.equal(h.state().painted.hits.some(hit=>hit.id.startsWith('page-dot')),false);
});

test('J07 wrong direction rebounds and clockwise tool commits correct orientation',async()=>{
 const h=await open('J07');tap(h,'piece-J07-r1c2');const preview=drag(h,'J07-r1c2');assert.equal(preview.session.view.count,1);assert.equal(h.state().session.view.count,1);assert.equal(h.state().session.state.turns['J07-r1c2'],3);assert.equal(h.state().session.state.selected,'J07-r1c2');tap(h,'rotate');assert.equal(h.state().session.state.turns['J07-r1c2'],0);drag(h,'J07-r1c2');assert.equal(h.state().session.view.count,2);
});

test('J01 teaching and three hint layers require active readable reveal',async()=>{
 const h=await open('J01');assert.equal(h.state().session.state.teachingMode,'open');tap(h,'teaching-skip');tap(h,'hint');assert.equal(h.state().session.state.hint.layer,1);tap(h,'hint-next');tap(h,'hint-next');assert.equal(h.state().session.state.hint.layer,3);assert.equal(h.state().session.view.answerVisible,false);tap(h,'hint-reveal');assert.equal(h.state().session.view.answerVisible,true);assert.equal(h.state().session.state.selected,'J01-r0c1');assert.equal(h.state().session.hintLedger.revealedKeys.length,1);
});

test('reference close restores original page, selection and turn; guide inputs never pass through',async()=>{
 const h=await open();swipe(h,-90);tap(h,'piece-J04-r3c2');tap(h,'rotate');tap(h,'reference');assert.equal(h.state().session.state.overlay,'reference');assert.equal(hit(h,'close').w,44);tap(h,'close');assert.equal(h.state().session.state.page,2);assert.equal(h.state().session.state.selected,'J04-r3c2');assert.equal(h.state().session.state.turns['J04-r3c2'],1);
 tap(h,'menu');tap(h,'preference-reducedMotion');assert.equal(h.state().session.preferences.reducedMotion,true);tap(h,'guide');for(const page of [2,5,3])tap(h,`guide-page-${page}`);assert.equal(h.state().session.state.guidePage,3);const before=h.state().session.state;start(h,{x:130,y:300});move(h,{x:50,y:300});end(h,{x:50,y:300});assert.equal(h.state().session.state.guidePage,4);tap(h,'close');assert.equal(h.state().session.state.overlay,null);assert.equal(h.state().session.state.history.length,before.history.length);assert.equal(h.state().session.state.selected,before.selected);
});

test('menu restart is immediate and one undo restores the entire old attempt',async()=>{
 const h=await open();drag(h,'J04-r2c1');assert.equal(h.state().session.view.count,7);tap(h,'menu');tap(h,'restart');assert.equal(h.state().session.state.overlay,null);assert.equal(h.state().session.view.count,6);assert.equal(h.state().session.notice,'已重开');assert.equal(h.state().painted.hits.find(hit=>hit.id==='undo').disabled,false);tap(h,'undo');assert.equal(h.state().session.view.count,7);assert.equal(h.state().session.state.history.length,1);assert.equal(h.state().session.restartAvailable,false);
});

test('cold resume restores confirmed state and removes drag, feedback and overlays',async()=>{
 const shared=new Map(),firstHost=makeHost(shared),first=await createPreview(firstHost.wx,firstHost.canvas,{levelId:'J04',host:firstHost.host});let h={...firstHost,game:first,state:()=>first.state()};drag(h,'J04-r2c1');tap(h,'piece-J04-r3c1');const from=pieceCenter(h,'J04-r3c1');start(h,from);move(h,{x:from.x,y:from.y-20});assert.ok(first.state().ui.drag);first.destroy();assert.equal(first.state().ui.drag,null);
 const secondHost=makeHost(shared),second=await createPreview(secondHost.wx,secondHost.canvas,{levelId:'J04',host:secondHost.host});assert.equal(second.state().session.view.count,7);assert.equal(second.state().session.state.history.length,1);assert.equal(second.state().session.state.selected,'J04-r3c1');assert.equal(second.state().ui.drag,null);assert.equal(second.state().session.state.overlay,null);
});

test('injectable host share reward completes the second concrete reveal without stale-key rejection',async()=>{
 const h=await open('J01');h.host.requestHintGate=async()=>true;tap(h,'teaching-skip');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');assert.equal(h.state().session.hintLedger.revealedKeys.length,1);drag(h,'J01-r0c1');tap(h,'hint');tap(h,'hint-next');tap(h,'hint-next');tap(h,'hint-reveal');await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.state().session.view.answerVisible,true);assert.equal(h.state().session.hintLedger.revealedKeys.length,2);assert.equal(h.state().session.state.selected,'J01-r1c1');
});

test('menu preferences update the real audio boundary and successful drop plays feedback',async()=>{
 const calls=[],audio={activate(){calls.push(['activate']);},setScene(value){calls.push(['scene',value]);},setPreferences(value){calls.push(['preferences',structuredClone(value)]);},setHidden(value){calls.push(['hidden',value]);},play(value){calls.push(['play',value]);},destroy(){calls.push(['destroy']);}};const h=await open('J04',{audio});tap(h,'menu');tap(h,'preference-music');assert.equal(calls.filter(call=>call[0]==='preferences').at(-1)[1].music,false);tap(h,'continue');drag(h,'J04-r2c1');assert.ok(calls.some(call=>call[0]==='play'&&call[1]==='drop'));assert.ok(calls.some(call=>call[0]==='activate'));
});

test('pending completion can leave and reports only the confirmed 11/12 recovery point',async()=>{const h=await open('J04');for(const id of h.state().painted.layout.level.trayOrder.filter(id=>id!=='J04-r3c0'))drag(h,id);h.fault.writeMode='pending';drag(h,'J04-r3c0');h.game.advanceTime(1700);assert.equal(h.state().session.resultStatus,'pending');tap(h,'leave');assert.equal(h.state().view,'route');assert.equal(h.state().session.exit.recoveryPoint.count,11);});

test('last piece lifts after a sideways start and reaches the confirmed receipt',async()=>{
 const h=await open('J04',{writeMode:'pending'}),last='J04-r3c0';
 for(const id of h.state().painted.layout.level.trayOrder.filter(id=>id!==last))drag(h,id);
 assert.equal(h.state().session.view.count,11);assert.equal(h.state().session.view.pageCount,1);
 const from=pieceCenter(h,last),side={x:from.x+24,y:from.y};
 start(h,from);move(h,side);end(h,side);
 assert.equal(h.state().session.state.selected,null);assert.equal(h.state().session.view.count,11);
 start(h,from);move(h,side);move(h,{x:side.x,y:side.y-12});
 assert.equal(h.state().session.state.drag?.id,last);
 const to=boardCenter(h,last);move(h,to);assert.equal(h.state().session.view.count,11);end(h,to);
 assert.equal(h.state().session.view.count,12);assert.equal(h.state().session.state.phase,'completing');assert.equal(h.state().painted.hits.some(hit=>hit.id==='rotate'),false);h.game.advanceTime(1700);assert.equal(h.state().session.state.phase,'complete');assert.equal(h.state().session.resultStatus,'pending');assert.ok(h.state().painted.hits.some(hit=>hit.id==='leave'));
 const completionId=h.state().session.completionId,attemptId=h.state().session.attemptId,sequence=h.state().session.sequence;assert.equal(h.game.receiveReceipt({status:'confirmed',attemptId:attemptId+1,completionId,sequence}),false);assert.equal(h.game.receiveReceipt({status:'confirmed',attemptId,completionId,sequence}),true);assert.equal(h.state().session.resultStatus,'confirmed');assert.equal(h.state().session.registeredCompletions.length,1);tap(h,'leave');assert.equal(h.state().view,'route');assert.equal(h.state().session.exit.recoveryPoint.count,12);
});
