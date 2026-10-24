import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RELAY_CAMPAIGN_LEVELS as levels} from '../relay-campaign-data.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {RELAY_CAMPAIGN as preview} from '../relay-campaign.js';
import {newAttempt,complete,validLayout,validCabinState,cabinTurnStatus,turnCabin,holdCabin,move,undo,orient} from '../core.js';
import {planLinked,nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {freshSave,decodeSave,continuationLevel} from '../storage.js';
import {familyPose} from '../crew-family-materials.js';
import {linkedFeel} from '../linked-feel.js';
const candidates=JSON.parse(readFileSync(new URL('../../docs/secondary-development/levels-41-50/candidates.json',import.meta.url))).candidates;
function finish(l,a){
 const seen=new Set();
 while(!complete(l,a.placements)&&seen.size<50){
  const before=structuredClone(a),h=nextLinkedHint(l,a);assert.deepEqual(a,before,'requesting a hint never moves crew');assert.equal(h.status,'ready',`L${l.id}`);assert(!seen.has(h.position),'no hint loops');seen.add(h.position);
  if(h.type==='place'&&l.pieces.find(p=>p.id===h.id).heavy)assert.equal(h.pose.r,a.rotations[h.id]);
  assert(applyLinkedStep(l,a,h));assert(validLayout(l,a.placements));assert(validCabinState(l,a));
 }
 assert(complete(l,a.placements),`L${l.id} finishes`);
}
test('chapter five stays scoped to ten authored layouts inside the six-chapter release catalog',()=>{
 assert.equal(catalog.levels.length,60);assert.equal(catalog.chapters.length,6);assert.deepEqual(levels.map(l=>l.id),Array.from({length:10},(_,i)=>41+i));
 assert.deepEqual(catalog.levels.slice(40,50),levels);assert.deepEqual(catalog.chapters.at(-1),{id:6,name:'晨光星',location:'换班空间站',start:51,end:60,availableEnd:60,postcardAvailable:true,postcardArt:'postcard-dawn',milestones:[53,55,58,60],caption:['换班的晨光亮起，','我们仍在彼此身旁。']});
 for(const l of levels){
  assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));assert.equal(l.pieces.filter(p=>p.heavy).length,l.id===41?1:2);
  for(const p of l.pieces)for(let r=0;r<4;r++)assert(familyPose(p,orient(p.cells,r)),`L${l.id} ${p.id} r${r} material`);
  const a=newAttempt(l);assert(validLayout(l,a.placements));assert(validCabinState(l,a));assert(!complete(l,a.placements));
  for(const step of candidates.find(c=>c.id===l.id).referenceSteps){assert(applyLinkedStep(l,a,step));assert(validCabinState(l,a));assert(validLayout(l,a.placements));}
  assert(complete(l,a.placements));finish(l,newAttempt(l));
 }
});
test('joint search recovers after wrong turns, holds, misplaced heavy crew and undo',()=>{
 let seed=41050;const random=n=>{seed=(seed*1664525+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
 for(const l of levels)for(let sample=0;sample<4;sample++){
  const a=newAttempt(l),crew=l.pieces.filter(p=>!p.locked);
  for(let k=0;k<12;k++){
   const p=crew[random(crew.length)],op=random(5);
   if(op===0)turnCabin(l,a,random(2));else if(op===1&&l.clutch)holdCabin(l,a,random(2));else if(op===2)undo(a,l);
   else move(l,a,p.id,op===3?null:{x:random(l.width),y:random(l.height),r:p.heavy?a.rotations[p.id]:random(4)});
  }
  const plan=planLinked(l,a);assert.equal(plan.status,'ready',`L${l.id}, sample ${sample}`);
  for(const step of plan.steps)assert(applyLinkedStep(l,a,step));assert(complete(l,a.placements));
 }
});
test('the chapter delivers actual shared rides, transfer and staggered loading, with a short midpoint',()=>{
 const byId=id=>candidates.find(c=>c.id===id);
 for(const id of [41,47])assert.equal(byId(id).evidence.withoutHolding,'unavailable');
 for(const id of [42,43,44,45,47,48,49,50])assert(byId(id).evidence.heavyTurns.some(t=>t.groups.flatMap(g=>g.heavy).length===2));
 for(const id of [44,47,48])assert(byId(id).evidence.heavyTurns.some(t=>t.groups.some(g=>g.heavy.length===2)));
 assert(byId(48).evidence.transfers.includes('D'));
 assert.deepEqual(byId(50).evidence.heavyTurns.map(t=>t.groups.flatMap(g=>g.heavy).sort()),[[],['A'],['A','D']]);
 assert.equal(byId(45).referenceSteps.length,2);assert.equal(byId(50).referenceSteps.length,8);
 for(const id of [46,50])assert.equal(byId(id).referenceSteps[0].type,'remove');
});
test('two-heavy turns highlight both actual riders and count the six-person finale accurately',()=>{
 const l=levels[1],a=newAttempt(l),status=cabinTurnStatus(l,a,0),impact=linkedFeel.turn(l,status);
 assert.deepEqual(impact.heavies.sort(),['D','F']);assert.match(linkedFeel.cue({level:l,a,save:{},mode:'play',resonance:{impact},cabinMotion:{}}),/两位/);
 assert.equal(catalog.guide(l,a,freshSave(catalog)).button,'turn-cabin');assert(turnCabin(l,a));assert.equal(catalog.guide(l,a,freshSave(catalog)).stage,'done');
 const calls=[],ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});
 linkedFeel.overlay(ctx,{level:levels.at(-1),a:newAttempt(levels.at(-1)),save:{},mode:'launch',launchTime:100,reduced:false},{y:300,h:108});
 assert(calls.some(c=>c[0]==='fillText'&&c[1]==='6 / 6 · 全员到齐'));assert.equal(calls.filter(c=>c[0]==='fillRect').length,24);
});
test('the 40-level ledger continues at 41 and dual-heavy states, undo and hints survive reload',()=>{
 const save=freshSave(catalog);for(let id=1;id<=40;id++){save.cleared[id]=true;save.independent[id]=true;}save.hintUsed['33:1']=true;save.learned={turn:true,heavy:true,hold:true};
 const restored=decodeSave(JSON.stringify(save),catalog);assert.equal(restored.recovered,false);assert.deepEqual(restored.save,save);assert.equal(continuationLevel(restored.save,catalog),41);
 for(const l of levels){
  const s=freshSave(catalog);s.cleared=Object.fromEntries(catalog.levels.filter(p=>p.id<l.id).map(p=>[p.id,true]));const a=newAttempt(l);
  for(const step of candidates.find(c=>c.id===l.id).referenceSteps.slice(0,3))assert(applyLinkedStep(l,a,step));
  if(complete(l,a.placements))continue;
  a.hint=nextLinkedHint(l,a);a.assisted=true;s.current=a;s.hintUsed[`${l.id}:1`]=true;
  const decoded=decodeSave(JSON.stringify(s),catalog);assert.equal(decoded.recovered,false);assert.deepEqual(decoded.save.current,a);assert(undo(decoded.save.current,l));finish(l,decoded.save.current);
 }
 assert.notEqual(preview.saveKey,catalog.saveKey);assert.equal(preview.levels[0].id,41);assert.equal(preview.levels.at(-1).id,50);
});

test('the small-screen return marker stays between the machine nameplates, above crew',async()=>{
 const {linkedLayout}=await import('../linked-ui.js'),{paintLinkedHint}=await import('../linked-hint-ui.js');
 const level=levels.at(-1),a=newAttempt(level);a.hint=nextLinkedHint(level,a);assert.equal(a.hint.type,'remove');
 for(const [width,height]of [[320,480],[320,568],[390,844]]){
  const v={scale:width/390,logicalHeight:height/(width/390)},geometry=linkedLayout(level,a,v),rects=[];
  const context=new Proxy({},{get:()=>()=>{},set:()=>true});
  paintLinkedHint({context,rect:(...args)=>rects.push(args),text(){}},{level,a,geometry},v);
  const [x,y,w,h]=rects.at(-1),t=geometry.trayBounds,s=v.scale;
  assert.equal(w*s,19);assert.equal(h*s,19);assert(x>t.x+102/s);assert(x+w<t.x+t.w-115/s);assert(y+h<geometry.trayInterior.y);
 }
});
