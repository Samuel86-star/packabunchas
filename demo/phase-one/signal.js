import {createSignalRules} from '../fusion-lab/signal-rules.js';
import {getSignalLevel} from './signal-levels.js';
import {createSession as createSharedSession,applyAction as applySharedAction,undoSession as undoSharedSession} from '../fusion-lab/session.js';
import {canPrepareSignalHint,findSignalHint,hasSignalPity,hintPositionKey,signalReceiptStatus,signalStepText,trackSignalHint,validSignalHint} from './signal-hint.js';

export const SIGNAL_SAVE_VERSION=1;
export const SIGNAL_HISTORY_LIMIT=200;
export const SIGNAL_TRAY_PAGE_SIZE=4;
export const SIGNAL_TRAY_PAGE_SIZES=Object.freeze([3,4,5]);
const trayCapacity=session=>session.trayPageSize??SIGNAL_TRAY_PAGE_SIZE;
function lastTrayPage(state,size=SIGNAL_TRAY_PAGE_SIZE){
 return Math.max(0,Math.ceil((9-Object.keys(state.poses).length)/size)-1);
}
function clampTrayPage(session){
 const page=Math.min(session.trayPage??0,lastTrayPage(session.state,trayCapacity(session)));
 if(page===(session.trayPage??0))return session;
 const {trayPage,...base}=session;
 return page?{...base,trayPage:page}:base;
}
export function createSignalGame(levelId,version){
 const level=getSignalLevel(levelId,{version});
 const rules=createSignalRules(level);
 const game={id:level.id,kind:'signal',rulesVersion:level.rulesVersion,levelVersion:level.levelVersion,level,...rules};
 return Object.assign(game,{
  createSession:()=>({...createSharedSession(game),assisted:false}),
  applyAction(session,action){
   if(action?.type==='signal-page'){
    const {page}=action,size=action.pageSize??trayCapacity(session),hadCapacity=Object.hasOwn(session,'trayPageSize');
    if(!SIGNAL_TRAY_PAGE_SIZES.includes(size)||!Number.isInteger(page)||page<0||page>lastTrayPage(session.state,size))return {session};
    if(page===(session.trayPage??0)&&size===trayCapacity(session)&&(hadCapacity||action.pageSize===undefined))return {session};
    const {trayPage,trayPageSize,...base}=session;
    return {session:{...base,...(page?{trayPage:page}:{}),...(hadCapacity||action.pageSize!==undefined?{trayPageSize:size}:{})}};
   }
   const result=applySharedAction(game,session,action,{limit:SIGNAL_HISTORY_LIMIT});
   return {...result,session:clampTrayPage(result.session)};
  },
  undoSession:session=>clampTrayPage(undoSharedSession(session)),
  trayPageSize:SIGNAL_TRAY_PAGE_SIZE,
  hintPositionKey,
  hasHintPity:hasSignalPity,
  canPrepareHint:session=>canPrepareSignalHint(game,session),
  trackHint:(before,next,type,elapsed)=>trackSignalHint(game,before,next,type,elapsed),
  findHint:(state,options)=>findSignalHint(game,state,options),
  hintReceiptStatus:(state,receipt)=>signalReceiptStatus(game,state,receipt),
  hintStepText:signalStepText,
 });
}
const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
function validSession(game,session){
 if(!record(session)||!game.validateState(session.state)||!Array.isArray(session.history)||session.history.length>SIGNAL_HISTORY_LIMIT||!session.history.every(game.validateState))return false;
 if(!Number.isSafeInteger(session.moves)||session.moves<0||typeof session.assisted!=='boolean')return false;
 if(Object.hasOwn(session,'trayPageSize')&&!SIGNAL_TRAY_PAGE_SIZES.includes(session.trayPageSize))return false;
 if(Object.hasOwn(session,'trayPage')&&(!Number.isInteger(session.trayPage)||session.trayPage<1||session.trayPage>lastTrayPage(session.state,trayCapacity(session))))return false;
 if(Object.hasOwn(session,'signalHint')&&!validSignalHint(game,session.signalHint,session.assisted))return false;
 const dropped=session.dropped??0;
 return Number.isSafeInteger(dropped)&&dropped>=0&&session.moves===session.history.length+dropped;
}
// Pure serialization only: callers decide storage transactions. Invalid bytes are
// returned as a failure, never replaced, reset, or written back by this module.
export function encodeSignalSession(game,session){
 const saved=session;
 if(!validSession(game,saved))throw new Error('Invalid signal session');
 return JSON.stringify({version:SIGNAL_SAVE_VERSION,levelId:game.id,rulesVersion:game.rulesVersion,levelVersion:game.levelVersion,session:saved});
}
export function decodeSignalSession(game,raw){
 try{
  const saved=JSON.parse(raw);
  if(!record(saved)||saved.version!==SIGNAL_SAVE_VERSION||saved.levelId!==game.id||saved.rulesVersion!==game.rulesVersion||saved.levelVersion!==game.levelVersion)return {ok:false,reason:'version-or-level-mismatch'};
  if(!validSession(game,saved.session))return {ok:false,reason:'invalid-session'};
  return {ok:true,session:saved.session};
 }catch{return {ok:false,reason:'invalid-json'};}
}
