/** Deterministic DESIGN evidence, not game/runtime data or completed 22-level production.
 * Coordinates are source-image row/column; turn is clockwise quarter turns.
 * Edge sign is relative to each piece: +1 outward tab, -1 inward socket.
 * All frames below are produced by inputs and complete placement snapshots.
 */
export const DATA_VERSION = 'star-chart-design-2026-11-07';
export const PAGE_SIZE = 3;
const clone = value => structuredClone(value);
const pieceId = (id, row, col) => `${id}-r${row}c${col}`;

function makePuzzle({id,globalNo,title,cols,rows,presetIndices,order,rotations={},image,exampleOnly=false}) {
  const ids = Array.from({length: cols * rows}, (_, i) => pieceId(id, Math.floor(i / cols), i % cols));
  // Shared seams deliberately repeat. Shape alone is not a unique key for each piece.
  const vertical = (row,col) => (row + col) % 2 ? -1 : 1;
  const horizontal = (row,col) => (row + col + 1) % 2 ? -1 : 1;
  const pieces = ids.map((pid,i) => {
    const row = Math.floor(i / cols), col = i % cols;
    let clues = ['看外框、明暗与主体。','看邻片轮廓与线条。'];
    if (id === 'J01') clues = ['看窗沿与明暗弧线。','看窗沿弧线能否接续。'];
    if (id === 'J04') clues = row < 2
      ? ['看月色与建筑轮廓。','看建筑与云层的走向。']
      : ['看云层、岸线与边缘。','看轮廓和云层能否接续。'];
    if (id === 'J07') clues = ['看建筑上下与海岸线。','看灯塔轴线与岸线。'];
    if (id === 'J21') clues = ['看岛屿、桥与港口。','看主体边缘与跨区接缝。'];
    if (id === 'J03') clues = ['看有没有平直外边。','看两条平边与画面轮廓。'];
    return {id:pid,row,col,initialTurn:rotations[i] ?? 0,edges:{
      top:row===0?0:-horizontal(row-1,col),right:col===cols-1?0:vertical(row,col),
      bottom:row===rows-1?0:horizontal(row,col),left:col===0?0:-vertical(row,col-1),
    },clues};
  });
  // Current contract: production tray excludes presets; retain the legacy relative order.
  const fullOrder=order.map(i=>ids[i]),preset=presetIndices.map(i=>ids[i]);
  const trayOrder=fullOrder.filter(id=>!preset.includes(id));
  return {id,globalNo,title,cols,rows,image,exampleOnly,version:DATA_VERSION,
    imageNote:exampleOnly?'首教内容示例，借用J04净图；不是J01/J03正式题画。':'代表题设计净图；尚未接入游戏。',
    preset,trayOrder,hintOrder:[...fullOrder.slice(-2),...fullOrder.slice(0,-2)],pieces};
}

export const puzzles = {
  J01: makePuzzle({id:'J01',globalNo:6,title:'窗边第一颗星',cols:2,rows:3,presetIndices:[0,2,4],order:[3,0,5,2,1,4],image:'j01.png'}),
  J03: makePuzzle({id:'J03',globalNo:18,title:'角落的小花',cols:3,rows:3,presetIndices:[4],order:[6,1,8,4,2,5,0,7,3],image:'j03.png'}),
  J04: makePuzzle({id:'J04',globalNo:23,title:'第一张航图',cols:3,rows:4,presetIndices:[0,1,2,3,4,5],order:[7,0,10,6,1,11,8,2,9,3,4,5],image:'j04.png'}),
  J07: makePuzzle({id:'J07',globalNo:43,title:'转回灯塔',cols:3,rows:4,presetIndices:[11],order:[5,0,7,2,9,3,10,4,1,11,8,6],rotations:{5:3,7:1,9:2},image:'j07.png'}),
  J21: makePuzzle({id:'J21',globalNo:142,title:'完整的航程',cols:4,rows:5,presetIndices:[],order:[6,0,15,3,9,18,4,11,1,16,7,12,19,2,10,5,17,8,13,14],rotations:{6:1,0:2,15:3,3:1,9:2,18:3,4:1,11:2,1:3,16:1},image:'j21.png'}),
};

export const remaining = (state,puzzle=puzzles[state.puzzle]) => puzzle.trayOrder.filter(id=>!state.placed.includes(id));
export const pageCount = (state,puzzle=puzzles[state.puzzle]) => Math.ceil(remaining(state,puzzle).length/PAGE_SIZE);
export const pagePieces = (state,puzzle=puzzles[state.puzzle]) => remaining(state,puzzle).slice((state.page-1)*PAGE_SIZE,state.page*PAGE_SIZE);
export const snapshot = state => clone({placed:state.placed,turns:state.turns,page:state.page,selected:state.selected});

export function initialState(id,p=puzzles[id]) {
  return {puzzle:id,placed:[...p.preset],turns:Object.fromEntries(p.pieces.map(piece=>[piece.id,piece.initialTurn])),
    page:1,selected:null,history:[],revision:0,hint:null,assisted:false,drag:null,overlay:null,guidePage:null,
    teaching:null,teachingMode:null,note:'',error:null,save:null,phase:'playing',routeExit:false};
}

function clearSession(s) { s.revision++;s.hint=null; }
function cancelDrag(s) {
  if(!s.drag) return;
  s.page=s.drag.originPage;s.turns[s.drag.id]=s.drag.originTurn;s.selected=s.drag.id;s.drag=null;
}
const errors = {'wrong-slot':'位置还不相合，试着比较轮廓。','wrong-turn':'方向还不相合，可选中后旋转。',occupied:'这里已经有固定拼片。',outside:'请把拼片放进图框。',equidistant:'靠近两处边界，请再移近一点。'};

/** Input reducer for storyboard evidence only. Invalid/disabled input is a no-op. */
export function applyAction(state,input,puzzle=puzzles[state.puzzle]) {
  const s=clone(state), a=input.type, p=puzzle;
  if(s.phase!=='playing' && !['finish','skip-animation','return-route'].includes(a)) return s;
  if(s.drag && ['page','index-page','rotate','undo','hint','hint-next','hint-locate','hint-reveal','select','clear-selection'].includes(a)) return s;
  if(s.overlay && !['index-page','guide-page','open','close','teaching','teaching-hide','restart','retry','saved','save-failed','resume'].includes(a)) return s;
  const visible=()=>pagePieces(s,p);
  const targetPage=()=>s.hint?Math.floor(remaining(s,p).indexOf(s.hint.target)/PAGE_SIZE)+1:0;
  const reveal=()=>{s.hint.located=true;s.selected=s.hint.target;};
  switch(a) {
    case 'select':
      if(visible().includes(input.id)) {
        if(s.selected!==input.id && s.hint?.target!==input.id) s.hint=null;
        s.selected=input.id;s.error=null;
      } else if(s.placed.includes(input.id)) s.error='已固定';
      break;
    case 'clear-selection': s.selected=null;s.hint=null;break;
    case 'page':
      if(input.page>=1&&input.page<=pageCount(s,p)&&input.page!==s.page) {s.page=input.page;s.selected=null;s.error=null;}
      break;
    case 'index-page':
      if(s.overlay==='index'&&input.page>=1&&input.page<=pageCount(s,p)) {
        if(input.page!==s.page) {s.page=input.page;s.selected=null;}
        s.overlay=null;s.error=null;
      }
      break;
    case 'guide-page':
      if(s.overlay==='guide'&&Number.isInteger(input.page)&&input.page>=1&&input.page<=5)s.guidePage=input.page;
      break;
    case 'rotate':
      if(s.selected&&visible().includes(s.selected)) {
        const preserveHint=s.hint?.layer===3&&s.hint.located&&s.hint.revision===s.revision&&s.hint.target===s.selected&&targetPage()===s.page&&projectState(s,p).answerVisible;
        s.turns[s.selected]=(s.turns[s.selected]+1)%4;
        if(!preserveHint)clearSession(s);
        s.error=null;
      }
      break;
    case 'lift':
      if(!s.drag&&visible().includes(input.id)) {
        if(s.hint&&s.hint.target!==input.id) s.hint=null;
        s.selected=input.id;s.error=null;
        s.drag={id:input.id,originPage:s.page,originSlot:visible().indexOf(input.id),originTurn:s.turns[input.id],target:null,kind:'lift',finger:{x:0.5,y:0.5}};
      }
      break;
    case 'preview':
      if(s.drag) {
        s.drag.kind=input.kind;s.drag.target=input.target??null;s.drag.finger=input.finger??{x:0.5,y:0.5};
        if(input.candidateTargets)s.drag.candidateTargets=clone(input.candidateTargets);
        if(input.anchor)s.drag.anchor=clone(input.anchor);
      }
      break;
    case 'release': {
      if(!s.drag) break;
      const piece=p.pieces.find(v=>v.id===s.drag.id),d=clone(s.drag),target=d.target;
      const occupant=target&&s.placed.find(id=>{const q=p.pieces.find(v=>v.id===id);return q.row===target.row&&q.col===target.col;});
      const valid=d.kind==='valid'&&target?.row===piece.row&&target?.col===piece.col&&s.turns[d.id]===0&&!occupant;
      if(valid) {
        s.history.push(snapshot(s));s.placed.push(d.id);s.selected=null;s.drag=null;clearSession(s);s.error=null;
        s.page=Math.min(s.page,Math.max(1,pageCount(s,p)));
        if(s.placed.length===p.pieces.length) {s.phase='completing';s.hint=null;s.teaching=null;s.teachingMode=null;}
      } else {cancelDrag(s);s.error=errors[d.kind]??'这片暂时不能放在这里。';}
      break;
    }
    case 'cancel': cancelDrag(s);break;
    case 'undo':
      if(s.history.length) {const before=s.history.pop();Object.assign(s,clone(before));s.drag=null;clearSession(s);s.error=null;}
      break;
    case 'hint':
      if(s.teachingMode==='open')s.teachingMode='collapsed';
      if(!s.hint) {const target=s.selected??p.hintOrder.find(id=>!s.placed.includes(id));if(target)s.hint={layer:1,target,expanded:true,revision:s.revision,located:false};}
      else s.hint.expanded=true;
      s.error=null;break;
    case 'hint-next':
      if(s.hint&&s.hint.layer<3) {s.hint.layer++;s.hint.expanded=true;}
      break;
    case 'hint-locate':
      if(s.hint?.layer===3) {s.page=targetPage();s.selected=null;s.hint.expanded=true;}
      break;
    case 'hint-reveal':
      if(['failed','retrying'].includes(s.save))s.selected=null;
      else if(s.hint?.layer===3&&s.hint.revision===s.revision&&targetPage()===s.page&&!s.drag&&!s.overlay&&s.teachingMode!=='open')reveal();
      s.hint&&(s.hint.expanded=true);
      break;
    case 'hint-hide': if(s.hint)s.hint.expanded=false;break;
    case 'hint-invalid': s.hint=null;s.error='暂无法提供这一步提示，可查看参考图';break;
    case 'clear-error':s.error=null;break;
    case 'open':
      if(input.overlay==='index'&&pageCount(s,p)<5)break;
      cancelDrag(s);s.overlay=input.overlay;
      if(input.overlay==='guide')s.guidePage=input.page??1;
      break;
    case 'close':s.overlay=null;s.guidePage=null;break;
    case 'teaching':s.teaching=input.lesson;s.teachingMode='open';if(s.overlay==='rules')s.overlay=null;break;
    case 'teaching-hide':s.teachingMode=input.skip?null:'collapsed';if(input.skip)s.teaching=null;break;
    case 'save-failed':s.save='failed';break;
    case 'retry':s.save='retrying';break;
    case 'saved':s.save='saved';break;
    case 'resume':cancelDrag(s);s.hint=null;s.overlay=null;s.guidePage=null;s.error=null;s.teaching=null;s.teachingMode=null;if(!visible().includes(s.selected))s.selected=null;break;
    case 'restart': {const rev=s.revision+1;Object.assign(s,initialState(p.id,p));s.revision=rev;break;}
    case 'finish':case 'skip-animation':if(s.phase==='completing')s.phase='complete';break;
    case 'return-route':if(s.phase==='complete')s.routeExit=true;break;
  }
  // Auxiliary completion starts only when the actual answer can be displayed.
  if(s.hint?.layer===3&&s.hint.located&&targetPage()===s.page&&!s.drag&&!s.overlay&&s.teachingMode!=='open'&&!['failed','retrying'].includes(s.save))s.assisted=true;
  return s;
}

export const teachingCopy = {
  J01:{title:'看画再拼',text:'拖一片进图框；放错会回原位。'},
  J03:{title:'平边与角',text:'一条平边靠外框，两条相邻平边成角。'},
  J07:{title:'选中再转',text:'选中后顺转90°；放好后固定。'},
};

/** Derived visible semantics: no renderer may expose answerSlot before answerVisible. */
export function projectState(state,puzzle=puzzles[state.puzzle]) {
  const candidates=remaining(state,puzzle), visible=pagePieces(state,puzzle),h=state.hint;
  const hintTargetPage=h?Math.floor(candidates.indexOf(h.target)/PAGE_SIZE)+1:null;
  const validHint=!!h&&h.revision===state.revision&&candidates.includes(h.target);
  const unobscured=!state.drag&&!state.overlay&&state.teachingMode!=='open';
  const answerReady=validHint&&h.layer===3&&h.located&&hintTargetPage===state.page;
  const answerVisible=answerReady&&unobscured&&!['failed','retrying'].includes(state.save);
  const hintNeedsLocate=validHint&&h.layer===3&&(!h.located||hintTargetPage!==state.page);
  const piece=h?puzzle.pieces.find(v=>v.id===h.target):null;
  const hintText=!validHint?null:h.layer<3?piece.clues[h.layer-1]:hintNeedsLocate?
    (!h.located?(hintTargetPage===state.page?'已到目标页，点“显示一步”':`目标在第${hintTargetPage}页，可先去第${hintTargetPage}页；答案尚未显示`):'答案标记暂藏；当前提示保留。'):
    !answerVisible?'答案标记暂藏；当前提示保留。':
    (state.turns[h.target]===0?'朝向已正确':`顺时针旋转${(4-state.turns[h.target])%4}次，再拖到标记处`);
  return {count:state.placed.length,total:puzzle.pieces.length,candidateIds:candidates,pageIds:visible,pageCount:pageCount(state,puzzle),guidePage:state.guidePage,
    hintTargetPage,hintText,hintNeedsLocate,answerTemporarilyHidden:answerReady&&!answerVisible,
    hintPaperVisible:validHint&&h.expanded&&unobscured&&!state.error,
    answerVisible,answerSlot:answerVisible?{row:piece.row,col:piece.col}:null,answerTurn:answerVisible?0:null,
    hintMarkerId:answerVisible?h.target:null,teachingCopy:state.teaching?teachingCopy[state.teaching]:null,
    tools:{reference:state.phase==='playing'&&!state.drag&&!state.overlay,
      rotate:state.phase==='playing'&&!state.drag&&!state.overlay&&visible.includes(state.selected),
      undo:state.phase==='playing'&&!state.drag&&!state.overlay&&state.history.length>0,
      hint:state.phase==='playing'&&!state.drag&&!state.overlay},
    pagePrevious:state.phase==='playing'&&!state.drag&&!state.overlay&&state.page>1,
    pageNext:state.phase==='playing'&&!state.drag&&!state.overlay&&state.page<pageCount(state,puzzle),
    indexAvailable:state.phase==='playing'&&!state.drag&&!state.overlay&&pageCount(state,puzzle)>=5,
    saveText:({failed:'尚未保存 · 内存局面保留',retrying:'正在重试保存…',saved:'已保存'})[state.save]??null,
    dragPreview:state.drag?{tone:'neutral',dash:[4,3],answerLeak:false}:null,
  };
}

export const states=[];
export const groups=[];
const byId=new Map();
function group(id,title,issueIds){const g={id,title,issueIds,stateIds:[]};groups.push(g);return g;}
function root(g,id,title,puzzle,setup=[],note='') {
  let s=initialState(puzzle);for(const input of setup)s=applyAction(s,input);
  return register(g,{...s,id,title,note,issueIds:g.issueIds,transitions:[],setup:clone(setup)});
}
function register(g,s){states.push(s);byId.set(s.id,s);g.stateIds.push(s.id);return s;}
function next(g,from,id,title,input,note='') {
  const source=typeof from==='string'?byId.get(from):from;
  const s=applyAction(source,input);
  delete s.setup;
  Object.assign(s,{id,title,note,issueIds:g.issueIds,transitions:[]});
  source.transitions.push({action:title,to:id,input:clone(input)});
  return register(g,s);
}
function sequence(g,from,items){let s=from;for(const [id,title,input,note]of items)s=next(g,s,id,title,input,note);return s;}
const idAt=(p,row,col)=>pieceId(p,row,col);
function placeInputs(id,puzzle) {
  const p=puzzles[puzzle].pieces.find(v=>v.id===id),inputs=[{type:'select',id}];
  for(let turn=p.initialTurn;turn!==0;turn=(turn+1)%4)inputs.push({type:'rotate'});
  inputs.push({type:'lift',id},{type:'preview',kind:'valid',target:{row:p.row,col:p.col}},{type:'release'});
  return inputs;
}
const j4=idAt('J04',2,1),j7=idAt('J07',1,2),j19=idAt('J21',3,1),j20=idAt('J21',3,2);

{
  const g=group('j04-placement','预置、拿起、吸附与完整撤销',['JG-01','JG-02','JG-05','JG-06','JG-11','JG-12']);
  const s=root(g,'j04-initial','预置六片 · 撤销禁用','J04');
  sequence(g,s,[
    ['j04-selected','选中候选1',{type:'select',id:j4}],
    ['j04-lift','拿起 · 留原位占位',{type:'lift',id:j4}],
    ['j04-valid','拖入对应空槽',{type:'preview',kind:'valid',target:{row:2,col:1},finger:{x:0.53,y:0.73}}],
    ['j04-placed','吸附 · 7/12与补位',{type:'release'}],
    ['j04-undo','撤销 · 回6/12并重选',{type:'undo'}],
    ['j04-fixed','点预置片 · 已固定',{type:'select',id:idAt('J04',0,0)}],
  ]);
  byId.get('j04-initial').transitions.push({action:'无历史撤销无效',to:'j04-initial',input:{type:'undo'}});
  sequence(g,'j04-placed',[
    ['j04-other-selected','放好后选另一片',{type:'select',id:idAt('J04',3,1)}],
    ['j04-other-rotated','其他片旋转 · 不新增撤销步',{type:'rotate'}],
    ['j04-undo-snapshot','撤销放置 · 后续旋转一同回退',{type:'undo'}],
  ]);
  const longCopy=root(g,'goal-long-copy','同题同局面 · 长目标文案','J04');
  longCopy.goalCopy='沿着云层与船身边缘，把伙伴的整段航程拼完整';
}
{
  const g=group('j04-hints','同页三层提示 · 主动显示一步',['JG-08','JG-11']);
  const s=root(g,'j04-hint-observe','J04观察 · 无答案标记','J04',[{type:'hint'}]);
  sequence(g,s,[
    ['j04-hint-relation','J04关系 · 仍无答案',{type:'hint-next'}],
    ['j04-hint-pending','J04同页第三层 · 等待显示一步',{type:'hint-next'}],
    ['j04-hint-revealed','J04主动显示一步 · 真实片与槽位',{type:'hint-reveal'}],
  ]);
}
{
  const g=group('reference','免费参考 · 保留同一局面',['JG-03']);
  const s=root(g,'reference-before','打开前 · 保留页与选择','J04',[{type:'page',page:2},{type:'select',id:idAt('J04',3,2)}]);
  sequence(g,s,[['reference-open','完整参考图',{type:'open',overlay:'reference'}],['reference-closed','关闭 · 局面不变',{type:'close'}]]);
}
{
  const g=group('j07-rotation','朝向属于拼片 · 选择属于当前页',['JG-04','JG-07']);
  const s=root(g,'j07-initial','十一片 · 三片初始转向','J07');
  sequence(g,s,[
    ['j07-selected','选中错向灯塔',{type:'select',id:j7}],
    ['j07-rotated','顺时针90° · 朝向归正',{type:'rotate'}],
    ['j07-away','离页 · 清除选择',{type:'page',page:2}],
    ['j07-back','回页 · 朝向保留不重选',{type:'page',page:1}],
    ['j07-reselected','重新选中才可转',{type:'select',id:j7}],
    ['j07-lift','拿起正确朝向灯塔',{type:'lift',id:j7}],
    ['j07-valid','灯塔落位预览',{type:'preview',kind:'valid',target:{row:1,col:2}}],
    ['j07-placed','灯塔接上 · 2/12',{type:'release'}],
  ]);
  byId.get('j07-away').transitions.push({action:'无选择旋转无效',to:'j07-away',input:{type:'rotate'}});
}
{
  const g=group('drag-errors','错误回弹 · 无损回原页原朝向',['JG-05','JG-07']);
  const cases=[['wrong-slot',{row:2,col:0}],['wrong-turn',{row:1,col:2}],['occupied',{row:3,col:2}],['outside',null],['equidistant',null]];
  for(const [kind,target]of cases) {
    const tie=kind==='equidistant'?{candidateTargets:[{row:1,col:1},{row:1,col:2}],anchor:{x:2/3,y:1.5/4}}:{};
    const setup=[{type:'select',id:j7},{type:'lift',id:j7},{type:'preview',kind,target,finger:{x:0.73,y:0.68},...tie}];
    const s=root(g,`drag-${kind}`,`${kind} · 释放前`,'J07',setup);
    next(g,s,`return-${kind}`,`${kind} · 原位回弹`,{type:'release'});
    for(const input of [{type:'page',page:2},{type:'rotate'},{type:'undo'},{type:'hint'}]) s.transitions.push({action:`拖动时${input.type}禁用`,to:s.id,input});
  }
}
{
  const g=group('j21-pagination','末页不足 · 压紧补位 · 撤销恢复',['JG-07','JG-11','JG-12']);
  const s=root(g,'j21-last','0/20 · 第7/7页的19与20','J21',[{type:'page',page:7}]);
  // Inputs remain explicit even when the sheet only needs the resting result.
  let current=s;
  for(const [id,title,pid]of [['j21-place19','1/20 · 仍在7/7',j19],['j21-place20','2/20 · 自动夹到6/6',j20]]) {
    const inputs=placeInputs(pid,'J21');
    const target=inputs.reduce((st,a)=>applyAction(st,a),current);
    delete target.setup;
    current.transitions.push({action:title,to:id,input:{type:'sequence',inputs}});
    current=register(g,{...target,id,title,note:'候选序号按初始固定乱序计；不等于答案行列。',issueIds:g.issueIds,transitions:[]});
  }
  next(g,current,'j21-undo20','撤销20 · 回7/7并选中20',{type:'undo'});
}
{
  const g=group('j21-index','候选索引 · 普通跳页与五页阈值',['JG-07','JG-08','JG-11']);
  const target=idAt('J21',1,2);
  const opened=root(g,'j21-index-open','索引打开 · 保留当前选择','J21',[{type:'select',id:target},{type:'rotate'},{type:'open',overlay:'index'}]);
  next(g,opened,'j21-index-current','选择当前页 · 保选择与朝向',{type:'index-page',page:1});
  next(g,opened,'j21-index-other','选择第2页 · 清选择保朝向',{type:'index-page',page:2});
  const setup=[];let threshold=initialState('J21');
  for(const id of ['J21-r1c2','J21-r0c0','J21-r3c3','J21-r0c3','J21-r2c1','J21-r4c2','J21-r1c0']) {
    const inputs=placeInputs(id,'J21');setup.push(...inputs);
    for(const input of inputs)threshold=applyAction(threshold,input);
  }
  setup.push({type:'page',page:5});
  const five=root(g,'j21-index-five','7/20 · 5/5索引可用','J21',setup);
  const inputs=placeInputs('J21-r3c2','J21');
  const fourState=inputs.reduce((state,input)=>applyAction(state,input),five);
  delete fourState.setup;
  five.transitions.push({action:'合法放入末页片 · 索引隐藏',to:'j21-index-four',input:{type:'sequence',inputs}});
  const four=register(g,{...fourState,id:'j21-index-four',title:'8/20 · 4/4索引隐藏',note:'',issueIds:g.issueIds,transitions:[]});
  next(g,four,'j21-index-five-restored','撤销 · 回5/5且索引恢复',{type:'undo'});
}
{
  const g=group('hint-session','主动分层 · 定位与有效性',['JG-08','JG-11']);
  const s=root(g,'j21-initial','未选择 · 提示按固定优先单','J21');
  sequence(g,s,[
    ['hint-observe','第一层 · 观察轮廓',{type:'hint'}],
    ['hint-relation','第二层 · 比较两条证据',{type:'hint-next'}],
    ['hint-locate','第三层 · 目标在第7页，尚未揭示',{type:'hint-next'},'尚未展示答案，不记辅助。'],
    ['hint-arrived','普通到页 · 已到第7页仍未揭示',{type:'hint-locate'},'跨页只浏览；须再主动显示一步。'],
    ['hint-revealed','主动揭示 · 具体片与槽位',{type:'hint-reveal'},'此刻首次展示具体答案，标记本次辅助。'],
    ['hint-collapsed','收起 · 本页轻标记保留',{type:'hint-hide'}],
    ['hint-reopened','再展开 · 同层同目标',{type:'hint'}],
    ['hint-away','手动离页 · 暂藏答案标记',{type:'page',page:6}],
    ['hint-return','手动回页 · 恢复标记不重选',{type:'page',page:7}],
    ['hint-reselected','点提示目标 · 才能旋转',{type:'select',id:j19}],
    ['hint-rotated','同目标旋转 · 保留答案并刷新转数',{type:'rotate'}],
  ]);
  next(g,'hint-return','hint-other-selected','改选另一片 · 清除会话',{type:'select',id:j20});
  next(g,'hint-revealed','hint-clear-selection','点空白 · 清除会话',{type:'clear-selection'});
  next(g,'hint-revealed','hint-invalid','数据失效 · 仍可看参考图',{type:'hint-invalid'});
  next(g,'hint-revealed','hint-resumed','续局 · 辅助保留会话清空',{type:'resume'});
  next(g,'hint-resumed','hint-resume-request','续局后主动请求 · 重新从第一层',{type:'hint'});
  next(g,'hint-other-selected','hint-rotate-request','改选后主动请求 · 重新从第一层',{type:'hint'});
  next(g,'hint-revealed','hint-teaching-open','回看短纸签 · 暂藏答案但不锁操作',{type:'teaching',lesson:'J07'});
  next(g,'hint-teaching-open','hint-teaching-closed','收起短纸签 · 恢复有效答案',{type:'teaching-hide'});
  const lift=next(g,'hint-revealed','hint-drag','拿起目标 · 暂藏纸签与答案',{type:'lift',id:j19});
  const wrong=next(g,lift,'hint-drag-wrong','错槽预览 · 不改变会话',{type:'preview',kind:'wrong-slot',target:{row:0,col:0}});
  next(g,wrong,'hint-error','回弹 · 短错误优先于提示',{type:'release'});
  next(g,'hint-error','hint-error-cleared','错误结束 · 恢复原提示',{type:'clear-error'});
  next(g,'hint-drag','hint-interrupted','中断 · 回拿起状态并打开菜单',{type:'open',overlay:'menu'});
  let placed=applyAction(applyAction(lift,{type:'preview',kind:'valid',target:{row:3,col:1}}),{type:'release'});
  delete placed.setup;
  lift.transitions.push({action:'正确放置 · 清除会话',to:'hint-placed',input:{type:'sequence',inputs:[{type:'preview',kind:'valid',target:{row:3,col:1}},{type:'release'}]}});
  register(g,{...placed,id:'hint-placed',title:'正确放置 · 会话清空',note:'辅助标记保留，候选压紧。',issueIds:g.issueIds,transitions:[]});
  next(g,'hint-placed','hint-after-place','放置后主动重新请求第一层',{type:'hint'});
  next(g,'hint-after-place','hint-undo','撤销 · 不复活旧答案',{type:'undo'});
}
{
  const g=group('hint-rotation','已揭示同目标 · 连续转向保留答案',['JG-08','JG-11']);
  const target=idAt('J21',4,0);
  const s=root(g,'hint-turn-3','第4页目标90° · 还需顺转3次','J21',[
    {type:'page',page:4},{type:'select',id:target},{type:'hint'},{type:'hint-next'},{type:'hint-next'},{type:'hint-reveal'},
  ]);
  sequence(g,s,[
    ['hint-turn-2','同目标180° · 还需2次',{type:'rotate'}],
    ['hint-turn-1','同目标270° · 还需1次',{type:'rotate'}],
    ['hint-turn-0','同目标0° · 朝向已正确',{type:'rotate'}],
  ]);
  next(g,'hint-turn-2','hint-turn-other-selected','改选同页另一片 · 清除旧答案',{type:'select',id:idAt('J21',1,3)});
}
{
  const g=group('teaching','首教内容与自主收起／跳过／回看',['JG-08']);
  for(const id of ['J01','J03','J07']) {
    const s=root(g,`teaching-${id.toLowerCase()}`,`${id}首教 · 不锁操作`,id,[{type:'teaching',lesson:id}],'代表题首教设计示意，尚未接入运行流程。');
    if(id==='J01') {
      next(g,s,'teaching-collapsed','收起首教 · 保留重开入口',{type:'teaching-hide'});
      next(g,s,'teaching-skipped','跳过首教 · 继续正常操作',{type:'teaching-hide',skip:true});
    }
  }
  const s=root(g,'teaching-menu','菜单 · 已遇教学回看','J07',[{type:'select',id:j7},{type:'open',overlay:'menu'}]);
  next(g,s,'teaching-rules','玩法说明 · 选择已遇教学',{type:'open',overlay:'rules'});
  next(g,'teaching-rules','teaching-review','玩法说明回看 · 回主板短纸签',{type:'teaching',lesson:'J07'});
}
{
  const g=group('system-recovery','系统浮层与保存失败共存',['JG-10']);
  const setup=[...placeInputs(j4,'J04'),{type:'select',id:idAt('J04',3,1)}];
  const s=root(g,'system-before','中途 · 7/12与合法选择','J04',setup);
  sequence(g,s,[
    ['system-menu','菜单 · 原局面暂存',{type:'open',overlay:'menu'}],
    ['system-rules','玩法说明 · 沿用系统纸卡',{type:'open',overlay:'rules'}],
    ['system-settings','设置 · 偏好与重玩入口',{type:'open',overlay:'settings'}],
    ['system-restart','重开确认 · 未确认不清局面',{type:'open',overlay:'restart'}],
    ['system-cancel-restart','取消重开 · 原局面',{type:'close'}],
  ]);
  next(g,'system-restart','system-restarted','确认重开 · 新尝试',{type:'restart'});
  const fail=root(g,'save-failed-error','未保存警告与短错误共存','J07',[
    {type:'hint'},{type:'hint-next'},{type:'hint-next'},{type:'hint-locate'},{type:'hint-reveal'},
    {type:'lift',id:puzzles.J07.hintOrder[0]},{type:'preview',kind:'outside'},{type:'release'},{type:'save-failed'},
  ]);
  sequence(g,fail,[['save-retrying','主动重试 · 仍未标已保存',{type:'retry'}],['save-success','写入成功 · 已保存',{type:'saved'}],['save-error-expired','短错误消失 · 提示恢复',{type:'clear-error'}],['save-resumed','离开后续局 · 清空提示',{type:'resume'}]]);
  sequence(g,'save-failed-error',[
    ['save-hint-only','错误已消失 · 保存警告与提示分区',{type:'clear-error'}],
    ['save-hint-retrying','提示保留 · 重试期间答案标记仍暂藏',{type:'retry'}],
    ['save-hint-restored','保存成功 · 恢复有效答案标记',{type:'saved'}],
  ]);
}
{
  const g=group('completion','最后一片 · 自然完成 · 主动退出',['JG-09']);
  const setup=[];let s=initialState('J04');
  while(remaining(s).length>1) {const id=remaining(s)[0];const inputs=placeInputs(id,'J04');for(const a of inputs){setup.push(a);s=applyAction(s,a);}}
  const last=remaining(s)[0];
  const before=root(g,'complete-before','11/12 · 最后一片','J04',setup);
  sequence(g,before,[
    ['complete-lift','拿起最后一片',{type:'lift',id:last}],
    ['complete-valid','最后一片合法预览',{type:'preview',kind:'valid',target:{row:puzzles.J04.pieces.find(v=>v.id===last).row,col:puzzles.J04.pieces.find(v=>v.id===last).col}}],
    ['complete-reveal','12/12 · 真实完整画与短演出',{type:'release'}],
    ['complete-result','跳过演出 · 完成出口',{type:'skip-animation'}],
    ['complete-route','主动返回航线',{type:'return-route'}],
  ]);
}

/** Replays one graph edge, including explicitly recorded omitted drag intermediates. */
export function replayTransition(state,input,puzzle=puzzles[state.puzzle]) {
  return input.type==='sequence'?input.inputs.reduce((s,a)=>applyAction(s,a,puzzle),state):applyAction(state,input,puzzle);
}
