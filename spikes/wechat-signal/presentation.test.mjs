import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createSignalGame}=require('./preview/dist/phase-one/signal.js');
const {createSignalLayout}=require('./layout.js');
const {initialCamera}=require('./preview/framing.js');
const {render,guideSample}=require('./preview/presentation.js');

function context(){
 const copy=[],images=[],strokes=[],fontRuns=[];let path=[];
 const target={getTransform:()=>({a:1}),createLinearGradient:()=>({addColorStop(){}}),measureText:value=>({width:String(value).length*7,actualBoundingBoxLeft:0,actualBoundingBoxRight:String(value).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}),fillText:value=>{const text=String(value);copy.push(text);fontRuns.push({value:text,font:target.font});},drawImage:(image,...args)=>images.push({id:image.id,args}),beginPath:()=>{path=[];},moveTo:(x,y)=>path.push([x,y]),lineTo:(x,y)=>path.push([x,y]),stroke:()=>strokes.push({path:[...path],style:target.strokeStyle})};
 return {copy,images,strokes,fontRuns,ctx:new Proxy(target,{get:(object,key)=>object[key]??(()=>{}),set:(object,key,value)=>{object[key]=value;return true;}})};
}
function fixture(id='signal:01'){
 const rules=createSignalGame(id),game={id,kind:'signal',level:rules.level,rules};
 const frame={width:320,height:568,ratio:1,scale:1,x:0,y:0,safeBottom:0,capsuleCenter:32};
 const layout=createSignalLayout(frame),base=rules.createSession();
 const session={...base,state:{...base.state,camera:initialCamera({paper:layout.paper,u:layout.compact?16:24})}};
 const data={ids:Array.from({length:22},(_,i)=>`signal:${String(i+1).padStart(2,'0')}`),cleared:{},independent:{},assisted:{},sessions:{},current:id,pendingResult:null,view:'play'};
 return {game,session,data,frame,layout};
}
function paint(f,ui={},assets=new Map()){
 if(ui.panel==='menu')for(const {id}of require('./preview/dist/settings-art.js').SETTINGS_ART_ASSETS)assets.set(id,{id,width:260,height:346});
 const {ctx,copy,images,strokes,fontRuns}=context();
 const journey={data:f.data,currentGame:f.game,session:f.session,view:f.data.view,saveIssue:null,saveStatus:null,warning:''};
 const painted=render(ctx,f.frame,journey,{preferences:{music:true,sound:true,reducedMotion:false},...ui},assets,()=>true);
 return {painted,copy,images,strokes,fontRuns};
}

test('approved S01 shell has back, menu, no arrow pagination and a fixed board',()=>{
 const f=fixture(),{painted,copy}=paint(f,{selected:'E',guide:{node:'first',copy:'把卡拖到这里',id:'E',preview:{id:'E',x:0,y:12,r:0}}});
 for(const id of ['back','menu','rotate','hint','read','guide-close'])assert.ok(painted.hits.some(hit=>hit.id===id),id);
 assert.ok(!painted.hits.some(hit=>['next','previous','exit','undo'].includes(hit.id)),'empty history and arrow controls have no active hit');
 assert.ok(copy.includes('撤销'));
 assert.deepEqual(painted.board.grid,{...f.layout.paper,u:16,cols:17.5,rows:15.875,camera:{x:-7.75,y:-.4375}});
 assert.ok(copy.includes('星讯编织台'));
 assert.ok(copy.includes('S01 · 第一道缝'));
 assert.ok(copy.includes('已接入')&&copy.includes('4 / 7'));
 assert.ok(!copy.includes('三条接缝已匹配')&&copy.includes('拖空白处，移动纸面'));
 assert.ok(copy.includes('待选纸卡 · 5 张'));
 assert.ok(copy.includes('上手 · 接一张'));
});

test('guide titles and full counts clear the close glyph at every S01 step',()=>{
 for(const [width,height]of [[320,568],[390,844]])for(const safeBottom of width===320?[0,34]:[0])for(const [node,count]of [['first',4],['five',5],['six',6],['seven',7]]){
  const f=fixture();f.frame={...f.frame,width,height,safeBottom,capsuleCenter:width===320?32:42};f.layout=createSignalLayout(f.frame,{noteOpen:true});
  for(let index=4;index<count;index++)f.session=f.game.rules.applyAction(f.session,{type:'place',id:['E','F','G'][index-4],x:0,y:12+(index-4)*3}).session;
  const {painted}=paint(f,{guide:{node,copy:'再对齐两对，接上最后一张',id:'E',preview:{id:'E',x:0,y:12,r:0}}}),note=painted.note;
  assert.ok(note.title&&note.progress&&note.close,`${width}/${safeBottom}/${node}: measured note geometry`);
  assert.equal(note.progress.copy,`九选七 · ${count}/7`,'count is never truncated');
  assert.ok(note.title.right+12<=note.progress.left,`${node}: title/count glyph gap`);
  assert.ok(note.progress.right+12<=note.close.x,`${node}: count/close glyph gap`);
  assert.deepEqual(note.closeHit,{id:'guide-close',...f.layout.note,w:width===320?52:58,x:f.layout.note.x+f.layout.note.w-(width===320?52:58)},'close touch area is unchanged');
  for(const row of note.body)assert.ok(row.right+12<=note.closeHit.x,`${node}: body/close gap`);
 }
});

test('active hint keeps title and body clear of its main button and close control',()=>{
 for(const [width,height]of [[320,568],[390,844]]){
  const f=fixture();f.frame={...f.frame,width,height,capsuleCenter:width===320?32:42};f.layout=createSignalLayout(f.frame,{noteOpen:true});
  const {painted}=paint(f,{hint:'relation',offer:{status:'available'}}),note=painted.note;
  assert.ok(note.more&&note.close,'main hint button and close geometry exist');
  assert.ok(note.title.right+12<=note.more.x,'title/main-button glyph gap');
  for(const row of note.body)assert.ok(row.right+12<=note.more.x,'body/main-button glyph gap');
  assert.ok(note.more.x+note.more.w+16<=note.closeHit.x,'main-button/close touch gap');
 }
});

test('approved target header keeps the emblem, star-letter tab and separated live count',()=>{
 for(const [width,height,capsuleCenter]of [[320,568,32],[390,844,42]]){
  const f=fixture();f.frame={...f.frame,width,height,capsuleCenter,safeBottom:width===320?34:0};f.layout=createSignalLayout(f.frame);
  const result=paint(f,{},new Map([['emblem',{id:'emblem'}]])),art=result.painted.targetArt,target=f.layout.target,divider=target.x+target.w-(width===320?65:96);
  assert.ok(art&&art.badge&&art.tab,'badge and small star-letter tab exist');
  assert.ok(result.images.some(image=>image.id==='emblem'));
  assert.equal(art.badge.w,width===320?36:64);assert.equal(art.tab.copy,'星讯');
  if(width===390){assert.equal(art.tab.w,51);assert.equal(art.tab.rivets.length,2,'standard emblem tab has two rivets');}
  assert.equal(art.divider,divider);
  for(const row of ['星讯编织台','九选七，接成一份星讯','S01 · 第一道缝','已接入','4 / 7','星讯'])assert.ok(result.copy.includes(row),row);
  const titleSize=width===320?14:18,countSize=width===320?17:22;
  const px=run=>parseInt(run.font.match(/(\d+(?:\.\d+)?)px/)[1]);
  assert.equal(px(result.fontRuns.find(run=>run.value==='星讯编织台')),titleSize);
  assert.equal(px(result.fontRuns.find(run=>run.value==='4 / 7')),countSize);
  if(width===390){assert.equal(px(result.fontRuns.find(run=>run.value==='译读星讯')),16);assert.equal(px(result.fontRuns.find(run=>run.value==='提示')),14);}
 }
});

test('bottom bar uses manifest skins, stacked tool content and independent 44 px touch rows',()=>{
 const f=fixture();f.frame={...f.frame,safeBottom:34};f.layout=createSignalLayout(f.frame);
 const assets=new Map([
  'leather-base','leather-tool','leather-tool-pressed','leather-tool-disabled','leather-primary','leather-primary-pressed','leather-primary-disabled',
  'tool-rotate','tool-undo','tool-hint','tool-read',
 ].map(id=>[id,{id}]));
 const initial=paint(f,{},assets),ids=initial.images.map(image=>image.id);
 for(const id of ['leather-base','leather-tool','leather-primary','tool-rotate','tool-undo','tool-hint','tool-read'])assert.ok(ids.includes(id),id);
 assert.ok(!ids.includes('leather-tool-disabled'),'disabled tools keep the approved leather face and use text contrast for state');
 assert.equal(initial.images.filter(image=>image.id==='leather-base'&&image.args[5]>=443&&image.args[5]<532).length,9,'base keeps nine-slice caps');
 assert.ok(initial.images.filter(image=>image.id==='leather-base'&&image.args[5]>=443&&image.args[5]<532).every(image=>image.args.length===8));
 assert.ok(initial.copy.includes('转向')&&initial.copy.includes('撤销')&&initial.copy.includes('提示'));
 assert.ok(!initial.painted.hits.some(hit=>['rotate','undo'].includes(hit.id)));
 assert.ok(initial.painted.hits.some(hit=>hit.id==='hint'&&hit.h===44));
 assert.deepEqual(initial.painted.layout.tools,{x:20,y:443,w:280,h:89});
 const tools=initial.painted.controls.tools,read=initial.painted.controls.read;
 assert.equal(tools.length,3);
 for(const tool of tools){assert.equal(tool.face.w,74);assert.equal(tool.face.h,41);assert.equal(tool.touch.y,445);assert.equal(tool.touch.h,44);assert.ok(tool.iconCenter.y<tool.textCenter.y,'tool icon is above its label');}
 assert.equal(read.face.w,217);assert.equal(read.face.h,34);assert.equal(read.face.y+read.face.h<=532,true);
 assert.deepEqual(read.touch,{x:51.5,y:490,w:217,h:44});
 assert.equal(read.touch.y-(tools[0].touch.y+tools[0].touch.h),1);
 assert.equal(parseInt(initial.fontRuns.find(run=>run.value==='提示').font),11);
 assert.equal(parseInt(initial.fontRuns.find(run=>run.value==='译读星讯').font),13);
 const pressed=paint(f,{selected:'A',pressed:'hint'},assets),pressedIds=pressed.images.map(image=>image.id);
 assert.ok(pressedIds.includes('leather-tool-pressed'));
 assert.ok(pressedIds.includes('leather-primary-pressed')===false,'unpressed primary keeps its normal face');
 const primary=paint(f,{pressed:'read'},assets);
 assert.ok(primary.images.some(image=>image.id==='leather-primary-pressed'));
});

test('tool touch covers the full visible button and clears the tray and reading control at both sizes',()=>{
 for(const [width,height,safeBottom,capsuleCenter] of [[320,568,34,32],[390,844,0,42]]){
  const f=fixture();f.frame={...f.frame,width,height,safeBottom,capsuleCenter};
  const {controls,layout}=paint(f,{selected:'A'}).painted;
  for(const {face,touch} of controls.tools){
   assert.equal(touch.x,face.x);assert.equal(touch.w,face.w);
   assert.ok(touch.h>=44&&touch.y<=face.y&&touch.y+touch.h>=face.y+face.h);
   assert.ok(touch.y>=layout.tray.y+layout.tray.h);
   assert.ok(touch.y+touch.h<controls.read.touch.y);
  }
  assert.ok(controls.read.touch.y+controls.read.touch.h<=height-safeBottom);
 }
});

test('menu is flat and rules are an independent swipeable three-step layer',()=>{
 const f=fixture(),menu=paint(f,{panel:'menu'});
 assert.deepEqual(menu.painted.hits.map(hit=>hit.id),['toggle-music','toggle-sound','toggle-motion','rules','reset','continue']);
 assert.ok(menu.copy.includes('音乐')&&menu.copy.includes('音效')&&menu.copy.includes('减少动态效果'));
 const rules=paint(f,{panel:'rules',rulesPage:1});
 assert.deepEqual(rules.painted.hits.map(hit=>hit.id),['rules-close','continue']);
 assert.ok(rules.copy.includes('第 2 步 · 对齐接缝'));
 assert.ok(rules.copy.includes('2 / 3'));
 assert.ok(rules.copy.includes('继续游戏'));
 assert.ok(!rules.copy.includes('返回菜单'));
});

test('replay restore is a non-modal action and never a confirmation dialog',()=>{
 const f=fixture(),{painted,copy}=paint(f,{replayAvailable:true});
 assert.ok(painted.hits.some(hit=>hit.id==='restore'));
 assert.ok(copy.includes('已重玩'));
 assert.ok(!copy.some(row=>row.includes('确认')||row.includes('保存')));
});

test('S03 failure card names the marked paper and success letter uses the approved three lines',()=>{
 const f=fixture('signal:03');
 for(const action of f.game.level.counterexamples[0].actions)f.session=f.game.rules.applyAction(f.session,action).session;
 const failure=paint(f,{readPhase:'front'});
 assert.ok(failure.copy.includes('译读结果'));
 assert.ok(failure.copy.includes('还有 2 组没接通'));
 assert.ok(failure.copy.includes('纸面已标出'));
 assert.ok(failure.painted.hits.some(hit=>hit.id==='locate'));
 for(const action of f.game.level.counterexamples[0].recovery)f.session=f.game.rules.applyAction(f.session,action).session;
 const report=f.session.state.report;
 f.data.pendingResult={id:f.game.id,first:true,independent:true};f.data.view='result';f.data.cleared[f.game.id]=true;
 const letter=paint(f,{resultPhase:'letter'});
 for(const row of ['译读星讯','译读完成','星港来信','寄给接上这封信的人。','谢谢你把散落的星讯接好。','今晚的灯，给归航的人留着。','星港信使','返回选关'])assert.ok(letter.copy.includes(row),row);
 assert.equal(letter.painted.letter.cards.length,7);
 assert.deepEqual(letter.painted.letter.cards.map(card=>card.id),Object.keys(report?f.session.state.poses:{}));
 assert.equal(letter.painted.letter.unit,14);assert.deepEqual(letter.painted.letter.content,{w:140,h:140});
 assert.ok(letter.painted.letter.captionY>letter.painted.letter.mini.y+letter.painted.letter.mini.h,'caption has its own space below the card window');
 assert.ok(!letter.copy.some(row=>row.includes('保存')||row.includes('收好返航')));
});

test('offscreen card copy has one direction arrow and the complete count',()=>{
 const f=fixture();f.session={...f.session,state:{...f.session.state,camera:{x:-8,y:12}}};
 const {copy}=paint(f,{});assert.ok(copy.includes('↑ 上方还有 4 张'),JSON.stringify(copy.filter(row=>row.includes('方还有'))));assert.ok(!copy.some(row=>row.includes('↑↑')));
});

test('independent guide samples use real 2x3 cards with verified seams and seven-card connectivity',()=>{
 const two=guideSample(1),seven=guideSample(2);
 assert.equal(two.id,'guide-independent');assert.equal(seven.id,'guide-independent');
 assert.equal(two.report.count,2);assert.equal(two.report.edges.length,1);assert.equal(two.report.edges[0].contacts.length,2);assert.ok(two.report.edges[0].contacts.every(contact=>contact.match));assert.equal(two.report.bad.length,0);
 assert.equal(seven.report.count,7);assert.equal(seven.report.edges.length,6);assert.equal(seven.report.ok,true);
 for(const sample of [two,seven])for(const id of Object.keys(sample.state.poses))assert.equal(sample.game.rules.shape(id,0).length,6);
 for(const [page,sample]of [[1,two],[2,seven]]){const f=fixture(),{painted}=paint(f,{panel:'rules',rulesPage:page});assert.equal(painted.sample,sample);}
});

test('settled S03 diagnosis stays on paper while the relation note keeps its own copy',()=>{
 const f=fixture('signal:03');for(const action of f.game.level.counterexamples[0].actions)f.session=f.game.rules.applyAction(f.session,action).session;
 const noted=paint(f,{readPhase:'settled',hint:'relation',offer:{status:'relation'}});
 for(const row of ['还有 2 组没接通','组内接缝都对','七张还要连成一组。'])assert.ok(noted.copy.includes(row),row);
 assert.equal(noted.painted.diagnosis.copy,'还有 2 组没接通');
 assert.ok(noted.painted.diagnosis.rect.y>=f.layout.paper.y&&noted.painted.diagnosis.rect.y+noted.painted.diagnosis.rect.h<=f.layout.paper.y+f.layout.paper.h);
 const plain=paint(f,{readPhase:'settled'});assert.ok(plain.copy.includes('还有 2 组没接通'));
 f.session=f.game.rules.applyAction(f.session,{type:'place',id:'F',x:8,y:7}).session;
 const edited=paint(f,{readPhase:'settled'});assert.equal(edited.painted.diagnosis,null);assert.ok(!edited.copy.includes('还有 2 组没接通'));
});

test('count-only reading failures show the difference without claiming paper markers',()=>{
 const f=fixture('signal:01');f.session=f.game.rules.applyAction(f.session,{type:'read'}).session;
 const {painted,copy}=paint(f,{readPhase:'front'});assert.ok(copy.includes('还差 3 张'));assert.ok(!copy.includes('纸面已标出'));
 assert.equal(painted.diagnosis.copy,'还差 3 张');assert.equal(painted.board.groupOutlines.length,0);
});

test('S03 count failure preserves the existing relation note and adds a separate paper diagnosis',()=>{
 const f=fixture('signal:03'),before=paint(f,{hint:'relation',offer:{status:'relation'}}).painted.note.copy;
 assert.equal(before,'新接缝要对上两对图案');f.session=f.game.rules.applyAction(f.session,{type:'read'}).session;
 const after=paint(f,{hint:'relation',offer:{status:'relation'}});assert.equal(after.painted.note.copy,before);assert.equal(after.painted.diagnosis.copy,'还差 5 张');assert.ok(after.copy.includes('还差 5 张'));
 f.session=f.game.rules.applyAction(f.session,{type:'place',id:'C',x:0,y:6}).session;assert.equal(paint(f,{hint:'relation',offer:{status:'relation'}}).painted.diagnosis,null);
});

test('contact-length and symbol failures keep note copy while reporting their own marked diagnosis',()=>{
 const length=fixture('signal:01');
 for(const action of [{type:'place',id:'A',x:10,y:0},{type:'place',id:'E',x:12,y:1},{type:'place',id:'H',x:14,y:0},{type:'place',id:'I',x:16,y:0}])length.session=length.game.rules.applyAction(length.session,action).session;
 const mismatch=fixture('signal:02');for(const action of mismatch.game.level.counterexamples[0].actions.slice(0,-1))mismatch.session=mismatch.game.rules.applyAction(mismatch.session,action).session;
 for(const [f,copy,id]of [[length,'这里贴了 3 格，只能贴 2 格','I'],[mismatch,'这一格图案不同','D']]){
  const before=paint(f,{hint:'relation',offer:{status:'relation'}}).painted.note.copy;f.session=f.game.rules.applyAction(f.session,{type:'read'}).session;
  const after=paint(f,{hint:'relation',offer:{status:'relation'}});assert.equal(after.painted.note.copy,before);assert.equal(after.painted.diagnosis.copy,copy);assert.ok(after.painted.board.grid);assert.ok(after.copy.includes(copy),`${copy}: complete diagnosis stays visible`);
  f.session=f.game.rules.applyAction(f.session,{type:'return',id}).session;assert.equal(paint(f,{hint:'relation',offer:{status:'relation'}}).painted.diagnosis,null);
 }
});

test('offscreen mismatch direction tag does not cover the settled diagnosis',()=>{
 const f=fixture();for(const [id,x,y]of [['H',0,12],['E',6,12],['F',10,12]])f.session=f.game.rules.applyAction(f.session,{type:'place',id,x,y}).session;
 f.session=f.game.rules.applyAction(f.session,{type:'read'}).session;f.session={...f.session,state:{...f.session.state,camera:{x:-8,y:-8}}};
 const {painted}=paint(f,{readPhase:'settled'}),diagnosis=painted.diagnosis.rect;
 assert.ok(painted.offscreenMarkers.length>0,'offscreen contact keeps its direction tag');
 for(const marker of painted.offscreenMarkers)assert.ok(marker.rect.y+marker.rect.h<=diagnosis.y||diagnosis.y+diagnosis.h<=marker.rect.y||marker.rect.x+marker.rect.w<=diagnosis.x||diagnosis.x+diagnosis.w<=marker.rect.x,'direction tag and diagnosis stay disjoint');
});

test('nonzero bottom safety uses the same note and paper layout without overlapping controls',()=>{
 const f=fixture();f.frame={...f.frame,safeBottom:34};f.layout=createSignalLayout(f.frame);
 const {painted}=paint(f,{selected:'E',guide:{node:'first',copy:'把卡拖到这里',id:'E',preview:{id:'E',x:0,y:12,r:0}}});
 assert.deepEqual(painted.layout.paper,{x:20,y:101,w:280,h:254});assert.ok(painted.layout.note.y+painted.layout.note.h<=painted.layout.paper.y);
 const controls=painted.hits.filter(hit=>['back','menu','guide-close','rotate','hint','read'].includes(hit.id));
 for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++)assert.ok(controls[i].x+controls[i].w<=controls[j].x||controls[j].x+controls[j].w<=controls[i].x||controls[i].y+controls[i].h<=controls[j].y||controls[j].y+controls[j].h<=controls[i].y,`${controls[i].id}/${controls[j].id}`);
});

test('capsule and open hint never create overlapping locate and hint-more hit areas',()=>{
 for(const safeBottom of [0,34])for(const capsuleCenter of [32,42]){
  const f=fixture('signal:03');for(const action of f.game.level.counterexamples[0].actions)f.session=f.game.rules.applyAction(f.session,action).session;
  f.frame={...f.frame,safeBottom,capsuleCenter,capsuleBottom:capsuleCenter+16};f.layout=createSignalLayout(f.frame,{noteOpen:true});
  const {painted}=paint(f,{hint:'relation',offer:{status:'available'},readPhase:'settled'}),controls=painted.hits.filter(hit=>['locate','hint-more','back','menu'].includes(hit.id));
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++)assert.ok(controls[i].x+controls[i].w<=controls[j].x||controls[j].x+controls[j].w<=controls[i].x||controls[i].y+controls[i].h<=controls[j].y||controls[j].y+controls[j].h<=controls[i].y,`${capsuleCenter}/${safeBottom}: ${controls[i].id}/${controls[j].id}`);
  if(capsuleCenter===42){assert.ok(!controls.some(hit=>hit.id==='locate'));const menu=paint(f,{panel:'menu',hint:'relation',offer:{status:'available'},readPhase:'settled'});assert.ok(menu.painted.hits.some(hit=>hit.id==='locate'));}
  else assert.ok(controls.some(hit=>hit.id==='locate'));
 }
});

test('locator moves into the menu when the top bar lacks room',()=>{
 const f=fixture('signal:03');for(const action of f.game.level.counterexamples[0].actions)f.session=f.game.rules.applyAction(f.session,action).session;
 f.frame={...f.frame,capsuleLeft:140};const {painted}=paint(f,{panel:'menu'});assert.ok(painted.hits.some(hit=>hit.id==='locate'));assert.equal(painted.layout.locator,null);
});

test('shared menu keeps physical touch sizes and safe-area bounds without rescaling the board',()=>{
 for(const frame of [
  {width:320,height:568,safeBottom:34,capsuleBottom:58,safeTop:16,safeLeft:0,safeRight:0},
  {width:390,height:844,safeBottom:34,capsuleBottom:74,safeTop:44,safeLeft:12,safeRight:8},
 ]){
  const f=fixture();f.frame={...f.frame,...frame};const {painted}=paint(f,{panel:'menu'}),rect=painted.panelRect;
  assert.equal(rect.x,frame.safeLeft+(frame.width-frame.safeLeft-frame.safeRight-rect.w)/2);
  assert.ok(rect.y>=frame.capsuleBottom+8);assert.ok(rect.y+rect.h<=frame.height-frame.safeBottom-8);
  for(const hit of painted.hits){assert.ok(hit.w>=44&&hit.h>=44);assert.ok(hit.x>=rect.x&&hit.x+hit.w<=rect.x+rect.w);assert.ok(hit.y>=rect.y&&hit.y+hit.h<=rect.y+rect.h);}
  assert.equal(painted.layout.paper.h,createSignalLayout(f.frame).paper.h);
 }
});
