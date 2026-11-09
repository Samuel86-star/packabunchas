// Rule-verified design fixtures, not runtime input tests. Never reads/writes player saves.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from '../relay-campaign-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../transfer-campaign-data.js';
import {newAttempt,move,rotate,undo,turnCabin,holdCabin,cabinTurnStatus,validLayout,validCabinState,validPlacement,complete,occupied,orient,findHint,snapshot} from '../core.js';

const levels=[...LEVELS,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS];
const clone=x=>structuredClone(x);
function apply(l,a,[kind,id,pose]){
 switch(kind){
  case 'move':return move(l,a,id,pose);
  case 'rotate':return rotate(l,a,id);
  case 'turn':return turnCabin(l,a,id);
  case 'hold':return holdCabin(l,a,id);
  case 'undo':return undo(a,l);
  default:throw Error(`Unknown fixture action: ${kind}`);
 }
}
export async function reviewScenes(){
 const route=(await fs.readFile(new URL('../../docs/game-design/gameplay/phase-one-route.csv',import.meta.url),'utf8')).replaceAll('\\r\\n','\n').split(/\r?\n/).slice(1).filter(Boolean).map(r=>r.split(','));
 const global=id=>Number(route.find(r=>r[3]===`P${String(id).padStart(2,'0')}`)?.[0]);
 const records=[];
 const get=id=>{const l=levels.find(l=>l.id===id);assert(l,`Missing P${id}`);return l;};
 function replay(l,actions,allowFinalComplete=false){
  const a=newAttempt(l),prefixes=[];
  function check(step,action){
   assert(validLayout(l,a.placements),`P${l.id} prefix ${step} layout`);
   assert(validCabinState(l,a),`P${l.id} prefix ${step} cabins`);
   const terminal=complete(l,a.placements);
   assert(!terminal||(allowFinalComplete&&step===actions.length),`P${l.id} prefix ${step} crosses automatic completion`);
   for(const h of a.history){assert(validLayout(l,h.placements));assert(validCabinState(l,h));assert(!complete(l,h.placements),'History cannot contain a completed state');}
   prefixes.push({step,action:clone(action),layoutValid:true,cabinStateValid:true,complete:terminal,historyDepth:a.history.length,moves:a.moves,...snapshot(a)});
  }
  check(0,null);
  actions.forEach((action,i)=>{assert(!complete(l,a.placements),'Cannot act after completion');assert(apply(l,a,action),`P${l.id} rejected ${JSON.stringify(action)}`);check(i+1,action);});
  return {a,prefixes};
 }
 function capture(key,title,l,actions=[],extra={}){
  assert(!records.some(r=>r.key===key),`Duplicate ${key}`);
  const {a,prefixes}=replay(l,actions,key==='complete');
  const waiting=l.pieces.filter(p=>!p.locked&&!a.placements[p.id]);
  const slots=l.pieces.filter(p=>!p.locked).map((p,i)=>({id:p.id,page:Math.floor(i/3)+1,slot:i%3}));
  const placed=Object.fromEntries(l.pieces.filter(p=>a.placements[p.id]).map(p=>[p.id,occupied(p,a.placements[p.id])]));
  const validation={prefixes,allPrefixesValid:true,allPrefixesNonterminal:prefixes.every(p=>!p.complete),historyValid:true};
  if(extra.rejectedAction){const rejected=clone(a);assert.equal(apply(l,rejected,extra.rejectedAction),false,key);assert.deepEqual(rejected,a,`${key} rejection changed state/history`);validation.rejectionPreservesFullState=true;}
  if(extra.ghost){const g=extra.ghost;assert.equal(validPlacement(l,a.placements,g.id,g.pose),g.valid,key);extra={...extra,ghost:{...g,cells:occupied(l.pieces.find(p=>p.id===g.id),g.pose)}};}
  const record={key,title,localId:`P${String(l.id).padStart(2,'0')}`,globalNo:global(l.id),level:clone(l),state:clone(a),actions:clone(actions),placed,waiting:waiting.map(p=>({id:p.id,cells:orient(p.cells,a.rotations[p.id]),heavy:!!p.heavy,color:p.color})),slots,validation,...clone(extra)};
  assert(Number.isInteger(record.globalNo)&&record.globalNo>0);records.push(record);return record;
 }
 function preview(l,actions,index){
  const {a}=replay(l,actions),before=clone(a),result=clone(a);
  const status=cabinTurnStatus(l,result,index);assert(status.allowed);assert(turnCabin(l,result,index));
  assert(validLayout(l,result.placements));assert(validCabinState(l,result));assert(!complete(l,result.placements));assert.deepEqual(a,before);
  return {kind:'cabin',index,status,state:result,placed:Object.fromEntries(l.pieces.filter(p=>result.placements[p.id]).map(p=>[p.id,occupied(p,result.placements[p.id])])),sourceUnchanged:true,scope:'core projection only; pointer lifecycle is design, not a runtime test'};
 }
 let l=get(1);
 const first=[['move','A',{x:0,y:0,r:0}]];
 capture('pickup','拿起：未提交',l,[],{ghost:{id:'A',pose:{x:0,y:0,r:0},valid:true}});
 capture('placed','合法落下：1/2',l,first);
 capture('overlap','重叠：尝试被拒绝',l,first,{rejectedAction:['move','B',{x:0,y:0,r:0}],ghost:{id:'B',pose:{x:0,y:0,r:0},valid:false}});
 capture('outside','越界：原局面不变',l,first,{rejectedAction:['move','B',{x:1,y:1,r:0}],ghost:{id:'B',pose:{x:1,y:1,r:0},valid:false}});
 capture('complete','合法满载：2/2',l,[...first,['move','B',{x:0,y:1,r:0}]]);
 l=get(9);capture('fixture','设施阻挡：尝试被拒绝',l,[],{rejectedAction:['move','C',{x:3,y:0,r:0}],ghost:{id:'C',pose:{x:3,y:0,r:0},valid:false}});

 l=get(33);
 capture('heavy-pocket','P33 固定、普通与重型',l,[],{selectedId:'D',rejectedAction:['rotate','D'],rejection:{reason:'heavy',text:'请借船舱转向',id:'D'}});
 capture('fixed-reject','固定伙伴留在原位：拒绝单独拖动',l,[],{selectedId:'A',rejectedAction:['move','A',null],rejection:{reason:'fixed',text:'这位伙伴不能单独拖动，会随船舱移动',id:'A'}});
 const carry=[['move','E',{x:0,y:0,r:1}],['move','D',{x:2,y:0,r:2}]];
 const carryBefore=capture('carry-before','重型入舱；E在框外停靠',l,carry);
 const carryAfter=capture('carry-after','随舱转身；框外E保持',l,[...carry,['turn',0]]);
 assert.deepEqual(carryAfter.state.placements.E,carryBefore.state.placements.E);assert.equal(carryAfter.state.placements.D.r,3);

 // P36 teaches linked rotation only; lock controls first belong to P37 (clutch).
 l=get(36);assert(l.gears);assert(!l.clutch);
 for(const side of [0,1]){const attempt=newAttempt(l),before=clone(attempt);assert.equal(holdCabin(l,attempt,side),false);assert.deepEqual(attempt,before);}
 const linkedBefore=capture('linked-before','联动：未按下，仅转舱、无锁入口',l,[]);
 const linkedPreview=preview(l,[],0);
 capture('linked-preview','按住左舱角：左顺右逆结果预览',l,[],{preview:linkedPreview,branch:'press'});
 const linkedAfter=capture('linked-after','同触区松手：提交左顺右逆',l,[['turn',0]],{branch:'commit-from-linked-preview'});
 assert.deepEqual(linkedAfter.state,linkedPreview.state);assert.deepEqual(linkedAfter.state.cabinTurns,[1,3]);
 const linkedCancel=capture('linked-cancel','移出／取消：预览消失，原局面保持',l,[],{branch:'cancel-from-linked-preview',preview:null,uiContract:{cancelPreservesState:true,addsHistory:false,runtimeVerified:false}});
 assert.deepEqual(linkedCancel.state,linkedBefore.state);

 l=get(37);assert(l.clutch);
 const hintLock=capture('hint-lock','当前合法一步：锁住左舱',l,[],{hintTarget:{type:'hold',index:0,action:['hold',0],button:'hold-0',text:'锁住左舱',source:'authored legal action, verified by core',retainWhenCollapsed:true}});
 const heldBefore=capture('held-before','左舱固定',l,[['hold',0]]);
 assert.deepEqual(heldBefore.state.placements,hintLock.state.placements);
 const heldAfter=capture('held-after','右舱单转；左舱不动',l,[['hold',0],['turn',1]]);
 assert.deepEqual(heldAfter.state.placements.A,heldBefore.state.placements.A);
 const switched=capture('switch-hold','点右侧开锁：直接换为锁右',l,[['hold',0],['turn',1],['hold',1]]);assert.equal(switched.state.heldCabin,1);
 const released=capture('release-hold','再点右侧闭锁：解除并恢复联动',l,[['hold',0],['turn',1],['hold',1],['hold',1]]);assert.equal(released.state.heldCabin,null);
 assert.deepEqual(switched.state.placements,released.state.placements);

 l=get(31);const blockedActions=[['turn',0],['move','C',{x:0,y:0,r:0}]];
 const blocked=capture('blocked','C跨过铜框：请求转舱被拒绝',l,blockedActions,{blocked:['C'],rejectedAction:['turn',0],rejection:{reason:'cross-boundary',id:'C',cabinIndex:0,boundary:{axis:'x',value:1,from:0,to:1},text:'伙伴跨过舱框，先移开'}});
 assert.deepEqual(cabinTurnStatus(l,blocked.state).blocked,['C']);
 const unblockedActions=[...blockedActions,['move','C',null]];
 const unblocked=capture('unblocked','C回袋：原因消失，恢复可转',l,unblockedActions);assert(cabinTurnStatus(l,unblocked.state).allowed);assert.equal(unblocked.state.heldCabin,blocked.state.heldCabin);
 capture('unblocked-preview','恢复后按住舱角：合法结果预览',l,unblockedActions,{preview:preview(l,unblockedActions,0)});
 capture('four-pocket','四位待命：固定两页',get(35));
 capture('asymmetric','7×3非对称双转区',get(39));

 l=get(51);capture('heavy-dual','双重型与固定侧：初态',l);
 const systemActions=[['turn',1]];
 const current=capture('system-current','菜单／重开覆盖：保留已改变的P51局面',l,systemActions,{page:1,overlay:{menu:'design-only',restart:'design-only',returnContext:'packing'}});
 assert.notDeepEqual(current.state.placements,newAttempt(l).placements);
 const cancel=capture('restart-cancel','取消重开：回到同一已提交局面',l,systemActions,{page:1,uiContract:{cancelPreservesState:true,addsHistory:false,runtimeVerified:false}});assert.deepEqual(cancel.state,current.state);assert.deepEqual(cancel.slots,current.slots);
 capture('system-invalid-drop','未保存警告与一次误放共存',l,systemActions,{page:1,selectedId:'G',rejectedAction:['move','G',{x:0,y:0,r:0}],ghost:{id:'G',pose:{x:0,y:0,r:0},valid:false},rejection:{reason:'occupied',text:'这里已有伙伴'},saveStatus:{state:'unsaved',text:'暂未保存，可继续操作',designOnly:true}});

 l=get(5);
 const ab=[['move','A',l.solution.A],['move','B',l.solution.B]];
 // Separate starts: A never links directly to B. Neither branch reaches 4/4.
 const empty=capture('empty-page','A．当前第1页空，D在第2页',l,[...ab,['move','C',l.solution.C]],{page:1,sequence:'p05-page-empty',notice:'第2页还有1位'});
 const beforeReturnActions=[...ab,['move','D',l.solution.D]];
 const beforeReturn=capture('return-before','B．跨页回袋前：A、B、D在舱内',l,beforeReturnActions,{page:1,sequence:'p05-return-undo'});
 const returnActions=[...beforeReturnActions,['move','D',null]];
 const returned=capture('return-page','C．珊瑚色伙伴回第2页，保持第1页',l,returnActions,{page:1,sequence:'p05-return-undo',notice:'珊瑚色伙伴已回到第2页'});
 const restored=capture('undo-return','D．撤销回袋：恢复3/4，C仍在原槽',l,[...returnActions,['undo']],{page:1,sequence:'p05-return-undo',notice:'珊瑚色伙伴已恢复船内位置'});
 assert.deepEqual(snapshot(restored.state),snapshot(beforeReturn.state));assert.deepEqual(restored.state.history,beforeReturn.state.history);
 assert.deepEqual([empty,beforeReturn,returned,restored].map(r=>Object.keys(r.placed).length),[3,3,2,3]);
 assert.deepEqual([empty,beforeReturn,returned,restored].map(r=>r.waiting.map(p=>p.id)),[['D'],['C'],['C','D'],['C']]);
 for(const r of [empty,beforeReturn,returned,restored]){assert(r.validation.allPrefixesNonterminal);assert.deepEqual(r.slots,empty.slots);}

 const collisionPose={x:0,y:0,r:1};
 const rotationBlocked=capture('rotation-blocked','普通A旋转冲突：B占住拟落点',l,ab,{selectedId:'A',rejectedAction:['rotate','A'],ghost:{id:'A',pose:collisionPose,valid:false},rejection:{reason:'occupied',id:'A',blockerId:'B',conflictCells:[[2,0]],text:'转向后的格子被占用，先让位'},rotationEntrances:['near-partner','bottom-tool']});
 const targetCells=occupied(l.pieces.find(p=>p.id==='A'),collisionPose);
 assert.deepEqual(targetCells.filter(c=>rotationBlocked.placed.B.some(d=>c.join(',')===d.join(','))),[[2,0]]);
 const removeBlocker=[...ab,['move','B',null]];
 capture('rotation-unblocked','B回袋：同一A的两个旋转入口恢复',l,removeBlocker,{selectedId:'A',ghost:{id:'A',pose:collisionPose,valid:true},rotationEntrances:['near-partner','bottom-tool']});
 const rotated=capture('rotation-after','旋转成功：A成为新朝向',l,[...removeBlocker,['rotate','A']],{selectedId:'A',rotationEntrances:['near-partner','bottom-tool']});assert.deepEqual(rotated.state.placements.A,collisionPose);

 const hintActions=[...ab,['rotate','C']];
 const {a:hintState}=replay(l,hintActions),hint=findHint(l,hintState.placements,{deadline:0});
 assert.equal(hint.status,'ready');assert.equal(hint.type,'place');assert.equal(hint.id,'C');assert(validPlacement(l,hintState.placements,hint.id,hint.pose));
 capture('hint-placement','真实提示：紫色伙伴＋当前合法落点',l,hintActions,{selectedId:hint.id,ghost:{id:hint.id,pose:hint.pose,valid:true},hintTarget:{...hint,action:['move',hint.id,hint.pose],cells:occupied(l.pieces.find(p=>p.id===hint.id),hint.pose),source:'core.findHint',retainWhenCollapsed:true,clearOnStateChange:true}});
 return {kind:'rule-verified-design-fixtures',deviceRun:false,runtimeInputVerified:false,source:'demo/tests/packing-review-scenes.mjs',count:records.length,records};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const data=await reviewScenes();const out=new URL('../../assets/art/reference/packing-sample/review-supplement/scene-data.json',import.meta.url);
 await fs.writeFile(out,JSON.stringify(data,null,2)+'\n');console.log(`Verified ${data.count} design states; no game save touched.`);
}
