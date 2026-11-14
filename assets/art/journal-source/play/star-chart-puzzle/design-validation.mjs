/** Static design-data acceptance. Does not assert browser, touch, persistence or device correctness. */
import { pathToFileURL } from 'node:url';
import { puzzles as defaultPuzzles, states as defaultStates, groups, DATA_VERSION,
  initialState, remaining, pageCount, pagePieces, snapshot, projectState, replayTransition,
} from './design-data.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keys=['puzzle','placed','turns','page','selected','history','revision','hint','assisted','drag','overlay','guidePage','teaching','teachingMode','error','save','phase','routeExit'];
const semantic=s=>Object.fromEntries(keys.map(key=>[key,s[key]]));
const unique=xs=>Array.isArray(xs)&&new Set(xs).size===xs.length;
const turn=t=>Number.isInteger(t)&&t>=0&&t<=3;
const expected={J01:[2,3,3,0,6],J03:[3,3,1,0,18],J04:[3,4,6,0,23],J07:[3,4,1,3,43],J21:[4,5,0,10,142]};

export function validateDesign(puzzles,states) {
  const failures=[];let checks=0;
  const check=(truth,label)=>{checks++;if(!truth)failures.push(label);};
  const checkSnapshot=(s,p,label)=>{
    const ids=p.pieces.map(v=>v.id);
    check(unique(s.placed)&&s.placed.every(id=>ids.includes(id)),`${label}: 已放集合唯一且来源合法`);
    check(p.preset.every(id=>s.placed.includes(id)),`${label}: 预置不可撤销`);
    check(ids.every(id=>turn(s.turns[id]))&&Object.keys(s.turns).length===ids.length,`${label}: 每片朝向完整有效`);
    check(s.placed.every(id=>s.turns[id]===0),`${label}: 已放片朝向正确`);
    const pages=pageCount(s,p);
    check(Number.isInteger(s.page)&&s.page>=1&&s.page<=Math.max(1,pages),`${label}: 当前页在有效范围`);
    check(s.selected===null||pagePieces(s,p).includes(s.selected),`${label}: 选择仅属当前可见待拼片`);
  };

  check(unique(states.map(s=>s.id)),'状态ID唯一');
  for(const [id,p]of Object.entries(puzzles)) {
    const exp=expected[id],ids=p.pieces.map(v=>v.id);
    check(!!exp,`${id}: 在授权代表题集合内`);
    if(!exp)continue;
    check(same([p.cols,p.rows,p.preset.length,p.pieces.filter(v=>v.initialTurn!==0).length,p.globalNo],exp),`${id}: 网格/预置/转向/全局号符合任务书`);
    check(p.pieces.length===p.cols*p.rows&&unique(ids),`${id}: 片数与唯一ID`);
    const movableIds=ids.filter(x=>!p.preset.includes(x));
    check(unique(p.trayOrder)&&p.trayOrder.length===movableIds.length&&movableIds.every(x=>p.trayOrder.includes(x))&&p.trayOrder.every(x=>!p.preset.includes(x)),`${id}: 固定候选仅覆盖初局非预置片`);
    check(unique(p.hintOrder)&&p.hintOrder.length===ids.length&&ids.every(x=>p.hintOrder.includes(x)),`${id}: 提示优先全排列`);
    check(!same(p.trayOrder,movableIds),`${id}: 候选不能按答案行列排序`);
    check(p.version===DATA_VERSION,`${id}: 切分版本绑定`);
    check(unique(p.preset)&&p.preset.every(x=>ids.includes(x)),`${id}: 预置集合合法`);
    if(id==='J04')check(p.pieces.filter(v=>v.row<2).every(v=>p.preset.includes(v.id)),`${id}: 预置确为上两行`);
    if(id==='J07')check(same(p.preset,['J07-r3c2']),`${id}: 预置灯塔底部`);
    for(const q of p.pieces) {
      const label=`${id}/${q.id}`;
      check(q.id===`${id}-r${q.row}c${q.col}`&&q.row>=0&&q.row<p.rows&&q.col>=0&&q.col<p.cols,`${label}: ID与来源坐标相符`);
      check(turn(q.initialTurn)&&(!p.preset.includes(q.id)||q.initialTurn===0),`${label}: 初始朝向与预置合法`);
      check(['top','right','bottom','left'].every(k=>[-1,0,1].includes(q.edges[k])),`${label}: 边形取值合法`);
      check((q.row!==0||q.edges.top===0)&&(q.row!==p.rows-1||q.edges.bottom===0)&&(q.col!==0||q.edges.left===0)&&(q.col!==p.cols-1||q.edges.right===0),`${label}: 外框为平边`);
      if(q.row<p.rows-1) {const below=p.pieces.find(v=>v.row===q.row+1&&v.col===q.col);check(!!below&&q.edges.bottom!==0&&q.edges.bottom===-below.edges.top,`${label}: 纵邻共享互补接缝`);}
      if(q.col<p.cols-1) {const right=p.pieces.find(v=>v.row===q.row&&v.col===q.col+1);check(!!right&&q.edges.right!==0&&q.edges.right===-right.edges.left,`${label}: 横邻共享互补接缝`);}
      check(q.clues.length===2&&q.clues.every(v=>typeof v==='string'&&v.length>5&&!/r\d+c\d+|第[一二三四五六七八九\d]+[行列]|旋转\d|\d+°/.test(v)),`${label}: 前两层只给观察关系，不泄露精确坐标/角度`);
    }
  }

  const map=new Map(states.map(s=>[s.id,s]));
  const incoming=new Set(states.flatMap(s=>s.transitions.map(t=>t.to)));
  for(const s of states) {
    const p=puzzles[s.puzzle],label=s.id;
    check(!!p,`${label}: 题目存在`);if(!p)continue;
    checkSnapshot(s,p,label);
    check(Number.isInteger(s.revision)&&s.revision>=0,`${label}: 修订号非负整数`);
    check(s.history.length===s.placed.length-p.preset.length,`${label}: 成功落位与撤销历史一一对应`);
    s.history.forEach((h,i)=>{
      checkSnapshot({...h,puzzle:s.puzzle},p,`${label}/history${i}`);
      check(h.placed.length===p.preset.length+i,`${label}/history${i}: 没有预置历史或多计旋转`);
      check(!!h.selected&&pagePieces(h,p).includes(h.selected)&&h.turns[h.selected]===0,`${label}/history${i}: 合法释放前快照选中正确朝向待拼片`);
      const later=i+1<s.history.length?s.history[i+1]:s;
      check(h.placed.every(id=>later.placed.includes(id))&&later.placed.includes(h.selected),`${label}/history${i}: 下一快照确实提交该片`);
    });
    const v=projectState(s,p);
    check(v.pageCount===Math.ceil((p.pieces.length-s.placed.length)/3),`${label}: 页数由未放片复算`);
    check(v.pageIds.length<=3&&same(v.pageIds,remaining(s,p).slice((s.page-1)*3,s.page*3)),`${label}: 过滤并压紧的三片页`);
    check((s.phase==='playing')===(s.placed.length<p.pieces.length),`${label}: 全片自动进入完成`);
    if(s.phase!=='playing')check(!s.hint&&!s.drag&&!Object.values(v.tools).some(Boolean),`${label}: 完成后工具/提示退场`);
    if(s.hint) {
      check(s.hint.revision===s.revision&&remaining(s,p).includes(s.hint.target),`${label}: 提示绑定当前修订与未放片`);
      check([1,2,3].includes(s.hint.layer),`${label}: 提示层级合法`);
      check(s.hint.layer===3||!s.hint.located,`${label}: 前两层尚未揭示答案`);
      check(!v.answerVisible||s.assisted,`${label}: 实际展示过答案就保留辅助标记`);
      if(['failed','retrying'].includes(s.save)||s.teachingMode==='open'||s.overlay)check(!v.answerVisible&&v.answerSlot===null&&v.hintMarkerId===null,`${label}: 保存/教学/系统浮层暂藏底层答案标记`);
      if(s.hint.layer<3)check(!v.answerVisible&&v.answerSlot===null&&v.answerTurn===null&&v.hintMarkerId===null,`${label}: 观察/关系无答案高亮`);
      if(v.hintTargetPage!==s.page)check(!v.answerVisible&&v.answerSlot===null,`${label}: 跨页不高亮替代片或泄漏答案槽`);
      if(v.answerVisible) {
        const q=p.pieces.find(v=>v.id===s.hint.target);
        check(same(v.answerSlot,{row:q.row,col:q.col})&&v.answerTurn===0&&v.hintMarkerId===q.id,`${label}: 答案来自真实片数据`);
      }
    }
    if(s.drag) {
      const d=s.drag,q=p.pieces.find(v=>v.id===d.id);
      check(!!q&&s.selected===d.id&&s.page===d.originPage&&v.pageIds[d.originSlot]===d.id&&s.turns[d.id]===d.originTurn,`${label}: 拿起不改变候选身份/位置/朝向`);
      check(!v.tools.rotate&&!v.tools.undo&&!v.tools.hint&&!v.pageNext&&!v.pagePrevious,`${label}: 拖动禁止翻页/旋转/撤销/提示`);
      check(!v.answerVisible&&!v.hintPaperVisible,`${label}: 拖动暂藏提示`);
      if(d.kind==='valid')check(d.target?.row===q.row&&d.target?.col===q.col&&s.turns[d.id]===0,`${label}: 合法预览确为正确空槽与方向`);
      if(d.kind==='wrong-turn')check(d.target?.row===q.row&&d.target?.col===q.col&&s.turns[d.id]!==0,`${label}: 错向示例具备真实错向`);
      if(d.kind==='occupied')check(s.placed.some(id=>{const z=p.pieces.find(v=>v.id===id);return z.row===d.target?.row&&z.col===d.target?.col;}),`${label}: 占槽示例确实已有固定片`);
      if(d.kind==='wrong-slot')check(d.target&&(d.target.row!==q.row||d.target.col!==q.col)&&!s.placed.some(id=>{const z=p.pieces.find(v=>v.id===id);return z.row===d.target.row&&z.col===d.target.col;}),`${label}: 错槽示例与占槽/本片目标明确不同`);
      if(d.kind==='equidistant') {
        const distances=d.candidateTargets?.map(t=>Math.hypot(d.anchor.x*p.cols-t.col-.5,d.anchor.y*p.rows-t.row-.5));
        check(d.target===null&&distances?.length===2&&Math.abs(distances[0]-distances[1])<1e-9,`${label}: 两候选真实等距且未自动选择目标`);
      }
    }
    if(s.error&&s.hint)check(!v.hintPaperVisible,`${label}: 短错误优先，不与提示纸签叠加`);
    if(s.save==='failed')check(v.saveText.includes('尚未保存'),`${label}: 保存失败不能显示已保存`);
    if(s.save==='retrying')check(!v.saveText.includes('已保存'),`${label}: 重试中未谎报成功`);
    if(s.teachingMode==='open'&&!s.overlay&&!s.drag&&s.phase==='playing') {
      check(v.tools.reference&&v.tools.hint&&v.tools.rotate===pagePieces(s,p).includes(s.selected)&&v.tools.undo===(s.history.length>0),`${label}: 首教短纸签不锁定正常工具`);
      check(!v.hintPaperVisible,`${label}: 教学与提示共用纸签区，不叠加`);
    }
    check(!!s.setup||incoming.has(s.id),`${label}: 每帧有可回放来源`);
    if(s.setup) {
      const replay=s.setup.reduce((st,input)=>replayTransition(st,input,p),initialState(p.id,p));
      check(same(semantic(s),semantic(replay)),`${label}: 初始场景从初局逐动作生成`);
    }
    for(const edge of s.transitions) {
      const target=map.get(edge.to);
      check(!!target&&!!edge.action&&!!edge.input,`${label}→${edge.to}: 有目标和输入`);if(!target)continue;
      const replay=replayTransition(s,edge.input,p);
      check(same(semantic(replay),semantic(target)),`${label}→${edge.to}: 动作结果精确吻合`);
      const t=edge.input.type;
      if(t==='release'&&s.drag?.kind!=='valid') {
        check(same(target.placed,s.placed)&&same(target.history,s.history)&&same(target.turns,s.turns)&&target.page===s.drag.originPage&&target.selected===s.drag.id,`${label}: 无效释放完整回原合法态`);
        check(target.revision===s.revision&&same(target.hint,s.hint),`${label}: 无效释放不改变提示会话或修订`);
      }
      if(t==='page'&&!s.drag&&!s.overlay&&edge.input.page!==s.page&&edge.input.page<=pageCount(s,p)) {
        check(target.selected===null&&same(target.turns,s.turns)&&same(target.hint,s.hint),`${label}: 手动翻页清选、保朝向、保会话`);
      }
      if(['rotate','undo','restart'].includes(t)&&target.revision!==s.revision)check(target.hint===null,`${label}: 规则态修改清除旧提示`);
      if(t==='undo'&&s.history.length&&!s.drag&&!s.overlay)check(same(snapshot(target),s.history.at(-1)),`${label}: 撤销恢复全部快照而非只改计数`);
      if(['open','close'].includes(t)&&!s.drag)check(same(snapshot(s),snapshot(target))&&same(s.hint,target.hint)&&s.assisted===target.assisted,`${label}: 浮层不改合法局面或有效提示`);
      if(t==='resume')check(target.hint===null&&target.assisted===s.assisted&&same(target.placed,s.placed),`${label}: 续局保进度辅助、清答案缓存`);
      if(t==='teaching')check(same(snapshot(target),snapshot(s))&&target.assisted===s.assisted&&same(target.hint,s.hint),`${label}: 首教/回看不增加辅助、不改变局面和提示会话`);
      if(s.assisted&&t!=='restart')check(target.assisted,`${label}: 辅助标记不可被隐藏/撤销/续局抹除`);
    }
  }

  // Independent acceptance assertions for required behavior chains, beyond generic replay.
  const get=id=>map.get(id);
  check(!!get('goal-long-copy')&&get('goal-long-copy').goalCopy==='沿着云层与船身边缘，把伙伴的整段航程拼完整'&&get('goal-long-copy').issueIds.includes('JG-12'),'JG-12长目标文案变体存在且文字准确');
  if(get('goal-long-copy')&&get('j04-initial'))check(same(semantic(get('goal-long-copy')),semantic(get('j04-initial'))),'长文案仅改变HUD目标，题目、进度及全部核心状态与J04初局相同');
  for(const id of ['j04-initial','j04-placed','j04-undo','j04-undo-snapshot','j21-last','j21-place19','j21-place20','j21-undo20','hint-locate','hint-revealed','hint-return','complete-reveal'])check(!!get(id),`必须画出的状态：${id}`);
  if(get('j04-undo'))check(same(['j04-initial','j04-placed','j04-undo'].map(id=>get(id).placed.length),[6,7,6]),'J04确切6→7→6');
  if(get('j21-undo20'))check(same(['j21-last','j21-place19','j21-place20','j21-undo20'].map(id=>[get(id).page,pageCount(get(id),puzzles.J21),get(id).placed.length]),[[7,7,0],[7,7,1],[6,6,2],[7,7,1]]),'J21确切7/7→7/7→6/6→撤销7/7');
  if(get('hint-locate')&&get('hint-revealed'))check(!get('hint-locate').assisted&&get('hint-revealed').assisted,'仅实际揭示答案时记辅助');
  if(get('hint-return'))check(get('hint-return').selected===null&&projectState(get('hint-return'),puzzles.J21).answerVisible,'手动回目标页恢复标记但不重选');
  if(get('j04-undo-snapshot'))check(get('j04-other-rotated').turns['J04-r3c1']===1&&get('j04-undo-snapshot').turns['J04-r3c1']===0,'撤销一并回退放置后的其他片旋转');
  for(const kind of ['wrong-slot','wrong-turn','occupied','outside','equidistant'])check(!!get(`drag-${kind}`)&&!!get(`return-${kind}`),`错误回弹前后：${kind}`);
  for(const [source,target]of [['hint-resumed','hint-resume-request'],['hint-other-selected','hint-rotate-request']]) {
    check(!!get(source)&&!!get(target)&&get(source).hint===null&&get(target).hint?.layer===1&&get(target).hint?.revision===get(target).revision,`${source}: 失效后主动重新请求第一层`);
  }
  if(get('save-hint-restored')) {
    check(['save-hint-only','save-hint-retrying'].every(id=>{const v=projectState(get(id),puzzles.J07);return !v.answerVisible&&v.hintPaperVisible&&!v.hintNeedsLocate&&v.answerTemporarilyHidden&&v.saveText;}),'保存警告和提示可分区并存，不能伪装跨页定位');
    check(projectState(get('save-hint-restored'),puzzles.J07).answerVisible&&same(get('save-hint-only').hint,get('save-hint-restored').hint),'保存成功恢复同一有效答案，不自动升层');
  }
  if(get('hint-teaching-closed'))check(!projectState(get('hint-teaching-open'),puzzles.J21).answerVisible&&projectState(get('hint-teaching-closed'),puzzles.J21).answerVisible&&same(get('hint-teaching-open').hint,get('hint-teaching-closed').hint),'首教收起恢复原提示会话及标记');
  check(get('teaching-menu')?.overlay==='menu'&&get('teaching-rules')?.overlay==='rules'&&get('teaching-review')?.overlay===null&&get('teaching-review')?.teachingMode==='open','回看链：菜单→玩法说明→主板短纸签');
  // Even a third-layer request during a failed save must not claim unseen assistance.
  let hidden=initialState('J21',puzzles.J21);
  for(const input of [{type:'page',page:7},{type:'select',id:'J21-r3c1'},{type:'save-failed'},{type:'hint'},{type:'hint-next'},{type:'hint-next'},{type:'hint-reveal'}])hidden=replayTransition(hidden,input,puzzles.J21);
  check(!hidden.assisted&&!projectState(hidden,puzzles.J21).answerVisible,'保存失败期间首次请求答案尚未揭示，不提前记辅助');
  check(hidden.hint?.located===false&&hidden.selected===null,'保存失败期间不得通过选中目标泄露具体一步');
  const recovered=replayTransition(hidden,{type:'saved'},puzzles.J21);
  check(!recovered.assisted&&!projectState(recovered,puzzles.J21).answerVisible&&recovered.selected===null,'保存恢复后仍须玩家主动揭示');
  const revealed=replayTransition(recovered,{type:'hint-reveal'},puzzles.J21);
  check(revealed.assisted&&projectState(revealed,puzzles.J21).answerVisible,'保存成功后再次主动揭示才记辅助');

  let guide=initialState('J04',puzzles.J04);
  guide=replayTransition(guide,{type:'open',overlay:'guide',page:2},puzzles.J04);
  check(guide.overlay==='guide'&&guide.guidePage===2,'玩法说明打开时记录当前页');
  const guided=replayTransition(guide,{type:'guide-page',page:5},puzzles.J04);
  check(guided.guidePage===5&&same(snapshot(guided),snapshot(guide)),'说明页点只切换说明页，不改变原局');
  const closedGuide=replayTransition(guided,{type:'close'},puzzles.J04);
  check(closedGuide.overlay===null&&closedGuide.guidePage===null&&same(snapshot(closedGuide),snapshot(guide)),'关闭说明回到原局并清理页状态');

  let samePage=initialState('J04',puzzles.J04);
  for(const input of [{type:'hint'},{type:'hint-next'},{type:'hint-next'}])samePage=replayTransition(samePage,input,puzzles.J04);
  check(samePage.hint?.layer===3&&!samePage.assisted&&!projectState(samePage,puzzles.J04).answerVisible,'同页第三层必须等待主动揭示');
  const pendingReveal={...samePage,hint:{...samePage.hint,located:false},selected:null,assisted:false};
  const explicitReveal=replayTransition(pendingReveal,{type:'hint-reveal'},puzzles.J04);
  check(explicitReveal.assisted&&projectState(explicitReveal,puzzles.J04).answerVisible,'hint-reveal才展示同页具体一步并记辅助');
  check(!!get('hint-arrived')&&!get('hint-arrived').assisted&&!projectState(get('hint-arrived'),puzzles.J21).answerVisible,'普通跨页到页只浏览，不揭示也不计辅助');

  const turnIds=['hint-turn-3','hint-turn-2','hint-turn-1','hint-turn-0'];
  check(turnIds.every(id=>!!get(id)),'必须存在同目标3→2→1→0连续转向见证');
  if(turnIds.every(id=>!!get(id))) {
    const frames=turnIds.map(id=>get(id));
    check(same(frames.map(s=>s.turns['J21-r4c0']),[1,2,3,0]),'同一J21目标从90°顺转三次归正');
    check(frames.every(s=>s.hint?.target==='J21-r4c0'&&projectState(s,puzzles.J21).answerVisible),'同目标合法转向保留具体一步');
    check(frames.every(s=>same(projectState(s,puzzles.J21).answerSlot,{row:4,col:0})),'同目标转向保持真实目标槽');
    check(frames.every((s,i)=>projectState(s,puzzles.J21).hintText===(i<3?`顺时针旋转${3-i}次，再拖到标记处`:'朝向已正确')),'转向后剩余次数3→2→1→0准确刷新');
  }
  if(get('hint-rotated'))check(!!get('hint-rotated').hint&&projectState(get('hint-rotated'),puzzles.J21).answerVisible,'已揭示同目标旋转不得清除旧答案');

  const previewStates=['j04-valid','drag-wrong-slot','drag-wrong-turn'].map(get).filter(Boolean);
  check(previewStates.length===3&&previewStates.every(s=>same(projectState(s,puzzles[s.puzzle]).dragPreview,{tone:'neutral',dash:[4,3],answerLeak:false})),'合法与非法拖动只使用同一种中性预览');

  for(const id of ['j04-hint-observe','j04-hint-relation','j04-hint-pending','j04-hint-revealed'])check(!!get(id),`J04三尺寸共用提示状态：${id}`);
  if(get('j04-hint-pending')&&get('j04-hint-revealed')) {
    check(!projectState(get('j04-hint-pending'),puzzles.J04).answerVisible&&!get('j04-hint-pending').assisted,'J04同页第三层待揭示不显示答案');
    check(projectState(get('j04-hint-revealed'),puzzles.J04).answerVisible&&get('j04-hint-revealed').assisted,'J04主动显示一步后才记辅助');
  }
  for(const id of ['j21-index-open','j21-index-current','j21-index-other','j21-index-five','j21-index-four','j21-index-five-restored'])check(!!get(id),`候选索引状态：${id}`);
  if(get('j21-index-current')&&get('j21-index-other')) {
    check(get('j21-index-current').selected==='J21-r1c2'&&get('j21-index-current').turns['J21-r1c2']===2,'索引选当前页保留选择与朝向');
    check(get('j21-index-other').selected===null&&get('j21-index-other').turns['J21-r1c2']===2,'索引选异页清选择但保留朝向');
  }
  if(get('j21-index-five')&&get('j21-index-four')&&get('j21-index-five-restored')) {
    check(projectState(get('j21-index-five'),puzzles.J21).indexAvailable&&!projectState(get('j21-index-four'),puzzles.J21).indexAvailable&&projectState(get('j21-index-five-restored'),puzzles.J21).indexAvailable,'索引入口5页出现→4页隐藏→撤销5页恢复');
    check(same(['j21-index-five','j21-index-four','j21-index-five-restored'].map(id=>[get(id).placed.length,get(id).page,pageCount(get(id),puzzles.J21)]),[[7,5,5],[8,4,4],[7,5,5]]),'索引阈值由真实合法落位和撤销形成');
  }
  return {passed:failures.length===0,checks,failures,puzzleCount:Object.keys(puzzles).length,stateCount:states.length};
}

export function validateMutations() {
  const mutations=[
    ['相邻接缝损坏',(p,s)=>{p.J04.pieces[0].edges.right*=-1;}],
    ['J04预置被删',(p,s)=>{s.find(v=>v.id==='j04-initial').placed.pop();}],
    ['离页选择残留',(p,s)=>{s.find(v=>v.id==='j07-away').selected='J07-r1c2';}],
    ['末页未夹紧',(p,s)=>{s.find(v=>v.id==='j21-place20').page=7;}],
    ['撤销未回退其他旋转',(p,s)=>{s.find(v=>v.id==='j04-undo-snapshot').turns['J04-r3c1']=1;}],
    ['跨页过早记辅助',(p,s)=>{s.find(v=>v.id==='hint-locate').assisted=true;}],
    ['提示沿用旧修订',(p,s)=>{s.find(v=>v.id==='hint-revealed').hint.revision++;}],
    ['跳过真实动作伪造进度',(p,s)=>{s.find(v=>v.id==='j04-placed').transitions[0].input={type:'rotate'};}],
  ];
  return mutations.map(([name,mutate])=>{const p=structuredClone(defaultPuzzles),s=structuredClone(defaultStates);mutate(p,s);const result=validateDesign(p,s);return {name,caught:!result.passed,failures:result.failures.length};});
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const report=validateDesign(defaultPuzzles,defaultStates),mutations=validateMutations();
  const grouped=groups.flatMap(g=>g.stateIds);
  const groupCoverage=unique(grouped)&&same([...grouped].sort(),defaultStates.map(s=>s.id).sort());
  console.log(JSON.stringify({...report,groupCoverage,mutations,scope:'设计数据与回放验证；不代表游戏运行、触控、存档IO或实体手机验收。'},null,2));
  if(!report.passed||!groupCoverage||mutations.some(m=>!m.caught))process.exitCode=1;
}
