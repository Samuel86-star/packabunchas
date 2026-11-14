const HISTORY_MAX=200;
const clone=value=>structuredClone(value);
const json=value=>JSON.stringify(value);
const initialLedger=()=>({schema:1,count:0,shown:[],pending:null});

function createSessionStore({game,storage,key,hintKey,completionKey,now=()=>Date.now()}){
 let session=game.createSession(),corruptRaw=null,notice=null,hint=null,selected=null,observe='overall',layer=0;
 let saveStatus='ok',completionPending=false;
 let preferences={music:true,sound:true,reducedMotion:false};
 const read=key=>{try{return storage.getItem(key)??null;}catch{return null;}};
 const write=(key,value)=>{storage.setItem(key,value);};
 const raw=read(key);
 if(raw!==null){try{session=game.decode(raw);}catch{corruptRaw=raw;notice='本局从开头开始了';session=game.createSession();}}
 let ledger=initialLedger();
 try{
  const saved=JSON.parse(read(hintKey)??'null');
  if(saved&&saved.schema===1&&Number.isSafeInteger(saved.count)&&saved.count>=0&&Array.isArray(saved.shown)&&saved.shown.every(value=>typeof value==='string')){
   ledger={schema:1,count:saved.count,shown:[...saved.shown],pending:saved.pending&&typeof saved.pending==='object'?clone(saved.pending):null};
  }
 }catch{}
 try{
  const saved=JSON.parse(read(key+'.preferences')??'null');
  if(saved&&typeof saved==='object')for(const name of ['music','sound','reducedMotion'])if(typeof saved[name]==='boolean')preferences[name]=saved[name];
 }catch{}
 function saveLedger(){try{write(hintKey,json(ledger));return true;}catch{return false;}}
 function preserveCorrupt(){
  if(corruptRaw===null)return true;
  for(let index=0;index<8;index++){
   const recovery=key+(index?`.recovery.${index}`:'.recovery'),existing=read(recovery);
   if(existing===corruptRaw){corruptRaw=null;return true;}
   if(existing===null){
    try{write(recovery,corruptRaw);}catch{return false;}
    if(read(recovery)!==corruptRaw)return false;
    corruptRaw=null;return true;
   }
  }
  return false;
 }
 function persist(){
  if(!preserveCorrupt()){saveStatus='failed';return false;}
  try{write(key,game.encode(session));saveStatus='ok';return true;}catch{saveStatus='failed';return false;}
 }
 function registerCompletion(){
  if(!game.complete(session.state)){completionPending=false;return true;}
  if(read(completionKey)==='1'){completionPending=false;return true;}
  completionPending=true;
  try{write(completionKey,'1');completionPending=false;return true;}catch{saveStatus='failed';return false;}
 }
 function flush(){const saved=persist();const registered=registerCompletion();return saved&&registered;}
 if(game.complete(session.state))registerCompletion();
 function snapshot(){return {session,observe,layer,selected,hint,notice,preferences,saveStatus,completionPending};}
 function candidate(id,pose){
  if(!game.IDS.includes(id)||!pose||![pose.x,pose.y,pose.z].every(Number.isSafeInteger))return null;
  const valid=game.fits(session.state,id,pose),cells=game.ORIENTATIONS[id][session.state.turns[id]].map(cell=>cell.map((n,i)=>n+[pose.x,pose.y,pose.z][i]));
  let reason=null;if(!valid)reason=game.reduce(session.state,{type:'place',id,...pose}).reason;
  const occupied=new Set(cells.map(cell=>cell.join(','))),conflicts=[];
  for(const other of game.IDS)if(other!==id)for(const cell of game.cells(session.state,other))if(occupied.has(cell.join(',')))conflicts.push({id:other,cell:[...cell]});
  return {id,pose:{...pose},cells,valid,reason,conflicts};
 }
 function pushState(state){
  const full=session.history.length+1,history=[...session.history,clone(session.state)].slice(-HISTORY_MAX),dropped=full-history.length;
  session={...session,state,history,moves:session.moves+1,...(dropped?{dropped:(session.dropped??0)+dropped}:{})};
 }
 function edited(next,action){
  if(next.session===session)return {ok:false,reason:next.reason??'unchanged'};
  session=next.session;notice=null;hint=null;
  if(action.id)selected=action.id;
  persist();return {ok:true,complete:game.complete(session.state)};
 }
 function dispatch(action){
  if(!action||typeof action.type!=='string')return {ok:false,reason:'action'};
  if(action.type==='observe'&&['overall','upper','lower'].includes(action.value)){observe=action.value;return {ok:true};}
  if(action.type==='layer'&&[0,1].includes(action.value)){layer=action.value;return {ok:true};}
  if(action.type==='select'&&game.IDS.includes(action.id)){selected=action.id;return {ok:true};}
  if(action.type==='clear-selection'){selected=null;return {ok:true};}
  if(action.type==='preference'&&['music','sound','reducedMotion'].includes(action.key)&&typeof action.value==='boolean'){
   preferences={...preferences,[action.key]:action.value};
   try{write(key+'.preferences',json(preferences));}catch{}
   return {ok:true};
  }
  if(action.type==='hint'){
   if(game.complete(session.state))return {ok:false,reason:'complete'};
   hint={level:'observe'};return {ok:true};
  }
  if(action.type==='hint-close'){hint=null;return {ok:true};}
  if(game.complete(session.state))return {ok:false,reason:'complete'};
  if(action.type==='undo'){
   const next=game.undoSession(session);if(next===session)return {ok:false,reason:'unchanged'};
   session=next;hint=null;notice=null;persist();return {ok:true};
  }
  if(action.type==='straighten'){
   const id=action.id,target=game.level.initial.turns[id];
   if(!game.IDS.includes(id)||!Number.isInteger(target)||session.state.turns[id]===target)return {ok:false,reason:'unchanged'};
   const pose=session.state.poses[id];if(pose&&!game.fits(session.state,id,pose,target))return {ok:false,reason:'overlap'};
   pushState({...session.state,turns:{...session.state.turns,[id]:target},report:null});
   selected=id;hint=null;notice=null;persist();return {ok:true};
  }
  if(action.type==='rotate'&&action.direction===-1){
   const id=action.id;if(!game.IDS.includes(id))return {ok:false,reason:'piece'};
   let target=session.state.turns[id];for(let index=0;index<3;index++)target=game.rotation(id,target,action.axis);
   if(target<0)return {ok:false,reason:'action'};if(target===session.state.turns[id])return {ok:false,reason:'unchanged'};
   const pose=session.state.poses[id];if(pose&&!game.fits(session.state,id,pose,target))return {ok:false,reason:'overlap'};
   pushState({...session.state,turns:{...session.state.turns,[id]:target},report:null});selected=id;hint=null;notice=null;persist();return {ok:true};
  }
  if(['place','return','rotate','reset','trial'].includes(action.type)){
   if(action.type==='trial'){
    const report=game.inspect(session.state);
    if(json(session.state.report)===json(report))return {ok:true,unchanged:true,complete:game.complete(session.state)};
    session={...session,state:{...session.state,report}};hint=null;notice=null;
    const complete=game.complete(session.state);persist();if(complete)registerCompletion();
    return {ok:true,complete};
   }
   const result=game.applyAction(session,action);
   const out=edited(result,action);
   if(out.ok&&action.type==='reset'){notice='已重开 · 撤销可回上局';selected=null;observe='overall';layer=0;}
   return out;
  }
  return {ok:false,reason:'action'};
 }
 function authoredAction(){return game.level.hints?.action?clone(game.level.hints.action):null;}
 function initialMatches(){
  const initial=game.level.initial;
  return json(session.state.poses)===json(initial.poses)&&json(session.state.turns)===json(initial.turns);
 }
 function validateAction(action){
  if(!action||game.complete(session.state))return null;
  if(game.level.hintScope==='initial-state-only'&&!initialMatches())return null;
  const witness=game.level.witness??[],index=witness.findIndex(item=>json(item)===json(action));
  if(index<0)return null;
  let next=session;
  for(const item of witness.slice(index)){
   const result=game.applyAction(next,item);
   if(result.session===next&&item.type!=='trial'&&!(item.type==='place'&&json(next.state.poses[item.id])===json({x:item.x,y:item.y,z:item.z})))return null;
   next=result.session;
  }
  return game.complete(next.state)?action:null;
 }
 function signature(action){return json({poses:session.state.poses,turns:session.state.turns,action});}
 function showStep(action,replay=false){
  const sign=signature(action);
  hint={level:'step',action,turn:session.state.turns[action.id],replay};
  if(!replay){ledger={schema:1,count:ledger.count+1,shown:[...ledger.shown,sign],pending:null};saveLedger();}
  if(!session.assisted){session={...session,assisted:true};persist();}
  return hint;
 }
 function hintMore(){
  if(!hint)return {level:'none'};
  if(hint.level==='observe'){hint={level:'relation'};return hint;}
  if(hint.level==='step')return hint;
  const action=validateAction(authoredAction());
  if(!action){hint={level:'relation',error:'没有可用提示'};return hint;}
  const started=now();validateAction(action);
  if(now()-started>150){hint={level:'relation',error:'验证超时'};return hint;}
  const sign=signature(action);
  if(ledger.shown.includes(sign))return showStep(action,true);
  if(ledger.pending&&json(ledger.pending)===json(action))return showStep(action,false);
  if(ledger.count===0)return showStep(action,false);
  hint={level:'relation',offer:ledger.count===1?'share':'ad'};return hint;
 }
 function resolveHintOffer(confirmed){
  if(!hint||hint.level!=='relation'||!hint.offer)return {ok:false};
  if(!confirmed){hint={...hint,error:'当前宿主未验证分享或广告能力，可继续解谜与试跑'};return hint;}
  const action=validateAction(authoredAction());if(!action){hint={level:'relation',error:'没有可用提示'};return hint;}
  ledger={...ledger,pending:action};saveLedger();hint={level:'relation',pending:true};return hint;
 }
 function closeHint(){hint=null;}
 function suspend(){hint=null;selected=null;flush();}
 return {snapshot,candidate,dispatch,hintMore,resolveHintOffer,closeHint,suspend,flush};
}

module.exports={createSessionStore};
