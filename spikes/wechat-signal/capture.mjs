import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {runtimeCaptureDirectory} from '../../demo/tests/runtime-capture-output.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const base=process.env.SIGNAL_URL??'http://127.0.0.1:8779/spikes/wechat-signal/browser-harness.html';
const output=process.env.SIGNAL_SCREEN_DIR?pathToFileURL(path.resolve(process.env.SIGNAL_SCREEN_DIR)+path.sep):await runtimeCaptureDirectory('star-letter-runtime');
await fs.mkdir(new URL('states/',output),{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
const selectedScenarios=process.env.SIGNAL_SCENARIOS?.split(',').filter(Boolean)??null;
const SAVE='packabunchas.wechat.signal-preview.v1',results=[],errors=[],screenshots=[];
const ids=Array.from({length:22},(_,i)=>`signal:${String(i+1).padStart(2,'0')}`);
const progress={schema:1,scope:'phase-one-development-slice',ids,cleared:{'signal:01':true,'signal:02':true},independent:{},assisted:{},sessions:{},current:null,pendingResult:null,view:'route',importedFoundation:null};

async function scenario(name,{width=320,height=568,seed=null,safeBottom=0,capsuleCenter=null}={},run){
 if(selectedScenarios&&!selectedScenarios.includes(name))return;
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 if(seed)await context.addInitScript(({key,value})=>localStorage.setItem(key,value),{key:`browser-signal:${name}:${SAVE}`,value:JSON.stringify(seed)});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(`${name}: ${error.message}`));page.on('console',message=>{if(message.type()==='error')errors.push(`${name}: ${message.text()}`);});
 const url=new URL(base);url.searchParams.set('test',name);if(safeBottom)url.searchParams.set('safe',String(safeBottom));if(capsuleCenter)url.searchParams.set('capsule',String(capsuleCenter));await page.goto(url.href);await page.waitForFunction(()=>window.render_game_to_text);
 const cdp=await context.newCDPSession(page),state=async()=>page.evaluate(()=>JSON.parse(render_game_to_text())),text=async()=>page.evaluate(()=>window.__signalText.slice());
 const screen=async p=>page.evaluate(p=>{const f=wechatViewport();return {x:f.x+p.x*f.scale,y:f.y+p.y*f.scale};},p);
 const center=hit=>({x:hit.x+hit.w/2,y:hit.y+hit.h/2});
 async function tapAt(p){const q=await screen(p);await page.touchscreen.tap(q.x,q.y);await page.waitForTimeout(35);}
 async function tap(id){const hit=(await state()).painted.hits.find(hit=>hit.id===id);assert.ok(hit,`${name}: missing ${id}`);await tapAt(center(hit));if(id==='menu')await page.waitForFunction(()=>JSON.parse(render_game_to_text()).painted.settingsReady);}
 async function open(id){await tap(id);await page.waitForFunction(id=>JSON.parse(render_game_to_text()).currentGame?.id===id,id);}
 async function press(id,file){const hit=(await state()).painted.hits.find(hit=>hit.id===id);assert.ok(hit,`${name}: missing ${id}`);const p=await screen(center(hit));await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...p}]});await page.waitForTimeout(35);assert.equal((await state()).ui.pressed,id);await capture(file);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(35);assert.equal((await state()).ui.pressed,null);}
 const piece=async id=>(await state()).painted.board?.hits.find(hit=>hit.type==='piece'&&hit.id===id);
 async function drag(from,to,{verticalFirst=false,cancel=false,end=null,captureFile=null}={}){
  const a=await screen(from),z=await screen(end??to);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});
  if(verticalFirst){const first=await screen({x:from.x,y:from.y-20});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...first}]});}
  for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*i/5,y:a.y+(z.y-a.y)*i/5}]});
  await page.waitForTimeout(45);const preview=(await state()).ui.preview;if(captureFile)await capture(captureFile);
  await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await page.waitForTimeout(35);return preview;
 }
 async function panBy(dx,dy){
  if(!dx&&!dy)return;const {grid}= (await state()).painted.board,board=(await state()).painted.board;
  const candidates=[[grid.x+grid.w-7,grid.y+grid.h-7],[grid.x+7,grid.y+grid.h-7],[grid.x+grid.w-7,grid.y+20],[grid.x+7,grid.y+20],[grid.x+grid.w/2,grid.y+grid.h/2]];
  const from=candidates.map(([x,y])=>({x,y})).find(p=>!board.hits.some(hit=>hit.type==='piece'&&p.x>=hit.x&&p.x<hit.x+hit.w&&p.y>=hit.y&&p.y<hit.y+hit.h));assert.ok(from,'blank paper');
  await drag(from,{x:from.x-dx*grid.u,y:from.y-dy*grid.u});
 }
 async function swipeTray(direction=1){const tray=(await state()).painted.board.tray,from={x:tray.x+tray.w-35,y:tray.y+50};await drag(from,{x:from.x-direction*120,y:from.y});}
 async function select(id){
  if((await state()).session.state.poses[id]){const hit=await piece(id);assert.ok(hit,`${name}: missing placed ${id}`);return hit;}
  for(let i=0;i<4&&(await state()).painted.board.page.page>0;i++)await swipeTray(-1);
  for(let i=0;i<4;i++){const hit=await piece(id);if(hit)return hit;const page=(await state()).painted.board.page;if(page.page>=page.pageCount-1)break;await swipeTray(1);}
  const hit=await piece(id);assert.ok(hit,`${name}: missing ${id}`);return hit;
 }
 async function ensureVisible(x,y,r){const {grid}=(await state()).painted.board,camera=grid.camera,w=2+r%2,h=3-r%2,dx=x<camera.x?x-camera.x-1:x+w>camera.x+grid.cols?Math.ceil(x+w-camera.x-grid.cols)+1:0,dy=y<camera.y?y-camera.y-1:y+h>camera.y+grid.rows?Math.ceil(y+h-camera.y-grid.rows)+1:0;if(dx||dy)await panBy(dx,dy);}
 async function drop(id,x,y,options={}){
  await select(id);const r=(await state()).session.state.turns[id];await ensureVisible(x,y,r);const hit=await select(id),from=center(hit),card=hit.card??{...hit,u:16},grab={x:(from.x-card.x)/card.u,y:(from.y-card.y)/card.u},{grid}=(await state()).painted.board;
  const to={x:grid.x+(x-grid.camera.x+grab.x)*grid.u,y:grid.y+(y-grid.camera.y+grab.y)*grid.u};return drag(from,to,{...options,verticalFirst:true});
 }
 async function moveInSteps(id,x,y){
  const initial=(await state()).session.state.poses[id],view=(await state()).painted.board.grid,camera=(await state()).session.state.camera;
  await panBy(Math.round(initial.x-camera.x-view.cols/2),Math.round(initial.y-camera.y-view.rows/2));
  for(let i=0;i<40;i++){
   const pose=(await state()).session.state.poses[id],dx=x-pose.x,dy=y-pose.y;if(!dx&&!dy)return;
   const step={x:pose.x+Math.sign(dx)*Math.min(6,Math.abs(dx)),y:pose.y+Math.sign(dy)*Math.min(6,Math.abs(dy))},last=step.x===x&&step.y===y,preview=await drop(id,step.x,step.y);
   assert.equal(preview?.valid,true,JSON.stringify({id,step,pose}));if(!last)await panBy(step.x-pose.x,step.y-pose.y);
  }
  throw Error('move did not settle');
 }
 async function act(action){
  if(action.type==='rotate'){const hit=await select(action.id);await tapAt(center(hit));await tap('rotate');}
  else if(action.type==='place'){const preview=await drop(action.id,action.x,action.y);assert.equal(preview?.valid,true,JSON.stringify(action));}
  else if(action.type==='read')await tap('read');
  else throw Error('unsupported '+action.type);
 }
 async function capture(file){
  await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>window.__signalImagesPending()===0);await page.waitForTimeout(40);
  const visual=await state(),painted=visual.painted,board=painted.board,note=painted.note;
  if(board){
   const tab=board.trayTab;assert.ok(tab,`${name}/${file}: tray tab exists`);assert.equal(tab.x+tab.w/2,board.tray.x+board.tray.w/2);assert.deepEqual(tab.textCenter,{x:tab.x+tab.w/2,y:tab.y+tab.h/2});assert.equal(tab.rivets.length,2);
   if(board.cardSlots.length){
    const caption=board.trayInstruction;
    assert.equal(caption.x,board.tray.x+board.tray.w/2);
    assert.equal(caption.copy,board.page.pageCount>1?'向上拖卡，横滑切换':'向上拖卡');
    assert.ok(board.cardSlots.every(slot=>slot.visible.y+slot.visible.h<=caption.y-caption.size/2),`${name}/${file}: tray caption clears all visible cards`);
    assert.ok(caption.y+caption.size/2<board.trayStitchY,`${name}/${file}: caption clears the bottom stitch`);
   }
   for(const slot of board.cardSlots)if(slot.visible?.w===slot.w&&slot.visible?.h===slot.h)assert.ok(slot.y+slot.h<=board.trayStitchY-2,`${name}/${file}: ${slot.id} slot clears the bottom stitch`);
   const report=visual.session.state.report;
   if(report){
    const expectedCopper=report.edges.filter(edge=>edge.ok).reduce((sum,edge)=>sum+edge.contacts.length,0);assert.equal(board.copper.length,expectedCopper,`${name}/${file}: legal clips remain`);
    if(board.readMarkers.length){
     const wrong=report.bad.find(edge=>edge.contacts.length!==2),source=wrong??report.bad[0],expected=(wrong?source.contacts:source.contacts.filter(contact=>!contact.match)).flatMap(contact=>[[contact.a.x,contact.a.y],[contact.b.x,contact.b.y]]).map(([x,y])=>`${x},${y}`).sort();
     const actual=board.readMarkers.flatMap(marker=>marker.cells.map(cell=>`${cell.gridX},${cell.gridY}`)).sort();assert.deepEqual(actual,expected,`${name}/${file}: markers match real contact cells`);
     assert.ok(board.readMarkers.every(marker=>wrong?marker.kind==='length'&&marker.cross===null:marker.kind==='mismatch'&&marker.cross),`${name}/${file}: feedback kinds stay distinct`);
    }
   }
   if(file==='s01-overlap')assert.ok(board.previewConflicts.length>0,'overlap names the real conflict cell');
  }
  if(note){
   if(note.progress){assert.ok(note.title.right+12<=note.progress.left,`${name}/${file}: title/count glyph gap`);assert.ok(note.progress.right+12<=note.close.x,`${name}/${file}: count/close glyph gap`);assert.ok(!note.progress.copy.endsWith('…'),'full note count');}
   for(const row of note.body)assert.ok(row.right+12<=(note.more?.x??note.closeHit.x),`${name}/${file}: body/control glyph gap`);
   if(note.more){assert.ok((note.progress?.right??note.title.right)+12<=note.more.x,`${name}/${file}: title/main-button glyph gap`);assert.ok(note.more.x+note.more.w+16<=note.closeHit.x,`${name}/${file}: main-button/close gap`);}
   assert.ok(painted.hits.some(hit=>hit.id===note.closeHit.id&&hit.x===note.closeHit.x&&hit.y===note.closeHit.y&&hit.w===note.closeHit.w&&hit.h===note.closeHit.h),`${name}/${file}: close hit area unchanged`);
  }
  if(painted.targetArt){assert.equal(painted.targetArt.tab.copy,'星讯');assert.ok(painted.targetArt.badge.w>0);}
  if(painted.controls){
   const {tools,read}=painted.controls;for(const tool of tools){
    const {touch,face}=tool;
    assert.ok(touch.w>=44&&touch.h>=44,`${name}/${file}: tool touch size`);
    assert.ok(touch.y<=face.y&&touch.y+touch.h>=face.y+face.h,`${name}/${file}: tool touch covers its face`);
    assert.ok(touch.y>=board.tray.y+board.tray.h,`${name}/${file}: tools clear the tray`);
    assert.ok(tool.iconCenter.y<tool.textCenter.y);
   }
   assert.ok(read.touch.w>=44&&read.touch.h>=44);assert.ok(read.touch.y+read.touch.h<=visual.frame.height-visual.frame.safeBottom,`${name}/${file}: read stays outside home indicator`);
   assert.ok(read.touch.y-(tools[0].touch.y+tools[0].touch.h)>0,`${name}/${file}: independent touch rows`);
  }
  const target=new URL(file+'.png',output).pathname;await page.screenshot({path:target});screenshots.push(target);const snapshot=await state();await fs.writeFile(new URL(file+'.json',new URL('states/',output)),JSON.stringify(snapshot,null,2));results.push({scene:file,passed:true,width:snapshot.frame.width,height:snapshot.frame.height,safeBottom:snapshot.frame.safeBottom,capsuleCenter:snapshot.frame.capsuleCenter,capsuleLeft:snapshot.frame.capsuleLeft});console.log(file);
 }
 async function expectText(rows){const actual=await text();for(const row of rows)assert.ok(actual.includes(row),`${name}: missing Canvas text ${row}`);}
 const helpers={page,state,text,tap,tapAt,open,press,drag,drop,select,panBy,swipeTray,moveInSteps,act,capture,expectText};
 try{await run(helpers);}finally{await context.close();}
}

try{
 await scenario('s01',{},async h=>{
  await h.open('signal:01');assert.deepEqual((await h.state()).painted.board.grid,{x:20,y:101,w:280,h:254,u:16,cols:17.5,rows:15.875,camera:{x:-7.75,y:-.4375}});await h.tap('guide-close');
  assert.deepEqual((await h.state()).painted.board.grid.camera,{x:-7.75,y:-.875},'the closed note keeps the approved normal framing');
  const initial=await h.state();assert.equal(Object.keys(initial.session.state.poses).length,4);assert.equal(initial.ui.selected,null);assert.equal(initial.session.moves,0);assert.equal(initial.ui.guide,null);assert.equal(initial.painted.board.copper.length,6);await h.capture('s01-4of7');
  assert.equal((await h.drop('E',0,12))?.valid,true);assert.equal((await h.state()).ui.guide.node,'five');await h.expectText(['两对都一样']);await h.capture('s01-5of7');
  await h.drop('F',0,15);assert.equal((await h.state()).ui.guide.node,'six');await h.expectText(['上手 · 最后一张','再对齐两对，接上最后一张','九选七 · 6/7']);await h.capture('s01-6of7');
  await h.drop('G',0,18);assert.equal((await h.state()).ui.guide.node,'seven');assert.equal((await h.state()).view,'play');await h.expectText(['七张齐了，点「译读星讯」']);await h.capture('s01-7of7');
 });
 await scenario('s01-ordinary-safe34',{safeBottom:34},async h=>{
  await h.open('signal:01');await h.tap('guide-close');const painted=(await h.state()).painted;
  assert.deepEqual(painted.layout.tray,{x:20,y:360,w:280,h:78});assert.deepEqual(painted.layout.tools,{x:20,y:443,w:280,h:89});
  assert.equal(painted.controls.read.touch.y+painted.controls.read.touch.h,534);await h.capture('s01-ordinary-safe34-4of7');
 });
 await scenario('s01-onboard',{},async h=>{
  await h.open('signal:01');assert.equal((await h.state()).ui.guide.node,'first');
  const grid=(await h.state()).painted.board.grid;
  assert.ok(grid.y+(12+3-grid.camera.y)*grid.u<=grid.y+grid.h,'the E drop target fits inside the paper');
  await h.capture('s01-onboard-4of7');
  assert.equal((await h.drop('E',0,12))?.valid,true);assert.equal((await h.state()).painted.board.copper.length,8,'D and E gain two copper clips');
  assert.equal((await h.state()).ui.guide.node,'five');await h.expectText(['两对都一样']);await h.capture('s01-onboard-5of7');
  await h.drop('F',0,15);assert.equal((await h.state()).ui.guide.node,'six');await h.capture('s01-onboard-6of7');
  await h.drop('G',0,18);assert.equal((await h.state()).ui.guide.node,'seven');await h.capture('s01-onboard-7of7');
 });
 await scenario('s01-controls',{},async h=>{
  await h.open('signal:01');await h.tap('guide-close');await h.press('hint','s01-hint-pressed');assert.equal((await h.state()).ui.hint,'observe');await h.tap('hint-close');
  const card=await h.select('E');await h.tapAt({x:card.cx,y:card.cy});await h.tap('rotate');assert.equal((await h.state()).session.state.turns.E,1);await h.capture('s01-rotated');
  await h.swipeTray(1);assert.equal((await h.state()).painted.board.page.page,1);await h.capture('s01-tray-page-2');
 });
 await scenario('s01-feedback',{},async h=>{
  await h.open('signal:01');await h.tap('guide-close');
  let preview=await h.drop('E',0,12,{cancel:true,captureFile:'s01-legal-ghost'});assert.equal(preview?.valid,true);assert.equal((await h.state()).session.state.poses.E,undefined);
  preview=await h.drop('E',1,11,{captureFile:'s01-overlap'});assert.equal(preview?.valid,false);assert.equal((await h.state()).session.state.poses.E,undefined);
  for(const [id,x,y]of [['H',0,12],['E',6,12],['F',10,12]])await h.drop(id,x,y);
  const camera=(await h.state()).session.state.camera;await h.panBy(-8-camera.x,-4-camera.y);if((await h.state()).ui.guide)await h.tap('guide-close');
  await h.tap('read');await h.page.waitForTimeout(1000);assert.equal((await h.state()).painted.diagnosis.copy,'这一格图案不同');await h.expectText(['这一格图案不同']);await h.capture('s01-mismatch');
  await h.panBy(0,4);const marked=await h.state();assert.equal(marked.painted.board.readMarkers.length,1);assert.equal(marked.painted.board.readMarkers[0].callout.copy,'第二格不同');await h.capture('s01-mismatch-paper');
  const before=await h.state();await h.tap('locate');const after=await h.state();assert.notDeepEqual(after.session.state.camera,before.session.state.camera);assert.deepEqual(after.session.state.poses,before.session.state.poses);assert.deepEqual(after.session.state.report,before.session.state.report);assert.equal(after.session.moves,before.session.moves);await h.capture('s01-mismatch-located');
 });
 await scenario('s01-contact-length',{},async h=>{
  await h.open('signal:01');await h.tap('guide-close');
  for(const action of [{type:'place',id:'A',x:10,y:0},{type:'place',id:'E',x:12,y:1},{type:'place',id:'H',x:14,y:0},{type:'place',id:'I',x:16,y:0}])await h.act(action);
  await h.tap('read');await h.page.waitForTimeout(1000);const diagnosed=await h.state();assert.equal(diagnosed.painted.diagnosis.copy,'这里贴了 3 格，只能贴 2 格');assert.equal(diagnosed.painted.board.readMarkers.length,3);assert.ok(diagnosed.painted.board.readMarkers.every(marker=>marker.kind==='length'&&marker.cross===null));await h.capture('s01-contact-length');
 });
 await scenario('s01-safe34',{safeBottom:34},async h=>{
  await h.open('signal:01');const layout=(await h.state()).painted.layout;
  assert.deepEqual(layout.paper,{x:20,y:101,w:280,h:254});assert.ok(layout.note.y+layout.note.h<=layout.paper.y);assert.ok(layout.target.y>=layout.nav.back.y+layout.nav.back.h);
  await h.expectText(['上手 · 接一张','把卡拖到这里']);await h.capture('s01-safe34-4of7');
  const firstPlacement=await h.drop('E',0,12,{captureFile:'s01-safe34-legal-ghost'});assert.equal(firstPlacement?.valid,true);await h.capture('s01-safe34-5of7');const read=(await h.state()).painted.hits.find(hit=>hit.id==='read');assert.ok(read.y+read.h<=534);
  await h.drop('F',0,15);await h.capture('s01-safe34-6of7');await h.drop('G',0,18);await h.capture('s01-safe34-7of7');
 });
 await scenario('s01-onboard-390',{width:390,height:844,capsuleCenter:42},async h=>{
  await h.open('signal:01');await h.capture('s01-onboard-390x844-4of7');
  await h.drop('E',0,12);await h.drop('F',0,15);await h.capture('s01-onboard-390x844-6of7');await h.drop('G',0,18);await h.capture('s01-onboard-390x844-7of7');
 });
 await scenario('s01-hint-390',{width:390,height:844,capsuleCenter:42},async h=>{
  await h.open('signal:01');await h.tap('guide-close');await h.drop('E',0,12);await h.drop('F',0,15);await h.tap('hint');await h.page.waitForTimeout(175);await h.capture('s01-hint-more-390x844');
  await h.tap('hint-more');await h.page.waitForFunction(()=>JSON.parse(render_game_to_text()).ui.offer?.status==='available');await h.capture('s01-hint-relation-390x844');
 });
 await scenario('flip-dedup',{},async h=>{
  await h.open('signal:01');await h.tap('read');await h.page.waitForTimeout(400);assert.equal((await h.state()).ui.readPhase,'front');const before=await h.state();await h.tap('read');assert.equal((await h.state()).ui.readPhase,'front');assert.deepEqual((await h.state()).session,before.session);await h.capture('flip-dedup');
  assert.equal((await h.drop('E',0,12))?.valid,true);assert.equal((await h.state()).ui.readPhase,'settled');
 });
 await scenario('s01-hint',{},async h=>{
  await h.open('signal:01');await h.drop('E',0,12);await h.drop('F',0,15);await h.tap('hint');await h.page.waitForTimeout(175);await h.tap('hint-more');
  await h.page.waitForFunction(()=>JSON.parse(render_game_to_text()).ui.offer?.status==='available');await h.tap('hint-more');assert.deepEqual((await h.state()).ui.step.preview,{id:'G',x:0,y:18,r:0});
  await h.expectText(['把 G 卡接到 F 卡下方。','对齐星形和月牙。']);await h.capture('s01-hint-g');
  await h.drop('G',0,18);await h.expectText(['这一步已接好。']);await h.capture('s01-hint-done');
 });
 await scenario('s03-count-note',{seed:progress},async h=>{
  await h.open('signal:03');await h.tap('hint');await h.page.waitForTimeout(175);await h.tap('hint-more');const before=(await h.state()).painted.note.copy;assert.equal(before,'新接缝要对上两对图案');
  await h.tap('read');await h.page.waitForTimeout(1000);assert.equal((await h.state()).painted.note.copy,before);assert.equal((await h.state()).painted.diagnosis.copy,'还差 5 张');await h.expectText(['新接缝要对上两对图案','还差 5 张']);await h.capture('s03-count-note');
 });
 await scenario('s03-safe42-locate',{seed:progress,safeBottom:34,capsuleCenter:42},async h=>{
  await h.open('signal:03');await h.tap('hint');await h.page.waitForTimeout(175);await h.tap('hint-more');for(const action of (await h.state()).currentGame.level.counterexamples[0].actions.slice(0,-1))await h.act(action);
  await h.tap('read');await h.page.waitForTimeout(1000);assert.equal((await h.state()).painted.layout.locator,null);assert.ok(!(await h.state()).painted.hits.some(hit=>hit.id==='locate'));
  const before=await h.state(),note=before.painted.note.copy;await h.tap('menu');assert.ok((await h.state()).painted.hits.some(hit=>hit.id==='locate'));await h.capture('s03-safe42-menu');
  await h.tap('locate');const after=await h.state();
  assert.notDeepEqual(after.session.state.camera,before.session.state.camera);assert.deepEqual(after.session.state.poses,before.session.state.poses);assert.deepEqual(after.session.state.report,before.session.state.report);assert.deepEqual(after.session.history,before.session.history);assert.equal(after.session.moves,before.session.moves);assert.equal(after.painted.note.copy,note);await h.capture('s03-safe42-located');
 });
 await scenario('s03',{seed:progress},async h=>{
  await h.open('signal:03');await h.tap('hint');await h.page.waitForTimeout(175);await h.tap('hint-more');for(const action of (await h.state()).currentGame.level.counterexamples[0].actions.slice(0,-1))await h.act(action);
  await h.tap('read');await h.page.waitForTimeout(450);await h.expectText(['译读结果','还有 2 组没接通','纸面已标出']);await h.capture('s03-failure-card');await h.page.waitForTimeout(550);
  assert.equal((await h.state()).painted.board.groupOutlines.length,2);assert.equal((await h.state()).painted.board.copper.length,10);assert.equal((await h.state()).painted.diagnosis.copy,'还有 2 组没接通');await h.expectText(['组内接缝都对','七张还要连成一组。']);await h.capture('s03-failure-location');
  await h.moveInSteps('F',90,-90);await h.moveInSteps('G',90,-87);const camera=(await h.state()).session.state.camera;await h.panBy(-camera.x,-camera.y);await h.tap('read');await h.page.waitForTimeout(1000);await h.capture('s03-offscreen');
  const before=await h.state();await h.tap('locate');const after=await h.state();assert.notDeepEqual(after.session.state.camera,before.session.state.camera);assert.deepEqual(after.session.state.poses,before.session.state.poses);assert.equal(after.session.moves,before.session.moves);await h.capture('s03-located');
  await h.moveInSteps('F',8,7);await h.moveInSteps('G',8,4);await h.tap('read');await h.page.waitForTimeout(450);await h.expectText(['七张已经连成一组']);await h.capture('s03-success-card');await h.page.waitForTimeout(550);
  assert.equal((await h.state()).painted.letter.cards.length,7);assert.equal((await h.state()).painted.letter.unit,14);assert.deepEqual((await h.state()).painted.letter.content,{w:140,h:140});await h.expectText(['译读星讯','星港来信','寄给接上这封信的人。','谢谢你把散落的星讯接好。','今晚的灯，给归航的人留着。','星港信使','返回选关']);await h.capture('s03-letter');
  await h.tap('result-exit');assert.equal((await h.state()).view,'route');assert.equal((await h.state()).data.pendingResult,null);
 });
 await scenario('session',{},async h=>{
  await h.open('signal:01');await h.drop('E',0,12);await h.swipeTray(1);await h.panBy(1,2);const before=await h.state();await h.tap('menu');await h.capture('menu');
  await h.tap('rules');await h.capture('guide-1');
  await h.drag({x:250,y:250},{x:65,y:250});await h.expectText(['第 2 步 · 对齐接缝','2 / 3']);
  const two=(await h.state()).painted.sample;assert.equal(two.report.edges.length,1);assert.equal(two.report.edges[0].contacts.length,2);assert.ok(two.report.edges[0].contacts.every(contact=>contact.match));await h.capture('guide-2');
  await h.drag({x:250,y:250},{x:65,y:250});const seven=(await h.state()).painted.sample;assert.equal(seven.report.count,7);assert.equal(seven.report.edges.length,6);assert.equal(seven.report.ok,true);await h.capture('guide-3');
  await h.tap('rules-close');assert.deepEqual((await h.state()).session,before.session);await h.tap('menu');await h.tap('reset');assert.equal((await h.state()).ui.replayAvailable,true);await h.expectText(['已重玩','恢复']);await h.capture('replay-restore');
  await h.tap('restore');assert.deepEqual((await h.state()).session,before.session);await h.capture('restored');
  await h.page.reload();await h.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).currentGame?.id==='signal:01');assert.deepEqual((await h.state()).session,before.session);await h.expectText(['已找回上次排布']);await h.capture('quiet-resume');
  await h.tap('menu');await h.tap('reset');await h.drop('H',-2,-1);assert.equal((await h.state()).ui.replayAvailable,false);
 });
 for(const [width,height,safeBottom]of [[320,568,34],[390,844,0]])await scenario(`shared-menu-${width}`,{width,height,safeBottom},async h=>{
  await h.open('signal:01');await h.tap('guide-close');await h.drop('E',0,12);const before=(await h.state()).session;
  await h.tap('menu');await h.tap('toggle-music');await h.capture(`shared-menu-${width}`);
  const {painted,frame}=await h.state(),rect=painted.panelRect;
  assert.equal(rect.w,260);assert.ok(rect.y>=frame.capsuleBottom+8);assert.ok(rect.y+rect.h<=height-safeBottom-8);
  assert.deepEqual(painted.hits.map(hit=>hit.id),['toggle-music','toggle-sound','toggle-motion','rules','reset','continue']);
  for(const hit of painted.hits)assert.ok(hit.w>=44&&hit.h>=44);
  await h.tap('toggle-sound');await h.tap('toggle-motion');await h.capture(`shared-menu-toggled-${width}`);
  assert.deepEqual((await h.state()).ui.preferences,{music:false,sound:false,reducedMotion:true});
  await h.tapAt({x:5,y:250});assert.equal((await h.state()).ui.panel,'menu');assert.deepEqual((await h.state()).session,before);
  await h.tap('continue');assert.deepEqual((await h.state()).session,before);
 });
 for(const [width,height]of [[390,844],[430,932]])await scenario(`size-${width}`,{width,height},async h=>{
  await h.open('signal:01');await h.tap('guide-close');const grid=(await h.state()).painted.board.grid;assert.equal(grid.w,366);assert.equal(grid.h,width===390?365:453);assert.equal((await h.state()).ui.guide,null);assert.equal((await h.state()).painted.board.copper.length,6);await h.capture(`s01-4of7-${width}x${height}`);
 });
 assert.deepEqual(errors,[]);
 const sourceFiles=['runtime.js','presentation.js','art.js','board.js','layout.js','tutorial.js','build.mjs','browser-harness.html','finish-components.js','../../demo/settings-panel.js','../../demo/settings-art.js'],sourceHashes={};
 for(const file of sourceFiles)sourceHashes[file]=createHash('sha256').update(await fs.readFile(new URL(file,import.meta.url))).digest('hex');
 const report={entry:'spikes/wechat-signal/preview · standalone WeChat preview in Chromium',head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:true,viewport:'320x568 primary, including 34 px bottom safety and capsule center y=42; 390x844 and 430x932 layout checks',input:'CDP touch events; isolated localStorage; no state injection except a valid S01/S02 unlock record for S03',sourceHashes,selectedScenarios,results,screenshots,errors};
 await fs.writeFile(new URL('verification.json',output),JSON.stringify(report,null,2));console.log(JSON.stringify({output:output.pathname,scenes:results.length,errors},null,2));
}finally{await browser.close();}
