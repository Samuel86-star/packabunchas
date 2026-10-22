// Design artifacts only. Nothing here is imported by a game catalog or build.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {LINKED_LEVELS} from '../../../demo/linked-level.js';
import {newAttempt,occupied,cabinsFor,validLayout,validCabinState,cabinTurnStatus,turnCabin,solve,complete} from '../../../demo/core.js';
import {planLinked,applyLinkedStep} from '../../../demo/linked-hint.js';

const entries=[
 {id:31,source:1,title:'船舱也会转身',role:'首次发现',focus:'先改变空缺，再摆伙伴',moment:'一次转动，两个常驻伙伴同时换位，新的凹口显露',cue:'只强调左上角真实旋转按钮',risk:'把常驻伙伴当作可拖对象',seconds:[20,45],prep:[]},
 {id:32,source:1,title:'顺路带上你',role:'短局巩固',focus:'普通伙伴也会随舱移动，不必一位位挪',moment:'已在舱内的三位一起转好，剩下两位连续落位',cue:'只在实际转动时描边本次携带的伙伴',risk:'以为只有常驻或重型伙伴能随舱转',seconds:[15,35],prep:[{type:'place',id:'D',pose:{x:2,y:0,r:2}}]},
 {id:33,source:2,title:'搭个顺风转盘',role:'重型首教',focus:'重型先装入，再借舱调头',moment:'自己按不动的朝向，随整舱咔哒转过去',cue:'重型D → 合法装载位 → 角上旋转；首次成功后退场',risk:'不断按底部旋转，却不知道要先装载',seconds:[35,70],prep:[]},
 {id:34,source:2,title:'先给大个子让个位',role:'顺序与恢复',focus:'先移开占着装载口的C，再装重型D',moment:'一次让位打开整条装载—调头—补位链',cue:'无效转动只描边跨界者；主动提示指向C与待命区',risk:'误以为重来才可恢复，或反复空转',seconds:[40,80],prep:[{type:'place',id:'C',pose:{x:2,y:0,r:1}}]},
 {id:35,source:3,title:'两边各就各位',role:'独立双舱',focus:'左右分别调整，不能只盯着一边',moment:'两边空缺先后对好，再连续放入四位',cue:'金/蓝框与各自角上按钮；只有实际移动的一侧有转动反馈',risk:'把两侧按钮当成同一操作的重复入口',seconds:[45,90],prep:[]},
 {id:36,source:4,title:'一转，两边到位',role:'反向联动',focus:'预测一次操作对两边的共同影响',moment:'一指带动两个方向，一次旋转替代上关的分别调整',cue:'第一次操作展示真实双向运动，随后恢复安静',risk:'把右舱反转当成操作错误',seconds:[25,55],prep:[]},
 {id:37,source:5,title:'这一边先别动',role:'固定首教',focus:'保留已经对好的一侧，只调整另一侧',moment:'点亮一块舱名锁牌；一边稳住，另一边单独归位',cue:'只指出可操作的舱名锁牌，成功固定后提示自由侧旋转',risk:'以为固定会锁住整船，或锁定就是通关条件',seconds:[50,100],prep:[]},
 {id:38,source:5,title:'最后再搭这座桥',role:'跨舱顺序',focus:'搭桥伙伴先让开接缝，双舱调整完再登船',moment:'移开阻挡 → 传动恢复 → 稳住一边 → 最后连上',cue:'失败描边D；主动提示为回收D，不把固定当作万能解法',risk:'把跨边阻挡误认为按钮失灵',seconds:[55,110],prep:[{type:'place',id:'D',pose:{x:1,y:2,r:1}}]},
 {id:39,source:6,title:'把伙伴接到尾舱',role:'分段接力',focus:'重型已调头；先保护左侧，再开出右侧接收位',moment:'从大舱到小尾舱的明确一次移交',cue:'首次移交可用主动提示看①源伙伴与②落点；不自动完成',risk:'重新转动重型，破坏已经准备好的朝向',seconds:[45,95],prep:[{type:'turn',index:0},{type:'turn',index:0},{type:'place',id:'D',pose:{x:1,y:1,r:0}},{type:'turn',index:1}]},
 {id:40,source:6,title:'满载，出发！',role:'综合收尾',focus:'自己完成开位、装载、调头、固定、移交和补齐',moment:'重型归位后连续补满；最后全船闭合、点火、升空',cue:'不叠加教程；主动提示仍给当前局面的真实下一步',risk:'最后阶段反复点提示而没有理解接力顺序',seconds:[75,150],prep:[]},
];
const snapshot=(level,a)=>({held:a.heldCabin,turns:[...a.cabinTurns],placements:structuredClone(a.placements),crew:level.pieces.filter(p=>a.placements[p.id]).map(p=>({id:p.id,color:p.color[0],heavy:!!p.heavy,locked:!!p.locked,cells:occupied(p,a.placements[p.id])}))});
function actionText(step,a,level){
 const side=cabinsFor(level).length===1?'中舱':step.index?'右舱':'左舱';
 if(step.type==='turn')return `转${side}一次`;
 if(step.type==='hold')return `${a.heldCabin===step.index?'解锁':'固定'}${side}`;
 if(step.type==='remove')return `把${step.id}移回待命区`;
 return `${a.placements[step.id]?'移动':'摆入'}${step.id} → (${step.pose.x},${step.pose.y})，朝向r${step.pose.r}`;
}
const candidates=[],checks=[];
for(const spec of entries){
 const level=structuredClone(LINKED_LEVELS[spec.source-1]),prepared=newAttempt(level);
 for(const step of spec.prep)assert(applyLinkedStep(level,prepared,step),`L${spec.id}: preparation`);
 assert.equal(prepared.heldCabin,null,'design seeds do not require an initial-held extension');
 level.id=spec.id;level.version=1;level.chapterId=4;level.title=spec.title;level.lesson=spec.focus;level.instruction=spec.focus;
 level.initialPlacements=structuredClone(prepared.placements);
 for(const p of level.pieces)p.initialRotation=prepared.rotations[p.id];
 const a=newAttempt(level);assert(validLayout(level,a.placements));assert(validCabinState(level,a));assert(!complete(level,a.placements));
 assert.equal(level.pieces.reduce((n,p)=>n+p.cells.length,0),level.board.length);
 const plan=planLinked(level,a);assert.equal(plan.status,'ready');
 const initialBlocked=cabinTurnStatus(level,a).blocked;
 const frames=[snapshot(level,a)],instructions=[];
 for(const step of plan.steps){instructions.push(actionText(step,a,level));assert(applyLinkedStep(level,a,step),`L${spec.id}: ${JSON.stringify(step)}`);assert(validLayout(level,a.placements));assert(validCabinState(level,a));frames.push(snapshot(level,a));}
 assert(complete(level,a.placements));
 const evidence={initialLegal:true,referenceCompletes:true,steps:plan.steps.length,searchNodes:plan.nodes,initialBlocked};
 // This deliberately tests a more generous static puzzle: ordinary partners may
 // rotate/rearrange freely. A negative result still proves a cabin turn needed.
 if(!level.pieces.some(p=>p.heavy)){
  const fixed=Object.fromEntries(level.pieces.filter(p=>p.locked).map(p=>[p.id,level.initialPlacements[p.id]]));
  evidence.withoutCabinTurns=solve(level,fixed).status;assert.equal(evidence.withoutCabinTurns,'unsolvable');
 }
 if(level.clutch){
  const coupledOnly={...level,clutch:false};const restricted=planLinked(coupledOnly,newAttempt(coupledOnly));
  evidence.withoutHolding=restricted.status;assert.equal(restricted.status,'unavailable','timeout is not an impossibility proof');
  // A stronger finite check: allow all movable crew, including heavy, arbitrary
  // rotations. Even this relaxed packing problem fails at every coupled pose.
  const relaxed=newAttempt(level);relaxed.placements=Object.fromEntries(level.pieces.filter(p=>p.locked).map(p=>[p.id,relaxed.placements[p.id]]));
  evidence.coupledRelaxation=[];
  for(let i=0;i<4;i++){
   const result=solve(level,relaxed.placements);assert.equal(result.status,'unsolvable');
   evidence.coupledRelaxation.push({turns:[...relaxed.cabinTurns],status:result.status});assert(turnCabin(level,relaxed));
  }
 }
 if(spec.id===32){assert.deepEqual(plan.steps[0],{type:'turn',index:0});assert(cabinTurnStatus(level,newAttempt(level)).carried.includes('D'));assert.deepEqual(frames[1].placements.D,frames.at(-1).placements.D);}
 if(spec.id===34||spec.id===38){assert(initialBlocked.length);assert.equal(plan.steps[0].type,'remove');}
 if(spec.id===39){assert(level.initialPlacements.D);assert.equal(level.initialPlacements.D.r,3);assert.equal(plan.steps[0].type,'hold');}
 candidates.push({...spec,level,referenceSteps:plan.steps,instructions,frames});checks.push({id:spec.id,...evidence});
}
const metadata={status:'design-only; not registered in any playable catalog',date:'2026-10-23',sourceCommit:'35e41e1',scope:'10 candidate layouts and legal reference routes; no human difficulty or enjoyment validation'};
await fs.writeFile(new URL('candidates.json',import.meta.url),JSON.stringify({...metadata,candidates:candidates.map(({frames,instructions,...c})=>c)},null,2)+'\n');
await fs.writeFile(new URL('validation.json',import.meta.url),JSON.stringify({...metadata,checks},null,2)+'\n');

function viewer(){
 const data=JSON.parse(document.getElementById('data').textContent),root=document.getElementById('levels');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 for(const c of data){
  const card=document.createElement('article');card.id='level-'+c.id;
  card.innerHTML=`<div class="eyebrow">${c.role} · ${c.level.width}×${c.level.height} · 参考路径${c.referenceSteps.length}步</div><h2>${c.id}　${c.title}</h2><p class="focus">${c.focus}</p><div class="board"></div><div class="status"></div><div class="buttons"><button class="prev">← 上一步</button><button class="reset">初始局面</button><button class="next">下一步 →</button></div><p class="action"></p><dl><dt>爽感节点</dt><dd>${c.moment}</dd><dt>引导</dt><dd>${c.cue}</dd><dt>观察重点</dt><dd>${c.risk}</dd></dl><details><summary>完整参考路径与初稿来源</summary><p>基于样板${c.source}。普通伙伴可能需要先用底部旋转调整朝向；这里的步数不计这些准备旋转，不是最少操作数。</p><ol>${c.instructions.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></details>`;
  root.append(card);let n=0;
  function draw(){
   const f=c.frames[n],l=c.level,u=36,ox=10,oy=30,w=l.width*u+20,h=l.height*u+42;
   let svg=`<svg role="img" aria-label="第${c.id}关，第${n}步后布局" viewBox="0 0 ${w} ${h}">`;
   l.board.forEach(([x,y])=>svg+=`<rect x="${ox+x*u+1}" y="${oy+y*u+1}" width="34" height="34" rx="3" fill="#21414b" stroke="#42616a"/>`);
   f.crew.forEach(p=>{p.cells.forEach(([x,y])=>svg+=`<rect x="${ox+x*u+2}" y="${oy+y*u+2}" width="32" height="32" rx="3" fill="${p.color}"/>`);const [x,y]=p.cells[0];svg+=`<text x="${ox+(x+.5)*u}" y="${oy+y*u+22}" text-anchor="middle" fill="#12333d" font-size="${p.heavy?11:14}" font-weight="700">${p.id}${p.heavy?'·重':p.locked?'·常':''}</text>`;});
   (l.cabins??[l.cabin]).forEach((cb,i)=>{const color=i?'#8bdafa':'#f6d181';svg+=`<rect x="${ox+cb.x*u}" y="${oy+cb.y*u}" width="${cb.size*u}" height="${cb.size*u}" rx="3" fill="none" stroke="${color}" stroke-width="${f.held===i?4:2}"/><text x="${ox+(cb.x+cb.size/2)*u}" y="18" text-anchor="middle" fill="${color}" font-size="11">${l.cabins?(i?'右舱':'左舱'):'中舱'}${f.held===i?' · 已固定':''}</text>`;});
   card.querySelector('.board').innerHTML=svg+'</svg>';
   const waiting=l.pieces.filter(p=>!f.placements[p.id]).map(p=>p.id+(p.heavy?'（重）':''));
   card.querySelector('.status').textContent=`${Object.keys(f.placements).length}/${l.pieces.length} 已登船 · 待命：${waiting.join('、')||'无'} · ${n}/${c.referenceSteps.length}步`;
   card.querySelector('.action').textContent=n<c.instructions.length?'下一步：'+c.instructions[n]:'已拼满。正式接入后才播放起飞与奖励。';
   card.querySelector('.prev').disabled=n===0;card.querySelector('.next').disabled=n===c.frames.length-1;
  }
  card.querySelector('.prev').onclick=()=>{n--;draw();};card.querySelector('.next').onclick=()=>{n++;draw();};card.querySelector('.reset').onclick=()=>{n=0;draw();};draw();
 }
}
const css=`*{box-sizing:border-box}body{margin:0;background:#0b222d;color:#e4f1ef;font:16px/1.65 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:32px 20px 70px}h1{font-size:clamp(28px,4vw,44px);line-height:1.2;margin:16px 0}h2{font-size:22px;margin:7px 0}.eyebrow{color:#ebc880;font-size:13px;letter-spacing:.04em}.intro{max-width:780px;color:#c1d9dc}.banner{padding:14px 18px;border-left:3px solid #eac775;background:#183641}.overview{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}a{color:#a6dfec}nav a{padding:5px 14px;background:#21424d;border-radius:6px;text-decoration:none}#levels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}article{padding:24px;background:#122f3a;border:1px solid #33515a;border-radius:14px;scroll-margin-top:20px}.focus{color:#fff0c8;min-height:2em}.board{max-width:350px;margin:20px auto 10px}.board svg{width:100%;display:block}.status{font-size:13px;color:#afced0}.buttons{display:flex;gap:8px;margin-top:16px}button{cursor:pointer;min-height:44px;padding:8px 14px;border:1px solid #628187;border-radius:7px;background:#234652;color:#fff;font:inherit;font-size:14px}button:disabled{opacity:.35;cursor:default}button.next{background:#e7ca87;color:#13323c;border-color:#e7ca87}.action{min-height:3.2em;color:#b6f1dc;font-size:14px}dt{font-size:12px;color:#9ebbc0;margin-top:12px}dd{margin:0;font-size:14px}details{margin-top:20px;font-size:13px}summary{cursor:pointer;color:#d8d3ae}.ui-proof{display:flex;gap:24px;align-items:center;margin:30px 0;padding:20px;border:1px solid #33515a;border-radius:14px}.ui-proof img{width:160px;border-radius:12px}.ui-proof p{max-width:620px}footer{margin-top:30px;color:#9abac0;font-size:14px}@media(max-width:700px){#levels{grid-template-columns:1fr}article{padding:18px}.ui-proof{align-items:flex-start}.ui-proof img{width:110px}.buttons{gap:5px}button{padding:8px 10px}}`;
const nav=candidates.map(c=>`<a href="#level-${c.id}">${c.id}</a>`).join('');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>第31—40关 · 联动船舱设计稿</title><style>${css}</style><main><div class="eyebrow">星际拼客 · 2026-10-23 · 设计 v1</div><h1>从转动船舱，到完成一整次接力</h1><p class="intro">31—34：单舱与重型。35—38：双舱、齿轮与固定。39：先练最后一棒。40：自己完成全程。32和36是有意安排的短局，40保留最高强度的满载反馈。</p><p class="banner"><strong>设计稿，尚未加入可玩关卡。</strong>十个候选局面的参考路径已经用当前规则执行并校验。下方是布局推演图，非新关卡游戏截图；点击“下一步”查看同一局面的变化。未进行真人难度或爽感测试。</p><nav class="overview">${nav}</nav><section class="ui-proof"><img src="../../../demo/validation/linked-lock-plates/320-L6-right-held.png" alt="现有第6关小屏实机浏览器截图，右舱锁牌贴框"><div><strong>已实现的操作基础</strong><p>角上按钮转舱；贴框的“左舱＋锁 / 右舱＋锁”直接控制对应一边。点击区向上扩展，不进入伙伴格子。此处截图来自现有六关样板，不代表31—40关已经可玩。</p><a href="../levels-31-40-design.md">详细设计与验收边界</a></div></section><div id="levels"></div><footer>标记：常＝常驻，只随舱移动；重＝可拖动但只能借船舱调头。坐标从左上(0,0)开始；r为基础形状顺时针旋转的次数。所有有效解都应接受，参考路径不应作为强制操作脚本。</footer></main><script type="application/json" id="data">${JSON.stringify(candidates).replace(/</g,'\\u003c')}</script><script>(${viewer.toString()})();</script></html>`;
await fs.writeFile(new URL('index.html',import.meta.url),html);
console.log(JSON.stringify({passed:true,levels:checks.map(c=>({id:c.id,steps:c.steps,withoutHolding:c.withoutHolding})),outputs:['candidates.json','validation.json','index.html']}));
