/** Deterministic DESIGN evidence, not game/runtime data or completed 22-level production.
 * Coordinates are source-image row/column; turn is clockwise quarter turns.
 * Edge sign is relative to each piece: +1 outward tab, -1 inward socket.
 * All frames below are produced by inputs and complete placement snapshots.
 */
const DATA_VERSION = 'star-chart-design-2026-11-07';
const PAGE_SIZE = 3;
const clone = value => JSON.parse(JSON.stringify(value));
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

const puzzles = {"J01":{"id":"J01","globalNo":6,"title":"窗边第一颗星","cols":2,"rows":3,"image":"j01.png","exampleOnly":false,"version":"star-chart-design-2026-11-07","imageNote":"代表题设计净图；尚未接入游戏。","preset":["J01-r0c0","J01-r1c0","J01-r2c0"],"trayOrder":["J01-r1c1","J01-r2c1","J01-r0c1"],"hintOrder":["J01-r0c1","J01-r2c0","J01-r1c1","J01-r0c0","J01-r2c1","J01-r1c0"],"pieces":[{"id":"J01-r0c0","row":0,"col":0,"initialTurn":0,"edges":{"top":0,"right":1,"bottom":-1,"left":0},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]},{"id":"J01-r0c1","row":0,"col":1,"initialTurn":0,"edges":{"top":0,"right":0,"bottom":1,"left":-1},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]},{"id":"J01-r1c0","row":1,"col":0,"initialTurn":0,"edges":{"top":1,"right":-1,"bottom":1,"left":0},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]},{"id":"J01-r1c1","row":1,"col":1,"initialTurn":0,"edges":{"top":-1,"right":0,"bottom":-1,"left":1},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]},{"id":"J01-r2c0","row":2,"col":0,"initialTurn":0,"edges":{"top":-1,"right":1,"bottom":0,"left":0},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]},{"id":"J01-r2c1","row":2,"col":1,"initialTurn":0,"edges":{"top":1,"right":0,"bottom":0,"left":-1},"clues":["看窗沿与明暗弧线。","看窗沿弧线能否接续。"]}]}};

const remaining = (state,puzzle=puzzles[state.puzzle]) => puzzle.trayOrder.filter(id=>!state.placed.includes(id));
const pageCount = (state,puzzle=puzzles[state.puzzle]) => Math.ceil(remaining(state,puzzle).length/PAGE_SIZE);
const pagePieces = (state,puzzle=puzzles[state.puzzle]) => remaining(state,puzzle).slice((state.page-1)*PAGE_SIZE,state.page*PAGE_SIZE);
const snapshot = state => clone({placed:state.placed,turns:state.turns,page:state.page,selected:state.selected});

function initialState(id,p=puzzles[id]) {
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
function applyAction(state,input,puzzle=puzzles[state.puzzle]) {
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

const teachingCopy = {
  J01:{title:'看画再拼',text:'拖一片进图框；放错会回原位。'},
  J03:{title:'平边与角',text:'一条平边靠外框，两条相邻平边成角。'},
  J07:{title:'选中再转',text:'选中后顺转90°；放好后固定。'},
};

/** Derived visible semantics: no renderer may expose answerSlot before answerVisible. */
function projectState(state,puzzle=puzzles[state.puzzle]) {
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


module.exports={DATA_VERSION,PAGE_SIZE,puzzles,remaining,pageCount,pagePieces,snapshot,initialState,applyAction,teachingCopy,projectState};
