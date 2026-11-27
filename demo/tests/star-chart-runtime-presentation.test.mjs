import test from 'node:test';
import assert from 'node:assert/strict';
import {getStarChartLevel} from '../star-chart-puzzle/levels.js';
import {createStarChartSession} from '../star-chart-puzzle/session.js';
import {pieceCommands,drawPiece,pieceBounds} from '../star-chart-puzzle/pieces.js';
import {render} from '../star-chart-puzzle/presentation.js';

function memory(){const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};}
function fixture(id='J04',host=null){return createStarChartSession({level:getStarChartLevel(id),storage:memory(),key:`presentation.${id}`,host});}
function context(){
 const calls=[];
 const base={calls,measureText(value){const width=[...String(value)].reduce((n,char)=>n+(char.codePointAt(0)>255?10:5),0);return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:10,actualBoundingBoxDescent:2};}};
 return new Proxy(base,{get(target,key){if(key in target)return target[key];if(key==='canvas')return {};return (...args)=>{calls.push([key,...args]);};},set(target,key,value){target[key]=value;return true;}});
}
function images(){return new Proxy(new Map([['fontFamily','jigsaw-journal'],['countFontFamily','jigsaw-count']]),{get(target,key){if(key==='get')return id=>target.get(id)??{id,width:id.startsWith('net-')?1086:256,height:id.startsWith('net-')?1448:256};return target[key];}});}
function draw(session,width=320,height=568,ui={}){
 const safeBottom=width===320?34:0,frame={width,height,safeBottom,capsuleCenter:width===320?22:41,capsuleLeft:width===320?231:301,pixelRatio:1};
 const c=context(),out=render(c,frame,session.level,session.snapshot(),{pressed:null,drag:null,...ui},images());return {c,out};
}
function place(session,id){const level=session.level,p=level.pieces.find(item=>item.id===id);session.dispatch({type:'lift',id});assert.equal(session.dropDrag({x:(p.col+.5)*70,y:(p.row+.5)*70},{x:0,y:0,width:level.cols*70,height:level.rows*70}).ok,true);}

test('piece paths use real complementary edges and rotate art with the same transform',()=>{
 for(const id of ['J01','J04','J07','J21'])for(const piece of getStarChartLevel(id).pieces){
  const path=pieceCommands(piece,70);assert.equal(path[0][0],'moveTo');assert.equal(path.at(-1)[0],'closePath');assert.ok(path.some(command=>command[0]==='bezierCurveTo')||Object.values(piece.edges).every(edge=>edge===0));
  const bounds=pieceBounds(piece,70,0);assert.ok(bounds.w>=70&&bounds.h>=70);assert.ok(bounds.w<=70*1.46&&bounds.h<=70*1.46);
 }
 const c=context(),level=getStarChartLevel('J04'),piece=level.pieces.find(item=>item.id==='J04-r2c1'),image={width:1086,height:1448};drawPiece(c,image,level,piece,100,100,70,3);
 assert.ok(c.calls.some(call=>call[0]==='rotate'&&Math.abs(call[1]-Math.PI*1.5)<1e-8));assert.ok(c.calls.some(call=>call[0]==='drawImage'&&call[1]===image&&call[2]===-piece.col*70&&call[3]===-piece.row*70));
});

test('opening paints approved layered structures, dynamic count and three tools at both sizes',()=>{
 for(const [width,height]of [[320,568],[390,844]]){
  const session=fixture(),{c,out}=draw(session,width,height);
  assert.deepEqual(out.parts.boardLayers,['board-shadow','board-warm-paper','board-copper-rim']);assert.deepEqual(out.parts.trayLayers,['leather-base','tray-paper-inlay']);assert.equal(out.parts.trayRivets.length,6);assert.equal(out.parts.plaqueCopy,'待拼6片');
  assert.deepEqual(out.parts.tools.map(tool=>tool.id),['rotate','undo','hint']);assert.deepEqual(out.parts.tools.map(tool=>tool.icon),['tool-rotate','tool-undo','tool-hint']);assert.equal(out.parts.tools[0].state,'disabled');assert.equal(out.parts.tools[1].state,'disabled');assert.equal(out.parts.tools[2].state,'normal');
  for(const id of ['back','menu','reference','tray-swipe','piece-J04-r2c1','piece-J04-r3c1','piece-J04-r2c0','rotate','undo','hint'])assert.ok(out.hits.some(hit=>hit.id===id),id);
  assert.ok(out.textMetrics.some(item=>item.text==='6/12'&&item.kind==='count'&&item.family==='jigsaw-count'));assert.equal(out.parts.copperAperture,true);assert.equal(out.parts.boardRimScale,.3);assert.equal(out.parts.boardRimOuterInset,6);assert.equal(out.textIssues.length,0);assert.equal(out.view.count,6);
 }
});

test('selection, drag and undo use warm selection and one neutral placeholder without count leaks',()=>{
 const session=fixture();session.dispatch({type:'select',id:'J04-r2c1'});let {out}=draw(session);assert.equal(out.parts.tools[0].state,'normal');assert.equal(out.drawnPieces.find(piece=>piece.id==='J04-r2c1'&&piece.zone==='tray').selected,true);
 session.dispatch({type:'lift',id:'J04-r2c1'});({out}=draw(session,320,568,{drag:{id:'J04-r2c1',center:{x:125,y:248}}}));assert.equal(out.parts.dragTone,'neutral');assert.equal(out.view.count,6);assert.ok(out.drawnPieces.some(piece=>piece.id==='J04-r2c1'&&piece.zone==='placeholder'));assert.ok(out.drawnPieces.some(piece=>piece.id==='J04-r2c1'&&piece.zone==='drag'));
 place(session,'J04-r2c1');({out}=draw(session));assert.equal(out.view.count,7);assert.equal(out.parts.plaqueCopy,'待拼5片');assert.equal(out.parts.tools[1].state,'normal');
 session.dispatch({type:'undo'});({out}=draw(session));assert.equal(out.view.count,6);assert.equal(out.state.selected,'J04-r2c1');
});

test('J21 page dots reflect seven pages and final two pieces occupy the first two fixed slots',()=>{
 const session=fixture('J21');let {out}=draw(session);assert.equal(out.parts.pageDots.length,7);assert.equal(out.parts.pageDots.filter(dot=>dot.active).length,1);assert.equal(out.hits.some(hit=>hit.id.startsWith('page-dot')),false);assert.equal(out.hits.some(hit=>hit.id==='page-next'),false);
 session.dispatch({type:'page',page:7});({out}=draw(session));assert.deepEqual(out.drawnPieces.filter(piece=>piece.zone==='tray').map(piece=>[piece.id,piece.slot]),[['J21-r3c1',0],['J21-r3c2',1]]);assert.equal(out.parts.pageDots.at(-1).active,true);
});

test('J07 first teaching uses its authored rotation copy',()=>{const session=fixture('J07'),{out}=draw(session);assert.ok(out.textMetrics.some(item=>item.text.startsWith('选中再转 |')));assert.ok(out.textMetrics.some(item=>item.text==='选中后顺转90°；放好后固定。'));assert.equal(out.textMetrics.some(item=>item.text==='看画再拼'),false);});

test('J01 top teaching and hints never reveal before active display, then share one real 0 degree sample and target',()=>{
 const session=fixture('J01');let {out}=draw(session);assert.equal(out.parts.topKind,'teaching');assert.ok(out.hits.some(hit=>hit.id==='teaching-skip'));assert.equal(out.view.count,3);
 for(const [w,h]of [[320,568],[390,844]]){const {out:teaching}=draw(session,w,h),skip=teaching.hits.find(hit=>hit.id==='teaching-skip'),copy=teaching.textMetrics.find(item=>item.text===teaching.view.teachingCopy.text);assert.ok(copy.rect.x+copy.rect.w<=skip.x-8,'Teaching copy reserves its skip button');}
 session.dispatch({type:'teaching-hide',skip:true});session.dispatch({type:'hint'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-next'});({out}=draw(session));assert.equal(out.parts.topKind,'hint');assert.equal(out.parts.hintSample,null);assert.equal(out.parts.answerSlot,null);assert.ok(out.hits.some(hit=>hit.id==='hint-reveal'));
 session.dispatch({type:'hint-reveal'});({out}=draw(session));assert.equal(out.parts.hintSample.id,'J01-r0c1');assert.equal(out.parts.hintSample.turn,0);assert.deepEqual(out.parts.answerSlot,{row:0,col:1});assert.equal(out.hits.some(hit=>hit.id==='hint-reveal'),false);assert.equal(out.view.count,3);
});

test('reference, menu and five-page guide replace input and retain required exits',()=>{
 const session=fixture();session.dispatch({type:'open',overlay:'reference'});let {out}=draw(session);assert.equal(out.parts.referenceImage,'net-j04');assert.ok(out.hits.some(hit=>hit.id==='close'));assert.equal(out.hits.some(hit=>hit.id==='rotate'),false);assert.equal(out.parts.referenceFree,true);
 session.dispatch({type:'close'});session.dispatch({type:'open',overlay:'menu'});({out}=draw(session));assert.deepEqual(out.parts.switches.map(item=>item.value),[true,true,false]);for(const id of ['preference-music','preference-sound','preference-reducedMotion','guide','restart','continue'])assert.ok(out.hits.some(hit=>hit.id===id),id);
 session.dispatch({type:'open',overlay:'guide'});for(let page=1;page<=5;page++){session.dispatch({type:'guide-page',page});({out}=draw(session));assert.equal(out.parts.guideImage,`guide-0${page}-320`);assert.equal(out.parts.guideDots.filter(dot=>dot.active).length,1);assert.equal(out.parts.pageLabel,`${page}/5`);assert.ok(out.hits.some(hit=>hit.id==='close'));assert.equal(out.hits.some(hit=>hit.id==='piece-J04-r2c1'),false);}
});

test('restart and write-failure copy stays inside the top paper at both sizes',()=>{
 for(const [width,height]of [[320,568],[390,844]]){
  const session=fixture();session.dispatch({type:'restart'});let {out}=draw(session,width,height);for(const text of ['已重开','撤销可回上局']){const metric=out.textMetrics.find(item=>item.text===text);assert.ok(metric);assert.ok(metric.bounds.top>=out.layout.target.y&&metric.bounds.bottom<=out.layout.target.y+out.layout.target.h,`${width}: ${text}`);}
  session.dispatch({type:'save-failed'});({out}=draw(session,width,height));for(const text of ['保存失败','新局仍可继续']){const metric=out.textMetrics.find(item=>item.text===text);assert.ok(metric);assert.ok(metric.bounds.top>=out.layout.target.y&&metric.bounds.bottom<=out.layout.target.y+out.layout.target.h,`${width}: ${text}`);assert.ok(metric.bounds.right<=out.layout.saveFailure.retry.x-8);}
 }
});

test('completion removes editing, separates pending receipt and provides a real confirmed exit',()=>{
 let mode='pending';const host={write(record){return {status:mode,attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};const session=fixture('J04',host);for(const id of session.level.trayOrder)place(session,id);let {out}=draw(session);assert.equal(out.view.count,12);assert.equal(out.parts.completeImage,'net-j04');assert.equal(out.hits.some(hit=>hit.id==='tray-swipe'),false);assert.equal(out.hits.some(hit=>hit.id==='rotate'),false);assert.ok(out.hits.some(hit=>hit.id==='skip-animation'));
 session.dispatch({type:'save-unknown'});session.dispatch({type:'skip-animation'});({out}=draw(session));assert.equal(out.parts.receiptTitle,'结果待确认');assert.ok(out.hits.some(hit=>hit.id==='leave'));
 mode='confirmed';session.dispatch({type:'retry'});({out}=draw(session));assert.equal(out.parts.receiptTitle,'成果已确认');assert.equal(out.parts.receiptCopy,'第一张航图 · 已拼合 12/12');assert.ok(out.hits.some(hit=>hit.id==='leave'));assert.ok(out.layout.completion.primary.y+out.layout.completion.primary.h<=out.layout.safeLine);
});
