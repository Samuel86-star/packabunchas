const clone=value=>JSON.parse(JSON.stringify(value));
// Parameterized phase-one rules only. No UI, storage writes or production entry.
const {makePieces, makeCells, makeFits, makeInspect, turn, rejectCause}=require('./bridge-voxel.js');
const {createSession:newSession, commitSession, undoSession:undo}=require('./bridge-history.js');
const {BRIDGE_RULES_VERSION}=require('./bridge-levels.js');

const json = value => JSON.stringify(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keysAre = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const freeze = value => {if (value && typeof value === 'object') {Object.values(value).forEach(freeze); Object.freeze(value);} return value;};
const HISTORY_MAX = 200;

function createBridge(definition) {
  const level = freeze(clone(definition));
  if (!level || !/^bridge:\d{2}$/.test(level.id) || level.rulesVersion !== BRIDGE_RULES_VERSION || !Number.isSafeInteger(level.revision) || level.revision < 1 || json(level.bounds) !== '[3,3,2]') throw new Error('Invalid bridge definition');
  if (!object(level.pieces) || Object.keys(level.pieces).length < 1 || Object.keys(level.pieces).length > 3) throw new Error('Use one to three pieces');
  let volume = 0;
  for (const [id, body] of Object.entries(level.pieces)) {
    if (!/^[A-Z]$/.test(id) || !Array.isArray(body) || !body.length || !body.every(cell => Array.isArray(cell) && cell.length === 3 && cell.every(n => Number.isSafeInteger(n) && n >= 0 && n < 3))) throw new Error('Invalid rigid piece');
    const occupied = new Set(body.map(json));
    if (occupied.size !== body.length) throw new Error('Duplicate voxel');
    const queue = [body[0]], seen = new Set([json(body[0])]);
    for (let i = 0; i < queue.length; i++) for (const cell of body) if (!seen.has(json(cell)) && cell.reduce((d,n,k) => d + Math.abs(n-queue[i][k]), 0) === 1) {seen.add(json(cell)); queue.push(cell);}
    if (seen.size !== body.length) throw new Error('Disconnected piece');
    volume += body.length;
  }
  if (volume > 15) throw new Error('No room for the lower route');
  const routes = [{key:'lower',z:0,start:[1,0],end:[1,2],solid:false},{key:'upper',z:1,start:[0,1],end:[2,1],solid:true}];
  if (json(level.routes) !== json(routes)) throw new Error('Invalid double-route contract');
  const pieces = freeze(makePieces(level.pieces));
  const {IDS, ORIENTATIONS} = pieces;
  const cells = makeCells(ORIENTATIONS);
  const fits = makeFits(pieces, level.bounds, cells);
  const inspect = makeInspect(IDS, cells, fits, routes);
  const rotation = (id, r, axis) => ORIENTATIONS[id].findIndex(body => json(body) === json(turn(ORIENTATIONS[id][r], axis)));
  const create = () => ({poses:clone(level.initial.poses), turns:{...level.initial.turns}, report:null});
  function validState(state) {
    try {
      if (!keysAre(state, ['poses','turns','report']) || !object(state.poses) || !keysAre(state.turns, IDS)) return false;
      if (Object.keys(state.poses).some(id => !IDS.includes(id))) return false;
      if (!IDS.every(id => Number.isInteger(state.turns[id]) && !!ORIENTATIONS[id][state.turns[id]])) return false;
      if (!Object.entries(state.poses).every(([id,p]) => keysAre(p,['x','y','z']) && fits(state,id,p))) return false;
      return state.report === null || json(state.report) === json(inspect(state));
    } catch {return false;}
  }
  if (!object(level.initial) || !validState(create())) throw new Error('Illegal initial state');
  function reduce(state, action) {
    const no = reason => ({state, reason});
    if (!object(action)) return no('action');
    if (action.type === 'reset') {const next = create(); return json(next) === json(state) ? no('unchanged') : {state:next};}
    if (action.type === 'trial') {
      const report = inspect(state);
      return json(state.report) === json(report) ? no('unchanged') : {state:{...state, report}};
    }
    const {id} = action;
    if (!IDS.includes(id)) return no('piece');
    const pose = state.poses[id];
    if (action.type === 'return') {
      if (!pose) return no('unchanged');
      const poses = {...state.poses}; delete poses[id];
      return {state:{...state, poses, report:null}};
    }
    if (action.type === 'rotate' && ['X','Y','Z'].includes(action.axis)) {
      const r = rotation(id,state.turns[id],action.axis);
      if (r === state.turns[id]) return no('unchanged');
      if (pose && !fits(state,id,pose,r)) return no(rejectCause(pieces,level.bounds,cells,fits,state,id,pose,r).code);
      return {state:{...state,turns:{...state.turns,[id]:r},report:null}};
    }
    if (action.type === 'place') {
      const p = {x:action.x,y:action.y,z:action.z};
      if (![p.x,p.y,p.z].every(Number.isSafeInteger)) return no('coordinate');
      if (!fits(state,id,p)) return no(rejectCause(pieces,level.bounds,cells,fits,state,id,p,state.turns[id]).code);
      if (pose && pose.x === p.x && pose.y === p.y && pose.z === p.z) return no('unchanged');
      return {state:{...state,poses:{...state.poses,[id]:p},report:null}};
    }
    return no('action');
  }
  const game = {create,reduce};
  function validSession(session) {
    return keysAre(session, ['state','history','moves','assisted',...(Object.hasOwn(session ?? {},'dropped') ? ['dropped'] : [])]) &&
      typeof session.assisted === 'boolean' && validState(session.state) && Array.isArray(session.history) && session.history.length <= HISTORY_MAX && session.history.every(validState) &&
      Number.isSafeInteger(session.moves) && Number.isSafeInteger(session.dropped ?? 0) && (session.dropped ?? 0) >= 0 &&
      session.moves === session.history.length + (session.dropped ?? 0);
  }
  function encode(session) {
    if (!validSession(session)) throw new Error('Illegal bridge session');
    return json({version:1,levelId:level.id,rulesVersion:level.rulesVersion,levelRevision:level.revision,session});
  }
  function decode(text) {
    const save = JSON.parse(text);
    if (!keysAre(save,['version','levelId','rulesVersion','levelRevision','session']) || save.version !== 1 || save.levelId !== level.id || save.rulesVersion !== level.rulesVersion || save.levelRevision !== level.revision || !validSession(save.session)) throw new Error('Incompatible or illegal bridge save');
    return save.session;
  }
  return {level,...pieces,cells,fits,inspect,rotation,create,reduce,validState,validSession,
    complete:state => state.report?.ok === true && inspect(state).ok,
    // Assistance belongs to the whole attempt, outside undoable construction state.
    createSession:() => ({...newSession(game),assisted:false}),
    applyAction:(session,action) => {
      const result = reduce(session.state,action);
      return {session:commitSession(session,result.state,{limit:HISTORY_MAX}),reason:result.reason};
    },
    undoSession:undo,encode,decode};
}

module.exports={createBridge};
