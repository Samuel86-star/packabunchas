import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createSignalGame}=require('./preview/dist/phase-one/signal.js');
const {signalGroups}=require('./preview/dist/fusion-lab/signal-rules.js');
const {createSignalLayout}=require('./layout.js');
const {drawSignalBoard}=require('./board.js');

function context(){
 const calls=[];
 const target={measureText:value=>({width:String(value).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}),
  fillText:(...args)=>calls.push(['text',String(args[0]),args[1],args[2],target.textAlign]),fill:()=>calls.push(['fill',target.fillStyle]),stroke:()=>calls.push(['stroke',target.strokeStyle,target.lineWidth]),drawImage:(...args)=>calls.push(['image',...args])};
 return {calls,ctx:new Proxy(target,{get:(object,key)=>object[key]??(()=>{}),set:(object,key,value)=>{object[key]=value;return true;}})};
}
function fixture(id='signal:01'){
 const game=createSignalGame(id);game.rules=game;
 const session=game.createSession();
 const layout=createSignalLayout({width:320,height:568,safeBottom:0,capsuleCenter:32});
 return {game,session,layout,assets:new Map()};
}

test('disconnected-card note finds safe space on either side without adding a hit area',()=>{
 const f=fixture(),copy='还没接上，拖卡贴边';
 f.layout=createSignalLayout({width:320,height:568,safeBottom:34});
 for(const [x,side] of [[-6,'right'],[7,'left']]){
  const {ctx,calls}=context(),state={...f.session.state,camera:{x:-8,y:-1},poses:{E:{x,y:12,r:0}}};
  const board=drawSignalBoard(ctx,{...f,session:{...f.session,state},ui:{placementNote:{id:'E',copy}}});
  const note=board.placementNote,r=note.rect,card=board.hits.find(hit=>hit.id==='E');
  assert.equal(note.side,side);
  assert.ok(r.x>=board.grid.x&&r.x+r.w<=board.grid.x+board.grid.w);
  assert.ok(r.y+r.h<board.paperInstruction.y-board.paperInstruction.size/2);
  assert.ok(side==='right'?r.x>=card.x+card.w:r.x+r.w<=card.x);
  assert.ok(calls.some(call=>call[0]==='text'&&call[1]===copy));
  assert.deepEqual(board.hits,drawSignalBoard(context().ctx,{...f,session:{...f.session,state},ui:{}}).hits);
 }
});

test('small tray paints three full cards and only the next clipped card',()=>{
 const {ctx,calls}=context(),f=fixture();
 const board=drawSignalBoard(ctx,{...f,ui:{}});
 assert.deepEqual(board.page,{page:0,pageCount:2,pageSize:3,ids:['E','F','G']});
 const loose=board.hits.filter(hit=>hit.type==='piece'&&!hit.placed);
 assert.deepEqual(loose.map(hit=>hit.id),['E','F','G','H']);
 const peek=loose.at(-1);
 assert.deepEqual(loose.map(hit=>hit.card.x+hit.card.w/2),[72,137,202,267],'peek shares the 65 px slot pitch');
 assert.equal(peek.w,15,'next card keeps a 15 px clipped peek');
 assert.equal(board.grid.w,280);
 assert.equal(board.grid.h,254);
 assert.equal(board.copper.length,6,'three legal preset seams have two clips each');
 assert.ok(calls.some(call=>call[0]==='fill'&&call[1]==='#a88c604d'),'grid dots recede behind symbols');
 assert.ok(calls.some(call=>call[0]==='stroke'&&call[1]==='#ffeac0'),'paper keeps a continuous inner highlight');
 assert.ok(!board.hits.some(hit=>['next','previous'].includes(hit.id)));
});

test('single-page candidate cards share the tray center with the title and caption',()=>{
 for(const [width,height,safeBottom]of [[320,568,34],[390,844,0]])for(const count of [1,2,3]){
  const f=fixture(),ids=Object.keys(f.game.level.deck),loose=ids.slice(-count);
  f.layout=createSignalLayout({width,height,safeBottom});
  const state={...f.session.state,poses:Object.fromEntries(ids.slice(0,-count).map((id,i)=>[id,{x:0,y:3*i,r:0}])),turns:{...f.session.state.turns,[loose[0]]:1}};
  const board=drawSignalBoard(context().ctx,{...f,session:{...f.session,state},ui:{}});
  const cards=board.hits.filter(hit=>hit.type==='piece'&&!hit.placed);
  assert.deepEqual(cards.map(card=>card.id),loose);
  assert.ok(cards.every(hit=>hit.w===hit.card.w));
  assert.equal((cards[0].x+cards.at(-1).x+cards.at(-1).w)/2,board.trayTab.textCenter.x);
  assert.equal(board.trayInstruction.x,board.trayTab.textCenter.x);
 }
});

test('tray instructions stay under the cards in ordinary editing, during teaching and after paging',()=>{
 const f=fixture();
 for(const [page,ui] of [[0,{}],[0,{noteOpen:true,guide:{id:'E'}}],[1,{}]]){
  f.session={...f.session,trayPage:page};
  const {ctx,calls}=context(),board=drawSignalBoard(ctx,{...f,ui});
  assert.equal(board.trayInstruction.copy,'向上拖卡，横滑切换');
  assert.equal(board.trayInstruction.x,160);
  assert.ok(calls.some(call=>call[0]==='text'&&call[1]===board.trayInstruction.copy));
  assert.ok(!calls.some(call=>call[0]==='text'&&['纸面','4/7'].includes(call[1])));
 }
 const wide=fixture();wide.layout=createSignalLayout({width:390,height:844});
 assert.equal(drawSignalBoard(context().ctx,{...wide,ui:{}}).trayInstruction.copy,'向上拖卡');
});

test('320, 390 and 430 trays use one centered riveted title tab',()=>{
 for(const [width,height]of [[320,568],[390,844],[430,932]]){
  const f=fixture();f.layout=createSignalLayout({width,height,safeBottom:0,capsuleCenter:42});
  const {ctx,calls}=context(),board=drawSignalBoard(ctx,{...f,ui:{}}),tab=board.trayTab;
  assert.ok(tab,`${width}: independent tab exists`);
  assert.equal(tab.x+tab.w/2,f.layout.tray.x+f.layout.tray.w/2);
  assert.equal(tab.textCenter.x,tab.x+tab.w/2);assert.equal(tab.textCenter.y,tab.y+tab.h/2);
  assert.equal(tab.rivets.length,2);assert.ok(tab.rivets.every(rivet=>rivet.y===tab.y+tab.h/2));
  assert.equal(board.trayRivets.length,4,'tray body keeps four corner rivets');
  const title=calls.find(call=>call[0]==='text'&&call[1]==='待选纸卡 · 5 张');
  assert.ok(title,`${width}: full dynamic title`);assert.equal(title[2],tab.textCenter.x);assert.equal(title[4],'center');
  if(width===320){assert.equal(tab.w,117);assert.equal(tab.h,16);assert.equal(tab.y,f.layout.tray.y-4);assert.deepEqual(board.page.ids,['E','F','G']);assert.equal(board.grid.u,16);}else{assert.deepEqual(board.page.ids,['E','F','G','H','I']);assert.equal(board.grid.u,24);}
 }
});

test('second page uses read-only dots and exposes the previous card without arrow controls',()=>{
 const {ctx}=context(),f=fixture();
 f.session=f.game.applyAction(f.session,{type:'signal-page',page:1,pageSize:3}).session;
 const board=drawSignalBoard(ctx,{...f,ui:{}});
 assert.deepEqual(board.page,{page:1,pageCount:2,pageSize:3,ids:['H','I']});
 const loose=board.hits.filter(hit=>hit.type==='piece'&&!hit.placed);
 assert.deepEqual(loose.map(hit=>hit.id),['G','H','I']);
 assert.deepEqual(loose.map(hit=>hit.card.x+hit.card.w/2),[28,93,158]);
 assert.equal(loose[0].w,15,'previous card keeps its clipped peek in the same column rhythm');
 assert.equal(board.dots.active,1);
 assert.equal(board.dots.count,2);
 assert.ok(!board.hits.some(hit=>hit.id?.includes('dot')||['next','previous'].includes(hit.id)));
});

test('a 34 px home indicator keeps complete cards and the persistent caption clear of stitches',()=>{
 const {ctx}=context(),f=fixture();f.layout=createSignalLayout({width:320,height:568,safeBottom:34,capsuleCenter:32,capsuleLeft:248});
 const board=drawSignalBoard(ctx,{...f,ui:{noteOpen:true,guide:{id:'E'}}}),card=board.hits.find(hit=>hit.type==='piece'&&hit.id==='E');
 assert.equal(card.h,card.card.h);assert.ok(card.y+card.h<=f.layout.tray.y+f.layout.tray.h);
 assert.equal(board.trayTab.w,117);assert.equal(board.trayTab.h,16);
 assert.ok(board.trayTab.y>=f.layout.paper.y+f.layout.paper.h,'safe-area title tab does not cover the fixed paper');
 for(const slot of board.cardSlots.filter(slot=>['E','F','G'].includes(slot.id)))assert.ok(slot.y+slot.h<=board.trayStitchY-2,`${slot.id}: slot keeps a visible margin above the bottom stitch`);
 assert.ok(board.trayInstruction.y-board.trayInstruction.size/2>=Math.max(...board.cardSlots.map(slot=>slot.y+slot.h)));
 assert.ok(board.trayInstruction.y+board.trayInstruction.size/2<board.trayStitchY);
 assert.ok(board.trayStitchY<=f.layout.tools.y,'tray stitching stays above the tool board');
});

test('paper caption stays behind cards and fixed across hint and placement states',()=>{
 const {ctx,calls}=context(),f=fixture(),board=drawSignalBoard(ctx,{...f,ui:{}});
 assert.deepEqual(board.paperInstruction,{copy:'拖空白处，移动纸面',x:160,y:346,size:9});
 const textIndex=copy=>calls.findIndex(call=>call[0]==='text'&&call[1]===copy);
 assert.ok(textIndex('拖空白处，移动纸面')>=0&&textIndex('拖空白处，移动纸面')<textIndex('A'));
 assert.equal(textIndex('三条接缝已匹配'),-1);
 assert.deepEqual(drawSignalBoard(context().ctx,{...f,ui:{noteOpen:true}}).paperInstruction,board.paperInstruction);
 const ghost=context();
 drawSignalBoard(ghost.ctx,{...f,ui:{signalPreview:{id:'E',x:0,y:12,r:0,valid:true}}});
 const ghostText=ghost.calls.filter(call=>call[0]==='text').map(call=>call[1]);
 assert.ok(ghostText.indexOf('拖空白处，移动纸面')<ghostText.indexOf('E'),'drop preview paints over the caption');
 assert.ok(!calls.some(call=>call[0]==='text'&&call[1]==='可拖动纸面'),'old top-left paper caption is removed');
 const candidate=board.hits.find(hit=>hit.type==='piece'&&hit.id==='E');
 assert.equal(candidate.card.label.align,'center');assert.equal(candidate.card.label.x,candidate.card.x+candidate.card.w/2);assert.equal(candidate.card.w,34);assert.ok(candidate.card.label.y>candidate.card.y+candidate.card.h-8,'candidate id sits below the symbols');
 f.session=f.game.applyAction(f.session,{type:'place',id:'E',x:0,y:12}).session;
 const after=drawSignalBoard(context().ctx,{...f,ui:{noteOpen:true,guide:{node:'five',id:'E'}}});
 assert.equal(after.copper.length,8);assert.deepEqual(after.paperInstruction,board.paperInstruction);
 const remaining=after.hits.filter(hit=>hit.type==='piece'&&!hit.placed);assert.deepEqual(remaining.map(hit=>hit.id),['F','G','H','I']);assert.deepEqual(remaining.slice(0,3).map(hit=>hit.card.x+hit.card.w/2),[72,137,202]);assert.equal(remaining.at(-1).w,15,'I keeps the same clipped peek after E is placed');
 const wide=fixture();wide.layout=createSignalLayout({width:390,height:844,safeBottom:0,capsuleCenter:42});
 const standard=drawSignalBoard(context().ctx,{...wide,ui:{}}),card=standard.hits.find(hit=>hit.type==='piece'&&hit.id==='E').card;
 assert.equal(standard.grid.u,24);assert.equal(card.w,58);assert.equal(card.h,86);assert.equal(card.label.align,'center');
});

test('S03 diagnostics preserve legal seam clips and produce both occupied-cell group outlines',()=>{
 const {ctx}=context(),f=fixture('signal:03');
 for(const action of f.game.level.counterexamples[0].actions)f.session=f.game.applyAction(f.session,action).session;
 const report=f.session.state.report,groups=signalGroups(report,Object.keys(f.session.state.poses));
 const board=drawSignalBoard(ctx,{...f,ui:{groups,focusGroup:1}});
 assert.equal(report.edges.filter(edge=>edge.ok).length,5);
 assert.equal(board.copper.length,10);
 assert.deepEqual(board.groupOutlines.map(group=>group.ids),groups);
 assert.ok(board.groupOutlines.every(group=>group.segments.length>0));
 assert.equal(board.readMarkers.length,0,'group feedback does not masquerade as a mismatched cell');
 assert.ok(board.groupLabels.every(({rect})=>rect.x>=f.layout.paper.x&&rect.y>=f.layout.paper.y&&rect.x+rect.w<=f.layout.paper.x+f.layout.paper.w&&rect.y+rect.h<=f.layout.paper.y+f.layout.paper.h),'group labels stay inside the clipped paper');
});

test('symbol mismatch marks the real contact cells with outlines, a cross and a truthful callout',()=>{
 const {ctx}=context(),f=fixture();
 for(const [id,x,y]of [['H',0,12],['E',6,12],['F',10,12]])f.session=f.game.applyAction(f.session,{type:'place',id,x,y}).session;
 f.session=f.game.applyAction(f.session,{type:'read'}).session;
 f.session={...f.session,state:{...f.session.state,camera:{x:-8,y:0}}};
 const feedback=f.game.rules.readFeedback(f.session.state.report),board=drawSignalBoard(ctx,{...f,ui:{}});
 assert.equal(feedback.contacts.length,1);assert.equal(board.readMarkers.length,1);
 const marker=board.readMarkers[0],contact=feedback.contacts[0];
 assert.equal(marker.kind,'mismatch');
 assert.deepEqual(marker.cells.map(cell=>({x:cell.gridX,y:cell.gridY})).sort((a,b)=>a.y-b.y),[{x:contact.a.x,y:contact.a.y},{x:contact.b.x,y:contact.b.y}].sort((a,b)=>a.y-b.y));
 assert.ok(marker.cells.every(cell=>cell.w===board.grid.u&&cell.h===board.grid.u),'each outline owns exactly one grid cell');
 assert.ok(marker.cross,'mismatch has a visible cross badge');
 assert.equal(marker.callout.copy,'第二格不同','the second contact is the actual mismatch');
 assert.ok(marker.callout.rect,'a leader label is drawn when paper space permits');
 assert.equal(board.copper.length,f.session.state.report.edges.filter(edge=>edge.ok).flatMap(edge=>edge.contacts).length,'all legal seam clips remain');
});

test('contact-length feedback stays distinct from symbol mismatch and overlap preview',()=>{
 const length=fixture();
 for(const [id,x,y]of [['A',10,0],['E',12,1],['H',14,0],['I',16,0]])length.session=length.game.applyAction(length.session,{type:'place',id,x,y}).session;
 length.session=length.game.applyAction(length.session,{type:'read'}).session;
 const board=drawSignalBoard(context().ctx,{...length,ui:{}});
 assert.equal(board.readMarkers.length,3);
 assert.ok(board.readMarkers.every(marker=>marker.kind==='length'&&marker.cross===null),'length marks contacts without a symbol-mismatch cross');
 assert.ok(!board.readMarkers.some(marker=>marker.callout?.copy==='第二格不同'));
 const overlap=fixture(),preview=drawSignalBoard(context().ctx,{...overlap,ui:{signalPreview:{id:'E',x:1,y:11,r:0,valid:false}}});
 assert.equal(preview.readMarkers.length,0,'an uncommitted overlap is not a reading diagnosis');
 assert.deepEqual(preview.previewConflicts,[{x:1,y:11}],'overlap still identifies its actual conflict cell');
});
