import test from 'node:test';
import assert from 'node:assert/strict';
import {RELAY_CAMPAIGN_LEVELS as levels} from '../relay-campaign-data.js';
import {newAttempt,complete,cabinTurnStatus,holdCabin,turnCabin} from '../core.js';
import {nextLinkedHint,applyLinkedStep,describeLinkedHint,restoreLinkedHint} from '../linked-hint.js';
import {paintLinkedHint} from '../linked-hint-ui.js';
import {linkedLayout,linkedMessage} from '../linked-ui.js';
import {linkedGuide} from '../linked-guide.js';
import {linkedFeel} from '../linked-feel.js';

function at(id,n){const level=levels.find(l=>l.id===id),a=newAttempt(level);for(let i=0;i<n;i++)assert(applyLinkedStep(level,a,nextLinkedHint(level,a)));a.hint=nextLinkedHint(level,a);return {level,a};}
function ink(ui){
 const v={scale:320/390,logicalHeight:585},g=linkedLayout(ui.level,ui.a,v),origins=[],labels=[],colors=[];
 const context=new Proxy({},{get:(_,k)=>(...args)=>{if(k==='translate')origins.push(args);},set:(_,k,value)=>{if(k==='strokeStyle')colors.push(value);return true;}});
 paintLinkedHint({context,rect(){},text:s=>labels.push(s)},{geometry:g,...ui},v);
 return {origins,labels,colors,g};
}
test('transfer and staggered loading cues name the current destination without changing the hint route',()=>{
 for(const [id,n,pattern]of [[48,0,/先拖①上左舱②/],[48,1,/再拖①上左舱②/],[48,3,/换舱：①左舱 → 右舱②/],[50,2,/先拖①上右舱②/],[50,4,/再拖①上左舱②/]]){
  const {level,a}=at(id,n),before=structuredClone(a);assert.match(a.hint.text,pattern);assert.match(linkedMessage({level,a}),pattern);assert.deepEqual(restoreLinkedHint(level,a,a.hint),a.hint);assert.deepEqual(a,before);
  const marks=ink({level,a});assert.equal(marks.labels.filter(t=>t==='①').length,1);assert(marks.labels.includes('②'));
 }
 const {level,a}=at(48,3);assert.match(linkedMessage({level,a,drag:{id:'F'}}),/这一步要拖动①/);
 assert.equal(linkedMessage({level,a,drag:{id:'D'},preview:{id:'D',valid:true,pose:a.hint.pose}}),'✓ 已对齐，松手放下');
});
test('turn help outlines only real heavy riders and chooses one correct corner, including held-side swaps',()=>{
 for(const [id,n,count,button]of [[48,2,2,'turn-cabin'],[50,1,0,'turn-cabin'],[50,3,1,'turn-cabin-1'],[50,5,2,'turn-cabin-1']]){
  const {level,a}=at(id,n),marks=ink({level,a}),riders=level.pieces.filter(p=>p.heavy&&cabinTurnStatus(level,a,a.hint.index).carried.includes(p.id));
  assert.equal(a.hint.button,button);assert.equal(riders.length,count);assert.equal(marks.origins.length,count);assert.deepEqual(marks.labels,[],'no drag numbers on turn riders');
  assert.deepEqual(marks.origins,riders.map(p=>{const view=marks.g.pieces.find(q=>q.id===p.id).view;return [view.x,view.y];}));
  if(count)assert.match(a.hint.text,count===1?/先带一位转/:/两位一起转/);
  assert.deepEqual(ink({level,a,cabinMotion:{}}).origins,[]);
  assert.deepEqual(ink({level,a,drag:{id:'D'}}).origins,[]);
 }
 const {level,a}=at(47,3);holdCabin(level,a,1);
 // Hint presentation follows the actual hold, never an authored instruction.
 a.hint={status:'ready',type:'turn',index:0,...describeLinkedHint(level,a,{type:'turn',index:0})};
 const expected=cabinTurnStatus(level,a,0).carried.filter(id=>level.pieces.find(p=>p.id===id).heavy);
 assert.equal(ink({level,a}).origins.length,expected.length);
});
test('the introductory duet marks both riders without a hint and stops once taught',()=>{
 const level=levels.find(l=>l.id===42),a=newAttempt(level),guide=linkedGuide(level,a,{});
 assert.equal(ink({level,a,guide}).origins.length,2);turnCabin(level,a,0);
 assert.deepEqual(ink({level,a,guide:linkedGuide(level,a,{})}).origins,[]);
});
test('requested help suppresses lingering celebration rings that otherwise compete with the drag target',()=>{
 const {level,a}=at(48,3),ui={level,a,mode:'play',save:{},time:600,resonance:{at:560,impact:{heavies:['D','F'],groups:[]}}};
 const calls=[],context=new Proxy({},{get:(_,k)=>(...args)=>calls.push(k),set:()=>true});
 linkedFeel.paint(context,ui,{x:0,y:0,u:32});assert.deepEqual(calls,[]);assert.equal(linkedFeel.cue(ui),undefined);
});
test('all ten live hint chains retain concise actionable messages and complete without stale cues',()=>{
 for(const level of levels){const a=newAttempt(level);for(let i=0;i<30&&!complete(level,a.placements);i++){
  a.hint=nextLinkedHint(level,a);assert.equal(a.hint.status,'ready');const text=linkedMessage({level,a}).replace(/^下一步：/,'');assert(text.length<=19,`${level.id}: ${text}`);
  const old=a.hint;assert(applyLinkedStep(level,a,old));assert.equal(restoreLinkedHint(level,a,old),null);a.hint=null;
 }assert(complete(level,a.placements));}
});
