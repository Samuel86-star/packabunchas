import {initialState,applyAction,projectState,remaining,pagePieces} from '../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import {nearestSlot} from '../phase-one/jigsaw.js';
import {initialHintLedger,hintKey,hintRequirement,applyHintEvent,hintTarget,hintLevel} from '../../assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs';

const clone=value=>structuredClone(value);
const json=value=>JSON.stringify(value);
const COMPLETE_PHASES=new Set(['completing','complete']);
const SAVE_SCHEMA=1;

function boardSnapshot(state){
 return {placed:[...state.placed],turns:{...state.turns},page:state.page,selected:state.selected,history:state.history.map(item=>({placed:[...item.placed],turns:{...item.turns},page:item.page,selected:item.selected,history:[]}))};
}
function pageCount(level,placed){return Math.max(1,Math.ceil((level.pieces.length-placed.length)/3));}
function validSnapshot(level,value,allowHistory=true){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 if(json(Object.keys(value).sort())!==json(['history','page','placed','selected','turns']))return false;
 if(!Array.isArray(value.placed)||!value.turns||typeof value.turns!=='object'||!Array.isArray(value.history))return false;
 if(!allowHistory&&value.history.length)return false;
 const ids=level.pieces.map(piece=>piece.id),known=new Set(ids);
 if(new Set(value.placed).size!==value.placed.length||value.placed.some(id=>!known.has(id)))return false;
 if(level.preset.some(id=>!value.placed.includes(id)))return false;
 if(json(Object.keys(value.turns).sort())!==json([...ids].sort()))return false;
 for(const piece of level.pieces){
  const turn=value.turns[piece.id];if(!Number.isInteger(turn)||turn<0||turn>3)return false;
  if(value.placed.includes(piece.id)&&turn!==0)return false;
 }
 const count=pageCount(level,value.placed);
 if(!Number.isInteger(value.page)||value.page<1||value.page>count)return false;
 if(value.selected!==null){
  if(typeof value.selected!=='string'||value.placed.includes(value.selected))return false;
  const candidates=level.trayOrder.filter(id=>!value.placed.includes(id));
  if(!candidates.slice((value.page-1)*3,value.page*3).includes(value.selected))return false;
 }
 // An undo entry stores a board position, with its history kept on the parent save.
 if(!allowHistory)return true;
 if(value.history.length!==value.placed.length-level.preset.length)return false;
 const chain=[...value.history,value];
 for(let index=0;index<value.history.length;index++){
  const before=chain[index],after=chain[index+1];
  if(!validSnapshot(level,before,false))return false;
  if(index===0&&level.pieces.some(piece=>before.placed.includes(piece.id)!==level.preset.includes(piece.id)))return false;
  const added=level.pieces.filter(piece=>!before.placed.includes(piece.id)&&after.placed.includes(piece.id));
  if(added.length!==1||before.turns[added[0].id]!==0)return false;
  if(level.pieces.some(piece=>before.placed.includes(piece.id)&&!after.placed.includes(piece.id)))return false;
 }
 return true;
}
function fresh(level,assisted=false,teachingSeen=false){
 const state=initialState(level.id,level);state.assisted=assisted;
 if(!teachingSeen&&['J01','J07'].includes(level.id)){state.teaching=level.id;state.teachingMode='open';}
 return state;
}
function fromSnapshot(level,snapshot,assisted){
 const state=fresh(level,assisted,true);Object.assign(state,clone(snapshot));
 state.phase=state.placed.length===level.pieces.length?'complete':'playing';state.drag=null;state.overlay=null;state.guidePage=null;state.hint=null;state.error=null;state.note='';state.save='saved';state.teaching=null;state.teachingMode=null;state.revision=0;
 return state;
}
function defaultHost(storage){
 return {write(record){storage.setItem(record.key,record.value);if(storage.getItem(record.key)!==record.value)throw Error('Unconfirmed write');return {status:'confirmed',attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};
}
function validLedger(level,ledger){
 if(!ledger||ledger.levelId!==level.id||!Array.isArray(ledger.revealedKeys)||!Array.isArray(ledger.revealedTargets)||!ledger.revealedAliases||typeof ledger.revealedAliases!=='object'||!ledger.pendingByTarget||typeof ledger.pendingByTarget!=='object')return false;
 const ids=new Set(level.pieces.map(piece=>piece.id)),valid=key=>typeof key==='string'&&hintLevel(key)===level.id&&ids.has(hintTarget(key));
 if(new Set(ledger.revealedKeys).size!==ledger.revealedKeys.length||ledger.revealedKeys.some(key=>!valid(key)))return false;
 if(ledger.revealedTargets.some(id=>!ids.has(id))||Object.entries(ledger.revealedAliases).some(([key,previous])=>!valid(key)||!valid(previous)))return false;
 if(Object.entries(ledger.pendingByTarget).some(([target,entry])=>!ids.has(target)||!entry||hintTarget(entry.key)!==target||!valid(entry.key)||!['share','ad'].includes(entry.gate)))return false;
 return true;
}

export function createStarChartSession({level,storage,key=`packabunchas.wechat.jigsaw-preview.v1.${level?.id}`,host=null,now=()=>Date.now()}){
 if(!level||!storage)throw Error('Level and storage are required');
 const hintStorageKey=`${key}.hints`,completionStorageKey=`${key}.completions`,preferencesKey=`${key}.preferences`,confirmedKey=`${key}.confirmed`,hintRequestStorageKey=`${hintStorageKey}.requests`,sequenceStorageKey=`${key}.write-sequence`;
 host??=defaultHost(storage);
 let sequence=0,attemptId=0,state=fresh(level),lastConfirmed=null,restartRecord=null,pendingWrite=null,notice=null,recoveryRaw=null;
 let saveStatus='saved',resultStatus='none',completionId=null,hintLedger=initialHintLedger(level.id),registeredCompletions=[],preferences={music:true,sound:true,reducedMotion:false},teachingSeen=false,exit=null,hintGate=null,rewardRequests={};
 function read(readKey){try{return storage.getItem(readKey)??null;}catch{return null;}}
 function parse(readKey){const raw=read(readKey);if(raw===null)return null;try{return JSON.parse(raw);}catch{return null;}}
 const mainRaw=read(key),confirmedRaw=read(confirmedKey),raw=confirmedRaw??mainRaw,trustedRecovery=confirmedRaw!==null;
 for(const candidate of [mainRaw,confirmedRaw]){if(!candidate)continue;try{const saved=JSON.parse(candidate);if(Number.isSafeInteger(saved.sequence)&&saved.sequence>=0)sequence=Math.max(sequence,saved.sequence);}catch{}}
 const allocatedSequence=Number(read(sequenceStorageKey));if(Number.isSafeInteger(allocatedSequence)&&allocatedSequence>=0)sequence=Math.max(sequence,allocatedSequence);
 if(raw!==null){
  try{
   const saved=JSON.parse(raw);
   if(saved?.schema!==SAVE_SCHEMA||saved.levelId!==level.id||saved.signature!==level.signature||!Number.isSafeInteger(saved.attemptId)||saved.attemptId<0||!Number.isSafeInteger(saved.sequence)||saved.sequence<0||!validSnapshot(level,saved.board))throw Error('corrupt');
   if(trustedRecovery||saved.recovery==='confirmed'){
   attemptId=saved.attemptId;sequence=Math.max(sequence,saved.sequence);teachingSeen=saved.teachingSeen===true;
   const assisted=saved.assisted===true;state=fromSnapshot(level,saved.board,assisted);
   completionId=state.placed.length===level.pieces.length&&typeof saved.completionId==='string'?saved.completionId:null;
   if(COMPLETE_PHASES.has(state.phase)&&!completionId)throw Error('completion identity');
   if(saved.restart){
    if(!validSnapshot(level,saved.restart.memory)||!validSnapshot(level,saved.restart.confirmed))throw Error('restart');
    restartRecord={memory:clone(saved.restart.memory),confirmed:clone(saved.restart.confirmed)};
   }
   lastConfirmed={attemptId,sequence,state:boardSnapshot(state)};}
  }catch{recoveryRaw=raw;state=fresh(level);lastConfirmed=null;restartRecord=null;completionId=null;}
 }
 const savedLedger=parse(hintStorageKey);if(validLedger(level,savedLedger))hintLedger={...savedLedger,pending:savedLedger.pending??null,pendingByTarget:savedLedger.pendingByTarget??{}};
 const savedRequests=parse(hintRequestStorageKey);if(savedRequests&&typeof savedRequests==='object'&&!Array.isArray(savedRequests))rewardRequests=Object.fromEntries(Object.entries(savedRequests).filter(([key,request])=>hintLevel(key)===level.id&&level.pieces.some(piece=>piece.id===hintTarget(key))&&request&&hintTarget(key)===request.targetId&&['share','ad'].includes(request.gate)));
 const savedCompletions=parse(completionStorageKey);if(savedCompletions?.schema===1&&Array.isArray(savedCompletions.registered))registeredCompletions=[...new Set(savedCompletions.registered.filter(id=>typeof id==='string'))];
 const savedPreferences=parse(preferencesKey);if(savedPreferences)for(const name of Object.keys(preferences))if(typeof savedPreferences[name]==='boolean')preferences[name]=savedPreferences[name];
 if(completionId)resultStatus=registeredCompletions.includes(completionId)?'confirmed':'pending';
 function envelope(writeSequence){
  return {schema:SAVE_SCHEMA,recovery:'pending',levelId:level.id,signature:level.signature,attemptId,sequence:writeSequence,board:boardSnapshot(state),restart:restartRecord?clone(restartRecord):null,assisted:state.assisted,teachingSeen,completionId};
 }
 function nextSequence(){const writeSequence=sequence+1;storage.setItem(sequenceStorageKey,String(writeSequence));if(read(sequenceStorageKey)!==String(writeSequence))throw Error('Unconfirmed sequence write');return writeSequence;}
 function preserveCorrupt(){
  if(recoveryRaw===null)return true;
  for(let index=0;index<8;index++){
   const recovery=key+(index?`.recovery.${index}`:'.recovery'),existing=read(recovery);if(existing===recoveryRaw){recoveryRaw=null;return true;}
   if(existing===null){storage.setItem(recovery,recoveryRaw);if(read(recovery)!==recoveryRaw)return false;recoveryRaw=null;return true;}
  }
  return false;
 }
 function resetRevealedAfterRecovery(){
  if(state.hint?.located){state.hint.located=false;state.selected=null;hintGate=null;}
 }
 function receiveReceipt(receipt){
  if(!receipt||receipt.status!=='confirmed'||!pendingWrite)return false;
  if(receipt.sequence!==pendingWrite.sequence||receipt.attemptId!==attemptId||receipt.completionId!==completionId)return false;
  if(receipt.sequence!==pendingWrite.sequence)return false;
  const recovering=saveStatus==='failed'||saveStatus==='retrying',confirmedValue=pendingWrite.value;
  try{storage.setItem(confirmedKey,confirmedValue);if(read(confirmedKey)!==confirmedValue)throw Error('Unconfirmed recovery write');}catch{pendingWrite=null;saveStatus='failed';state.save='failed';if(completionId&&resultStatus!=='confirmed')resultStatus='failed';return true;}
  pendingWrite=null;lastConfirmed={attemptId,sequence,state:boardSnapshot(state)};saveStatus='saved';state.save='saved';
  if(recovering)resetRevealedAfterRecovery();
  if(completionId&&COMPLETE_PHASES.has(state.phase)){
   if(!registeredCompletions.includes(completionId)){
    try{storage.setItem(completionStorageKey,json({schema:1,registered:[...registeredCompletions,completionId]}));registeredCompletions.push(completionId);}catch{saveStatus='failed';state.save='failed';resultStatus='failed';return true;}
   }
   resultStatus='confirmed';
  }
  return true;
 }
 function persist({retrying=false}={}){
  exit=null;pendingWrite=null;
  try{
   const writeSequence=nextSequence(),data=envelope(writeSequence);sequence=writeSequence;pendingWrite={sequence,attemptId,completionId,value:json(data)};saveStatus=retrying?'retrying':'pending';state.save=retrying?'retrying':'pending';
   if(!preserveCorrupt())throw Error('Unable to preserve corrupt save');
   const receipt=host.write({key,value:json(data),attemptId,completionId,sequence,envelope:data});
   if(receipt?.status==='confirmed')receiveReceipt({...receipt,attemptId,completionId,sequence});
   else if(receipt?.status==='failed')throw Error('Write failed');
  }catch{pendingWrite=null;saveStatus='failed';state.save='failed';if(completionId&&resultStatus!=='confirmed')resultStatus='failed';}
  return saveStatus==='saved';
 }
 function savePreferences(){try{storage.setItem(preferencesKey,json(preferences));}catch{}}
 function saveHints(){try{storage.setItem(hintStorageKey,json(hintLedger));return true;}catch{return false;}}
 function saveRewardRequests(){try{storage.setItem(hintRequestStorageKey,json(rewardRequests));return true;}catch{return false;}}
 function registerHintRequest(key,gate){rewardRequests={...rewardRequests,[key]:{targetId:hintTarget(key),gate,levelId:level.id}};saveRewardRequests();}
 function receiveHintReward(receipt){
  if(!receipt||typeof receipt.key!=='string')return {ok:false,reason:'request'};
  const key=receipt.key,request=rewardRequests[key];if(!request)return {ok:false,reason:'request'};
  const confirmed=receipt.confirmed===true||receipt.status==='confirmed',required=hintRequirement(hintLedger,key);
  if(required!=='review'&&(receipt.gate!==request.gate||required!==request.gate||hintTarget(key)!==request.targetId))return {ok:false,reason:'gate'};
  delete rewardRequests[key];saveRewardRequests();
  if(!confirmed){notice='未完成 · 可继续免费观察';return {ok:false,reason:receipt.status==='failed'?'failed':'cancelled'};}
  if(required==='review')return {ok:false,reason:'review'};
  hintLedger=applyHintEvent(hintLedger,{type:'reward',key,gate:request.gate});saveHints();if(hintGate?.key===key)hintGate=null;persist();return {ok:true};
 }
 function act(action){
  const before=state,beforeJson=json(boardSnapshot(state)),previousHint=state.hint?clone(state.hint):null,previousKey=projectState(state,level).answerVisible&&state.hint?hintKey(level,state,state.hint.target):null;
  const next=applyAction(state,action,level);state=next;
  if(previousKey&&state.hint?.located&&state.hint.target===hintTarget(previousKey)&&projectState(state,level).answerVisible){
   const nextKey=hintKey(level,state,state.hint.target);if(nextKey!==previousKey){hintLedger=applyHintEvent(hintLedger,{type:'rotate-revealed',previousKey,key:nextKey});saveHints();}
  }
  const changed=json(boardSnapshot(state))!==beforeJson||json(state.hint)!==json(previousHint)||state.assisted!==before.assisted||state.teachingMode!==before.teachingMode||state.teaching!==before.teaching;
  if(action.type==='teaching-hide'){teachingSeen=true;state.teachingMode=action.skip?null:'collapsed';if(action.skip)state.teaching=null;}
  if(changed||action.type==='teaching-hide')persist();
  return {ok:true,state};
 }
 function currentHintKey(){return state.hint?.target?hintKey(level,state,state.hint.target):null;}
 function revealHint(){
  if(!state.hint||state.hint.layer!==3)return {ok:false,reason:'layer'};
  if(['failed','retrying'].includes(saveStatus))return {ok:false,reason:'save'};
  const key=currentHintKey(),pending=hintLedger.pendingByTarget[state.hint.target];if(pending){hintLedger=applyHintEvent(hintLedger,{type:'review-after-reward',key});saveHints();}
  const requirement=hintRequirement(hintLedger,key);
  if(['share','ad'].includes(requirement)){if(pending)return {ok:false,reason:'unavailable'};hintGate={key,gate:requirement};registerHintRequest(key,requirement);return {ok:false,reason:requirement};}
  const before=projectState(state,level).answerVisible,result=act({type:'hint-reveal'}),after=projectState(state,level);
  if(!before&&after.answerVisible){hintLedger=applyHintEvent(hintLedger,{type:'reveal',key});state.assisted=true;saveHints();hintGate=null;persist();return {...result,revealed:true};}
  if(after.answerVisible){hintGate=null;return {...result,revealed:true};}
  return {ok:false,reason:'unavailable'};
 }
 function dispatch(action){
  if(!action||typeof action.type!=='string')return {ok:false,reason:'action'};
  if(action.type==='preference'&&Object.hasOwn(preferences,action.key)&&typeof action.value==='boolean'){preferences={...preferences,[action.key]:action.value};savePreferences();return {ok:true};}
  if(action.type==='hint-reveal')return revealHint();
  if(action.type==='hint-reward')return receiveHintReward({key:currentHintKey(),gate:action.gate,confirmed:action.confirmed});
  if(action.type==='restart'){
   restartRecord={memory:boardSnapshot(state),confirmed:lastConfirmed?clone(lastConfirmed.state):boardSnapshot(fresh(level,state.assisted,true))};
   attemptId++;state=fresh(level,state.assisted,teachingSeen);completionId=null;resultStatus='none';notice='已重开';hintGate=null;exit=null;persist();return {ok:true};
  }
  if(action.type==='restore-old'){
   if(!restartRecord||saveStatus!=='failed')return {ok:false,reason:'unavailable'};
   attemptId++;state=fromSnapshot(level,restartRecord.confirmed,state.assisted);restartRecord=null;completionId=null;resultStatus='none';notice=null;hintGate=null;persist();return {ok:true};
  }
  if(action.type==='retry'){persist({retrying:true});return {ok:true};}
  if(action.type==='save-failed'){saveStatus='failed';state.save='failed';pendingWrite=null;if(completionId&&resultStatus!=='confirmed')resultStatus='failed';return {ok:true};}
  if(action.type==='save-unknown'){saveStatus='unknown';state.save='unknown';if(completionId&&resultStatus!=='confirmed')resultStatus='unknown';return {ok:true};}
  if(action.type==='leave'){exit={destination:'route',recoveryPoint:lastConfirmed?{attemptId:lastConfirmed.attemptId,count:lastConfirmed.state.placed.length,total:level.pieces.length,state:clone(lastConfirmed.state)}:null};return {ok:true};}
  if(action.type==='undo'){
   if(state.history.length){notice=null;hintGate=null;return act({type:'undo'});}
   if(restartRecord){
    attemptId++;state=fromSnapshot(level,restartRecord.memory,state.assisted);restartRecord=null;completionId=null;resultStatus='none';notice=null;hintGate=null;persist();return {ok:true};
   }
   return {ok:false,reason:'initial-state'};
  }
  if(['finish','skip-animation'].includes(action.type)){
   if(state.phase!=='completing')return {ok:false,reason:'phase'};state=applyAction(state,action,level);persist();return {ok:true};
  }
  if(['lift','preview','cancel'].includes(action.type))return act(action);
  if(['select','clear-selection','page','rotate','hint','hint-next','hint-locate','hint-hide','open','close','guide-page','teaching','teaching-hide'].includes(action.type)){
   notice=null;hintGate=null;return act(action);
  }
  return {ok:false,reason:'action'};
 }
 function previewDrag(point,frame){
  if(!state.drag)return null;
  const tolerance=Math.min(frame.width/level.cols,frame.height/level.rows)*.45,target=nearestSlot(level,point,frame,tolerance);
  state=applyAction(state,{type:'preview',kind:target.ok?'valid':'outside',target:target.ok?{row:target.row,col:target.col}:null,anchor:{x:(point.x-frame.x)/frame.width,y:(point.y-frame.y)/frame.height}},level);
  return {tone:'neutral',target:target.ok?{row:target.row,col:target.col}:null,reason:target.ok?null:target.reason};
 }
 function dropDrag(point,frame){
  if(!state.drag)return {ok:false,reason:'no-drag'};
  const id=state.drag.id,piece=level.pieces.find(item=>item.id===id),tolerance=Math.min(frame.width/level.cols,frame.height/level.rows)*.45,target=nearestSlot(level,point,frame,tolerance);
  if(target.ok)state=applyAction(state,{type:'preview',kind:'valid',target:{row:target.row,col:target.col}},level);
  else state=applyAction(state,{type:'preview',kind:'outside',target:null},level);
  const before=state.placed.length;state=applyAction(state,{type:'release'},level);const ok=state.placed.length===before+1;
  if(ok){
   notice=null;hintGate=null;if(state.placed.length===level.pieces.length){completionId=`${level.id}:${attemptId}:${state.revision}`;resultStatus='pending';}
   persist();return {ok:true,complete:state.placed.length===level.pieces.length};
  }
  let reason=target.reason??null;
  if(target.ok){
   const occupant=level.pieces.find(item=>item.row===target.row&&item.col===target.col);
   if(state.turns[id]===0&&piece.row===target.row&&piece.col===target.col&&occupant&&state.placed.includes(occupant.id))reason='occupied-slot';
   else if(piece.row!==target.row||piece.col!==target.col)reason='wrong-slot';
   else if(state.turns[id]!==0)reason='wrong-turn';
  }
  return {ok:false,reason:reason??'invalid-release'};
 }
 function cancelDrag(){if(state.drag)dispatch({type:'cancel'});}
 function suspend(){cancelDrag();state.overlay=null;state.guidePage=null;state.error=null;state.hint=null;state.teaching=null;state.teachingMode=null;if(!pagePieces(state,level).includes(state.selected))state.selected=null;return persist();}
 function flush(){return persist();}
 function snapshot(){const view=projectState(state,level);if(restartRecord&&state.phase==='playing'&&!state.drag&&!state.overlay)view.tools.undo=true;return {state,view,attemptId,sequence,completionId,saveStatus,resultStatus,lastConfirmed:lastConfirmed?clone(lastConfirmed):null,restartAvailable:!!restartRecord,restoreOldAvailable:!!restartRecord&&saveStatus==='failed',notice,hintLedger:clone(hintLedger),hintGate:hintGate?clone(hintGate):null,registeredCompletions:[...registeredCompletions],rewardRequests:clone(rewardRequests),preferences:{...preferences},recoveryRaw,exit:exit?clone(exit):null};}
 return {level,snapshot,dispatch,previewDrag,dropDrag,cancelDrag,suspend,flush,receiveReceipt,receiveHintReward};
}

export {boardSnapshot,validSnapshot,validLedger};
