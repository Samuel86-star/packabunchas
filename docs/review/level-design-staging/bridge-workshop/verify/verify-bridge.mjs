import {readCards, writeReport} from '../../cards.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createBridge } from '../../../../../demo/phase-one/bridge.js';
import { path as findPath } from '../../../../../demo/fusion-lab/voxel-rules.js';

const file = path => new URL(path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
const blueprint = read('../00-blueprint-30.md');
// Only PRD and report links changed from the original locked blueprint
// SHA-256 2a0d80f6de8290c75980433f13b051a4c9f8b609508c861d1c866ece2117d4b4.
const blueprintHash = 'c5c9198dd473e409044fe40667534c942dd5013962a5751d00da10e8b14cbd41';
const cards = readCards(new URL('../', import.meta.url));
assert.equal(sha(blueprint), blueprintHash, '锁定蓝图发生变化');
const calibration = [1, 2, 3, 4, 5, 6, 9, 15, 19, 29];
const stageArg = process.argv.slice(2).find(arg=>arg.startsWith('--through-chapter='));
const chapter = stageArg ? Number(stageArg.split('=')[1]) : 5;
assert.ok(Number.isInteger(chapter) && chapter >= 1 && chapter <= 5, '章节须为 1 到 5');
const numbers = Array.from({length:30},(_,i)=>i+1).filter(n=>n<=chapter*6 || calibration.includes(n));
const pairCount = numbers.length*(numbers.length-1)/2;
function spec(n) {
  const row=blueprint.split('\n').find(line=>line.startsWith('| '+label(n)+' · ')).split('|').map(s=>s.trim());
  const [pieces,presets,volume]=row[4].split('／').map(Number);
  const lengths=row[6].split('／').map(route=>route==='直'?3:5);
  return {title:row[1].split(' · ')[1], difficulty:row[3],pieces,presets,volume,lengths,insight:row[7]};
}
const stems = numbers.map(n => 'ch' + Math.ceil(n / 6) + '-b' + String(n).padStart(2, '0'));
const key = JSON.stringify;
const check = (ok, note) => assert.ok(ok, note);
const bit = ([x,y,z]) => 1 << (x + 3*y + 9*z);
const mask = cells => cells.reduce((m, p) => m | bit(p), 0);
const upper = m => m >>> 9;
const lower = m => m & 511;
const axes = ['X','Y','Z'];
const flips = [[1,1],[-1,1],[1,-1],[-1,-1]];
const near = (a, b) => Boolean((((a & 219) << 1) | ((a & 438) >> 1) | (a << 3) | (a >> 3)) & b);
const interlock = (a, b) => Boolean((upper(a) & lower(b)) | (upper(b) & lower(a)));
const crossEaves = (a,b,c) => near(upper(c), upper(a)) && near(upper(c), upper(b));
const pop = n => n.toString(2).replaceAll('0','').length;
const pos = ([x,y,z]) => ({x,y,z});
const anchors = Array.from({length:18}, (_,i) => pos([i%3,Math.floor(i/3)%3,Math.floor(i/9)]));
const coords = m => anchors.filter(p => m & bit([p.x,p.y,p.z])).map(p => [p.x,p.y,p.z]);
const fmtPath = route => route.length ? route.map(p => '(' + p.join(',') + ')').join('→') : '断';
const fmtVisited = cells => cells.length ? '{' + cells.map(p => '(' + p.join(',') + ')').join('、') + '}' : '∅';
const label = n => 'B' + String(n).padStart(2,'0');
const diag = r => [r.upper.ok?'通':'断',r.lower.ok?'通':'断',r.count].join('／');

function rotateVector([x,y,z], axis) {
  if (axis === 'X') return [x,-z,y];
  if (axis === 'Y') return [z,y,-x];
  return [-y,x,z];
}

// Rotate the ordered coordinate frame, so a symmetric piece still gets 24 physical tests.
const frames = [[[1,0,0],[0,1,0],[0,0,1]]];
const frameKeys = new Set([key(frames[0])]);
for (const frame of frames) {
  for (const axis of axes) {
    const next = frame.map(p => rotateVector(p,axis));
    if (!frameKeys.has(key(next))) { frames.push(next); frameKeys.add(key(next)); }
  }
}
assert.equal(frames.length,24);
function turnBy(body, frame) {
  return body.map(p => [0,1,2].map(i => p.reduce((sum,v,j) => sum+v*frame[j][i],0)));
}
function normalized(body) {
  const mins=[0,1,2].map(i=>Math.min(...body.map(p=>p[i])));
  return body.map(p=>p.map((v,i)=>v-mins[i])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
}
const normKey = body => key(normalized(body));
const shapeKey = body => frames.map(f=>normKey(turnBy(body,f))).sort()[0];
const localFlip = (body,[sx,sy]) => body.map(([x,y,z])=>[sx*x,sy*y,z]);
const worldFlip = (body,[sx,sy]) => body.map(([x,y,z])=>[sx<0?2-x:x,sy<0?2-y:y,z]);
const boardMasks = (g,s) => g.IDS.map(id => mask(g.cells(s,id)));
function orientationOrbit(g,id,mode) {
  const start=g.level.initial.turns[id];
  if (mode==='固定初向') return [start];
  if (mode==='XYZ' || (mode==='仅 B 限 Z' && id!=='B')) return g.ORIENTATIONS[id].map((_,i)=>i);
  const orbit=[start];
  for (const r of orbit) {
    const next=g.rotation(id,r,'Z');
    if (!orbit.includes(next)) orbit.push(next);
  }
  return orbit;
}
function replay(g,start,actions,success,planar) {
  assert.equal(actions.at(-1)?.type,'trial');
  let state=start;
  for (const [i,a] of actions.entries()) {
    if (a.type==='trial') assert.equal(i,actions.length-1,'试跑须在回放末尾');
    else check(['rotate','place','return'].includes(a.type),'动作必须为合法局部编辑');
    if (planar && a.type==='rotate') assert.equal(a.axis,'Z');
    if (i===actions.length-1) {
      assert.equal(g.complete(state),false);
      assert.equal(g.inspect(state).ok,success);
    }
    const next=g.reduce(state,a);
    assert.equal(next.reason,undefined,key(a));
    check(g.validState(next.state),'回放产生了非法状态');
    if (a.type!=='trial') assert.equal(next.state.report,null);
    if (start.report) check(Object.keys(next.state.poses).length>0,'局部恢复必须保留台上的部件');
    state=next.state;
  }
  assert.deepEqual(state.report,g.inspect(state));
  assert.equal(g.complete(state),success);
  return state;
}

function canonicalBoard(masks) {
  return flips.map(f => masks.map(m => mask(worldFlip(coords(m),f))).sort((a,b)=>a-b).join(',')).sort()[0];
}
function enumerate(g,mode) {
  // Clearing *all* presets for enumeration is correct: all placed pieces are returnable.
  const state={...g.create(), poses:{}, report:null};
  const options=g.IDS.map(id=>{
    const turns=orientationOrbit(g,id,mode);
    const placements=[];
    for (const r of turns) for (const p of anchors) if (g.fits(state,id,p,r)) {
      const cells=g.ORIENTATIONS[id][r].map(([x,y,z])=>[x+p.x,y+p.y,z+p.z]);
      placements.push({r,p,m:mask(cells)});
    }
    assert.equal(new Set(placements.map(v=>v.m)).size,placements.length);
    return {turns,placements};
  });
  const result={options,boards:[],legal:0,ok:0,classes:new Set(),upperStraight:0,lowerStraight:0,
    shortCenter:0,noStack:0,noCross:0};
  function visit(i,used,masks) {
    if (i===g.IDS.length) {
      result.legal++;
      const report=g.inspect(state);
      check(report.geometry && report.count===i,'完整枚举的落位不合法');
      if (!report.ok) return;
      result.ok++;
      result.boards.push(masks);
      result.classes.add(canonicalBoard(masks));
      if ((upper(used)&56)===56) result.upperStraight++;
      if ((lower(used)&146)===0) result.lowerStraight++;
      if (upper(masks[1])&16) result.shortCenter++;
      if (i===3) {
        if (!interlock(masks[0],masks[1])) result.noStack++;
        if (!crossEaves(...masks)) result.noCross++;
      }
      return;
    }
    const id=g.IDS[i];
    for (const {r,p,m} of options[i].placements) {
      if (used&m) continue;
      state.poses[id]=p;
      state.turns[id]=r;
      visit(i+1,used|m,[...masks,m]);
    }
    delete state.poses[id];
  }
  visit(0,0,[]);
  return result;
}
function remainingFits(g,state,id) {
  const original=g.ORIENTATIONS[id][state.turns[id]];
  const index=new Map(g.ORIENTATIONS[id].map((body,r)=>[normKey(body),r]));
  let attempts=0, accepted=0, solutions=0;
  const distinct=new Set(), acceptedMasks=new Set();
  for (const f of frames) {
    const r=index.get(normKey(turnBy(original,f)));
    assert.notEqual(r,undefined,'物理转向与真实引擎不一致');
    distinct.add(r);
    for (const p of anchors) {
      attempts++;
      if (!g.fits(state,id,p,r)) continue;
      accepted++;
      const proposed={poses:{...state.poses,[id]:p},turns:{...state.turns,[id]:r},report:null};
      acceptedMasks.add(mask(g.cells(proposed,id)));
      if (g.inspect(proposed).ok) solutions++;
    }
  }
  assert.equal(attempts,432);
  assert.equal(distinct.size,index.size);
  return {attempts,accepted,solutions,distinct:distinct.size,distinctLegal:acceptedMasks.size};
}

function symmetrySignature(g,f,initial,omit) {
  const s=g.create();
  return g.IDS.map(id=>{
    const body=g.ORIENTATIONS[id][s.turns[id]].filter((_,i)=>!omit||omit.id!==id||omit.i!==i);
    if (!body.length) return 'empty';
    const flipped=localFlip(body,f);
    if (!initial) return shapeKey(flipped);
    return key([shapeKey(flipped),normKey(flipped),s.poses[id] ? mask(worldFlip(g.cells(s,id),f)) : '托盘']);
  }).sort().join('|'); // Sorting the per-piece tuples implements a single bijective ID permutation.
}
function symmetries(g) {
  return flips.map(f=>({shape:symmetrySignature(g,f,false),initial:symmetrySignature(g,f,true)}));
}
function oneVoxelApart(first,second) {
  if (first.IDS.length!==second.IDS.length) return false;
  const volume=g=>g.IDS.reduce((v,id)=>v+g.BASE[id].length,0);
  if (Math.abs(volume(first)-volume(second))!==1) return false;
  const [big,small]=volume(first)>volume(second)?[first,second]:[second,first];
  const target=symmetrySignature(small,flips[0],false);
  for (const f of flips) for (const id of big.IDS) for (let i=0;i<big.BASE[id].length;i++) {
    if (symmetrySignature(big,f,false,{id,i})===target) return true;
  }
  return false;
}

function grid(g,s,z) {
  const layer=Array(9).fill('·');
  for (const id of g.IDS) for (const [x,y,h] of g.cells(s,id)) if (z===h) layer[3*y+x]=id;
  return [0,3,6].map(i=>layer.slice(i,i+3).join('')).join('/');
}
function visibility(g,s) {
  const r=g.inspect(s);
  const total=boardMasks(g,s).reduce((a,b)=>a|b);
  const top=upper(total),foot=lower(total);
  // Projection down the vertical axis only; a failed route has no witness path.
  const pathMask=r.lower.route.reduce((m,[x,y])=>m|(1<<(x+3*y)),0);
  return [grid(g,s,1),grid(g,s,0),pop(top),pop(top&foot),r.lower.ok?pop(top&pathMask)+'/'+r.lower.route.length:'—'];
}

function caseChecks(n,g,w,t,h,solutions,errors) {
  const s=g.create(), full=solutions.XYZ, planar=solutions.Z;
  const a=boardMasks(g,w), b=boardMasks(g,t), fixed=boardMasks(g,h);
  const bad=g.inspect(t), good=g.inspect(w);
  const design=spec(n);
  const detail=['体积 '+good.volume+' 格'];
  check(good.geometry && bad.geometry);
  assert.equal(g.IDS.length,design.pieces);
  assert.equal(Object.keys(s.poses).length,design.presets);
  assert.ok(g.level.witness.slice(0,-1).length>0);
  assert.equal(good.volume,design.volume,'与锁定体积不符 '+label(n));
  assert.deepEqual([good.upper.route.length,good.lower.route.length],design.lengths);
  check(full.ok>0);
  if (n<19) check(planar.ok>0); else assert.equal(planar.ok,0);
  if (solutions['固定初向'] && ![1,4,7,10,16].includes(n)) {
    assert.equal(solutions['固定初向'].ok,0,'全件不转可以仅靠平移通关 '+label(n));
  }
  if (calibration.includes(n)) assert.equal(bad.count,n===9?2:g.IDS.length);
  const witnessEdits=g.level.witness.slice(0,-1);
  switch(n) {
    case 1:
      assert.deepEqual(witnessEdits.map(v=>v.type),['place']);
      assert.equal(a[0],boardMasks(g,s)[0]);
      check((lower(b[1])&2)!==0 && !bad.lower.ok);
      detail.push('预置保留，余件一次落位。错盘北口被占。');
      break;
    case 2:
      assert.equal(solutions['固定初向'].ok,0);
      assert.equal(a[0],boardMasks(g,s)[0]);
      assert.equal(witnessEdits.filter(x=>x.type==='rotate').length,1);
      assert.equal(witnessEdits.find(x=>x.type==='rotate').id,'B');
      check(!bad.upper.ok && bad.lower.ok);
      detail.push('双件固定各自初向、预置任搬，完整解 0。一次平转即可收尾。');
      break;
    case 3:
      check(bad.upper.ok && !bad.lower.ok && ((b[0]|b[1])&56)===56 && !((b[0]|b[1])&130));
      assert.equal(g.reduce(t,{type:'trial'}).reason,'unchanged');
      assert.equal(new Set(g.level.counterexample.recovery.slice(0,-1).map(v=>v.id)).size,1);
      detail.push('中排三格皆实，南北口均空。只改一件恢复。北口可达格 '+fmtVisited(bad.lower.visited)+'。');
      break;
    case 4: {
      check(witnessEdits.every(x=>x.type==='place') && !bad.upper.ok);
      const changed=g.IDS.filter((_,i)=>b[i]!==fixed[i]);
      assert.equal(changed.length,1);
      const id=changed[0];
      assert.deepEqual(h.poses[id],{...t.poses[id],z:t.poses[id].z+1});
      assert.equal(t.turns[id],h.turns[id]);
      detail.push('同片同朝向、同平面坐标只升一层；零转向见证。');
      break;
    }
    case 5:
      check(bad.upper.ok && !bad.lower.ok && (lower(b[1])&2));
      assert.equal(b[0],fixed[0]); assert.equal(upper(b[1]),upper(fixed[1]));
      assert.notEqual(lower(b[1]),lower(fixed[1]));
      assert.equal(g.rotation('B',g.rotation('B',t.turns.B,'Z'),'Z'),h.turns.B);
      detail.push('偏脚件半周前后上帽占格同集，错侧封北口，搭档不动。');
      break;
    case 6:
      check(bad.upper.ok && !bad.lower.ok && (upper(b[1])&16) && (upper(a[0])&16));
      assert.equal(full.shortCenter,0);
      detail.push('全轴允许短檐占上层中格的通解 0；错盘短檐可合法盖住中格并接通桥。');
      break;
    case 7: {
      assert.deepEqual(g.level.counterexample.actions,[{type:'trial'}]);
      check(bad.upper.ok&&bad.lower.ok&&bad.count===2);
      assert.deepEqual(witnessEdits.map(x=>x.type),['place']);
      const viable=anchors.filter(p=>g.fits(s,'C',p,s.turns.C) &&
        g.inspect({...s,poses:{...s.poses,C:p}}).ok);
      check(viable.length>=2);
      detail.push('双通 2/3；保留双预置和原朝向，尾件可直接安放 '+viable.length+' 处。');
      break;
    }
    case 8: {
      assert.deepEqual(a.map(m=>pop(upper(m)&56)),[1,1,1]);
      for(const m of a) {
        const rest=upper(a.reduce((u,v)=>u|v,0)^m);
        check(!findPath((x,y)=>Boolean(rest&(1<<(3*y+x))),[0,1],[2,1]).ok);
      }
      const caps=b.map(upper);
      const diagonals=coords(caps[1]).some(([x,y])=>coords(caps[2]).some(([u,v])=>Math.abs(x-u)===1&&Math.abs(y-v)===1));
      check(diagonals && near(caps[0],caps[1])&&!near(caps[1],caps[2]));
      check(!bad.upper.ok && bad.lower.ok && (caps.reduce((u,m)=>u|m)&40)===40);
      detail.push('三件分别占一格直桥；依次抽取均断桥。错盘中段与末段只有角接，桥头在、下路通。');
      break;
    }
    case 10: {
      const rejected=g.level.counterexample.rejectedAction, accepted=witnessEdits[0];
      assert.deepEqual(accepted,{...rejected,z:1}); assert.equal(rejected.z,0);
      const r=g.reduce(s,rejected);
      assert.equal(r.reason,'overlap'); assert.deepEqual(r.state,s);
      check(!bad.upper.ok && bad.lower.ok && bad.count===2);
      check((lower(a[0])&upper(a[2]))!==0 && witnessEdits.length===1);
      detail.push('同列下放被拒 overlap、原盘仍 2/3；只抬一层直接补桥试跑通过。');
      break;
    }
    case 11: {
      const ab=g.reduce(t,{type:'return',id:'C'}).state, partial=g.inspect(ab);
      check(partial.upper.ok&&partial.lower.ok&&partial.count===2);
      check(bad.upper.ok&&!bad.lower.ok&&bad.count===3);
      check((upper(b[0])&16)!==0 && (upper(a[1])&16)!==0);
      const test=remainingFits(g,ab,'C');
      check(test.accepted>0 && test.solutions===0);
      detail.push('固定错盘两件，余件 432 次检查中 '+test.accepted+' 次合法，归并 '+test.distinctLegal+' 个落点，完成 0。换短梁接中格有解。');
      break;
    }
    case 12: {
      for(const board of planar.boards) {
        const feet=board.map(lower);
        assert.deepEqual(feet.map(pop),[3,2,1]);
        check((feet[0]===73 && (feet[1]|feet[2])===292)||(feet[0]===292 && (feet[1]|feet[2])===73));
      }
      check(lower(b[0])===7 && !bad.lower.ok && bad.count===3);
      check((lower(b[1])&73 && lower(b[2])&292)||(lower(b[2])&73 && lower(b[1])&292));
      assert.equal(pop(lower(b[0]|b[1]|b[2])),6);
      detail.push('全部 '+planar.ok+' 个平转通解均为三格整脚独占一岸、另一岸由双脚加单脚填满。错盘三格空地互不成路。');
      break;
    }
    case 9: {
      assert.deepEqual(Object.keys(t.poses).sort(),['A','B']);
      check(bad.upper.ok && bad.lower.ok);
      const v=remainingFits(g,t,'C');
      assert.equal(v.accepted,0);
      detail.push('固定错盘 A/B，C 的 24×18 = '+v.attempts+' 次真实 fits 合法 0，覆盖 '+v.distinct+' 种不同形态。');
      break;
    }
    case 13:
      assert.equal(full.lowerStraight,0);
      assert.equal(solutions['固定初向'].ok,0);
      assert.equal(a[0],boardMasks(g,s)[0]);
      check(bad.lower.ok && !bad.upper.ok && !((b[0]|b[1])&146));
      assert.equal(good.upper.route.length,3); assert.equal(good.lower.route.length,5);
      check(witnessEdits.some(v=>v.type==='rotate'));
      detail.push('全轴下直0解；全件固定初向0解。保留短梁预置、平转弯檐一次得到上直下绕；错盘下直通但上桥断。');
      break;
    case 14: {
      assert.equal(full.upperStraight,0);
      assert.equal(solutions['固定初向'].ok,0);
      assert.equal(a[0],boardMasks(g,s)[0]);
      assert.equal(good.upper.route.length,5); assert.equal(good.lower.route.length,3);
      const top=upper(b[0]|b[1]);
      check(!bad.upper.ok && (top&40)===40);
      const west=findPath((x,y)=>Boolean(top&(1<<(x+3*y))),[0,1],[2,1]);
      const east=findPath((x,y)=>Boolean(top&(1<<(x+3*y))),[2,1],[0,1]);
      check(west.visited.some(p=>east.visited.some(q=>Math.abs(p[0]-q[0])===1&&Math.abs(p[1]-q[1])===1)));
      check(witnessEdits.some(v=>v.type==='rotate'));
      detail.push('全轴上直0解；全件固定初向0解。错盘两桥头均实，西东可达分量仅斜角相接；下路同时断，不声称其下路通。');
      break;
    }
    case 16: {
      assert.equal(a[0],boardMasks(g,s)[0]);
      check(witnessEdits.every(v=>v.type==='place'));
      assert.equal(lower(a[0]|a[1]),16);
      const leftBlocked=findPath((x,y)=>!(lower(a[0]|a[1])&(1<<(x+3*y)))&&!(x===0&&y===1),[1,0],[1,2]);
      const rightBlocked=findPath((x,y)=>!(lower(a[0]|a[1])&(1<<(x+3*y)))&&!(x===2&&y===1),[1,0],[1,2]);
      check(leftBlocked.ok&&rightBlocked.ok);
      assert.equal(leftBlocked.route.length,5);assert.equal(rightBlocked.route.length,5);
      check(bad.upper.ok&&!bad.lower.ok&&(lower(b[1])&2));
      assert.equal(t.turns.B,h.turns.B);
      assert.deepEqual(h.poses.B,{...t.poses.B,z:t.poses.B.z+1});
      detail.push('保留中央独脚，零转向。屏蔽左腰后 '+fmtPath(leftBlocked.route)+'；屏蔽右腰后 '+fmtPath(rightBlocked.route)+'。全轴下直另有 '+full.lowerStraight+' 解；蓝图本题只要求同局双侧可绕，接受其他解。');
      break;
    }
    case 17: {
      assert.equal(full.lowerStraight,0);assert.equal(solutions['固定初向'].ok,0);
      const foot=lower(b[0]|b[1]);
      check(bad.upper.ok&&!bad.lower.ok&&(foot&16)&&!(foot&130)&&(foot&1)&&(foot&256));
      check(Boolean((~foot)&5)&&Boolean((~foot)&320));
      const north=findPath((x,y)=>!(foot&(1<<(x+3*y))),[1,0],[1,2]);
      const south=findPath((x,y)=>!(foot&(1<<(x+3*y))),[1,2],[1,0]);
      check(!north.visited.some(p=>south.visited.some(q=>p[0]===q[0]&&p[1]===q[1])));
      check(b.some((m,i)=>(m&1)&&b.some((k,j)=>i!==j&&(k&256))));
      assert.equal(a[0],fixed[0]);assert.equal(b[0],fixed[0]);
      assert.equal(good.upper.route.length,3);assert.equal(good.lower.route.length,5);
      detail.push('全轴下直0解、全件固定初向0解。错盘西北与东南各由不同件占住，南北口均空且各有空邻格，两端可达区不交。只回槽平转偏脚件并重放恢复。');
      break;
    }
    case 18: {
      assert.equal(full.lowerStraight,0);assert.equal(solutions['固定初向'].ok,0);
      assert.deepEqual(a.map(m=>pop(lower(m))),[2,1,1]);
      const double=coords(lower(a[0]));
      assert.equal(Math.abs(double[0][0]-double[1][0])+Math.abs(double[0][1]-double[1][1]),1);
      const used=lower(a.reduce((m,x)=>m|x,0));
      const routeMask=good.lower.route.reduce((m,p)=>m|(1<<(p[0]+3*p[1])),0);
      assert.equal(used,511^routeMask);assert.equal(good.lower.route.length,5);
      const poses={...t.poses};delete poses.A;
      const partial={...t,poses,report:null};
      const v=remainingFits(g,partial,'A');check(v.accepted>0);assert.equal(v.solutions,0);
      check(bad.upper.ok&&!bad.lower.ok&&Boolean(lower(b[1])&40));
      assert.equal(b[0],fixed[0]);assert.equal(b[2],fixed[2]);
      detail.push('双脚相邻，成功下脚2+1+1恰为五格弯道补集。全轴下直0解、固定初向0解。固定错盘单脚与中心檐，双脚件24×18='+v.attempts+'次，合法'+v.accepted+'次（'+v.distinctLegal+'个不同摆法），完成0。移动误占侧腰的单脚原盘恢复。');
      break;
    }
    case 15:
      check(bad.upper.route.length===5 && !bad.lower.ok && !((b[0]|b[1])&130));
      assert.equal(full.upperStraight,0); assert.equal(full.lowerStraight,0);
      detail.push('全轴上直 '+full.upperStraight+' 解、下直 '+full.lowerStraight+' 解。错盘北南口皆空。');
      break;
    case 20: {
      assert.equal(a[0],boardMasks(g,s)[0]);
      assert.equal(b[0],a[0]); assert.equal(fixed[0],a[0]);
      const wr=g.level.witness.filter(x=>x.type==='rotate');
      const tr=g.level.counterexample.actions.filter(x=>x.type==='rotate');
      assert.equal(wr.length,1); assert.equal(tr.length,1);
      assert.equal(wr[0].id,'B'); assert.equal(tr[0].id,'B');
      assert.equal(wr[0].axis,'X'); assert.equal(tr[0].axis,'Y');
      assert.deepEqual(w.poses.B,t.poses.B);
      check(bad.upper.ok && !bad.lower.ok && (lower(b[1])&2));
      check((lower(a[1])&130)===0);
      detail.push('同一持件初向分别只作一次 X／Y 四分之一翻，锚点相同，两态皆合法；错翻底脚封北口，正确翻法让路。纯 Z 全空间 0。');
      break;
    }
    case 21: {
      const az=new Set(planar.options[0].placements.map(p=>p.m));
      const bz=new Set(planar.options[1].placements.map(p=>p.m));
      const onlyA=full.boards.filter(m=>bz.has(m[1])).length;
      const onlyB=full.boards.filter(m=>az.has(m[0])).length;
      assert.equal(onlyA,0); assert.equal(onlyB,0);
      check(bad.lower.ok && !bad.upper.ok && bz.has(b[1]));
      assert.equal(b[0],a[0]); assert.equal(fixed[0],a[0]);
      detail.push('仅 A 可翻而 B 限初向纯 Z：'+onlyA+' 解；仅 B 可翻而 A 限初向纯 Z：'+onlyB+' 解。反例大檐已翻好，小檐保留原上下关系，缺东桥头；只翻修小檐恢复。');
      break;
    }
    case 22: {
      assert.equal(a[0],boardMasks(g,s)[0]);
      assert.equal(bad.count,1); check(!bad.upper.ok && bad.lower.ok);
      const edits=g.level.witness.slice(0,-1);
      assert.deepEqual(edits.map(a=>a.type),['rotate','place']);
      assert.equal(edits[0].id,'B'); assert.equal(edits[0].axis,'Y');
      assert.equal(edits[1].z,1);
      let checks=0;
      for(const r of planar.options[1].turns) {
        assert.equal(Math.max(...g.ORIENTATIONS.B[r].map(c=>c[2]))+1,3);
        for(const p of anchors) {
          const before={...t,turns:{...t.turns,B:r},report:null};
          const reject=g.reduce(before,{type:'place',id:'B',...p});
          assert.equal(reject.reason,'thick'); assert.strictEqual(reject.state,before); checks++;
        }
      }
      const rejected=g.reduce(t,g.level.counterexample.rejectedAction);
      assert.equal(rejected.reason,'thick'); assert.strictEqual(rejected.state,t);
      detail.push('竖三杆初向及平转均高三格；'+checks+' 次真实落位均 thick 拒绝且状态不变。合法反例直接试跑，拒绝动作另存 rejectedAction。保留岸件，单翻后落上层完成。');
      break;
    }
    case 23: {
      assert.equal(full.lowerStraight,0);
      check(bad.upper.ok && !bad.lower.ok && !((b[0]|b[1])&130));
      assert.equal(b[0],a[0]); assert.equal(fixed[0],a[0]);
      assert.equal(new Set(g.level.counterexample.recovery.slice(0,-1).map(x=>x.id)).size,1);
      const wrongZ=[t.turns.B];
      for(const r of wrongZ) {const next=g.rotation('B',r,'Z');if(!wrongZ.includes(next))wrongZ.push(next);}
      check(!wrongZ.includes(h.turns.B),'恢复需要真实改变上下关系');
      detail.push('纯 Z 0；全轴强制下直 '+full.lowerStraight+' 解。成功及错翻均两件齐、上桥通、北南口空。错盘北侧可达 '+fmtVisited(bad.lower.visited)+'，只翻修乙即可恢复东侧五格回弯。');
      break;
    }
    case 24: {
      // A second, horizontal-flips-only path reaches the identical failed pose.
      const wrongFlips=['Y','Y','X'].map(axis=>({type:'rotate',id:'A',axis}));
      const failedPlacements=g.level.counterexample.actions.filter(a=>a.type!=='rotate');
      const flipped=replay(g,g.create(),[...wrongFlips,...failedPlacements],false,false);
      assert.deepEqual(flipped,t);
      assert.equal(full.upperStraight,0);
      assert.equal(good.upper.route.length,5); assert.equal(good.lower.route.length,3);
      const removals=g.IDS.map(id=>{const poses={...w.poses};delete poses[id];return g.inspect({...w,poses,report:null}).upper.ok;});
      assert.deepEqual(removals,[false,false,false]);
      check(bad.lower.ok && !bad.upper.ok);
      assert.equal(upper(b.reduce((m,v)=>m|v,0))&40,32,'批准反例：东桥头在，西桥头缺');
      check(near(upper(b[1]),upper(b[2])) && !near(upper(b[1]),upper(b[0])),'最后的短檐只与东侧短檐共边');
      assert.notEqual(w.turns.A,t.turns.A);
      const lastPlace=g.level.counterexample.actions.filter(x=>x.type==='place').at(-1);
      assert.equal(lastPlace.id,'B');
      assert.equal(b[0],fixed[0]); assert.equal(b[2],fixed[2]);
      assert.deepEqual([...new Set(g.level.counterexample.recovery.slice(0,-1).map(x=>x.id))],['B']);
      detail.push('纯 Z 0、全轴上直 '+full.upperStraight+'。九格厚肩与两枚单格短檐共同接出五格外绕，取去任一件皆断桥。按制作人批准采用单端缺口：错向厚肩和两短檐装齐，下路通，西桥头仍空；末装短檐只接东檐。另一路三次水平翻面可复演完全相同的错盘。保留厚肩及东檐，只移西檐即可沿另一外侧完成。');
      break;
    }
    case 19: {
      const init=g.inspect(s);
      check(!init.upper.ok && init.lower.ok);
      assert.deepEqual(w.poses,s.poses); assert.equal(witnessEdits.length,1);
      check(witnessEdits[0].type==='rotate' && ['X','Y'].includes(witnessEdits[0].axis));
      detail.push('初态下路 '+fmtPath(init.lower.route)+'。原锚单翻，随后主动试跑。');
      break;
    }
    case 25: {
      const initialA=boardMasks(g,s)[0], anchor=s.poses.A;
      const sameAnchor=m=>{
        const p=full.options[0].placements.find(v=>v.m===m).p;
        return p.x===anchor.x&&p.y===anchor.y&&p.z===anchor.z;
      };
      const locked=full.boards.filter(v=>sameAnchor(v[0])).length;
      assert.equal(locked,0);
      assert.notDeepEqual(w.poses.A,anchor);
      assert.equal(b[0],initialA);
      detail.push('桥座锚点限初始坐标、朝向全开，完整解 '+locked+'；放开平移有解。错盘保留原桥座，恢复不清空台面。');
      break;
    }
    case 26: {
      const both=(x,y)=>Boolean((upper(x)&lower(y))&&(upper(y)&lower(x)));
      const missing=full.boards.filter(v=>!both(v[0],v[1])).length;
      assert.equal(missing,0); check(both(a[0],a[1]));
      check(!both(b[0],b[1])&&!bad.upper.ok);
      check(interlock(b[0],b[1]));
      detail.push('全轴禁止双向上下叠序，完整解 '+missing+'。错盘只有单向异主叠格且桥面缺口，恢复形成两列相反归属。制作人已锁定 12 格；11 格原预算的反证见第 3 节。');
      break;
    }
    case 27: {
      const mirrorHats=(x,y)=>Boolean(upper(x))&&mask(worldFlip(coords(x&~511),[-1,1]))===(y&~511);
      const retained=full.boards.filter(v=>mirrorHats(v[0],v[1])).length;
      assert.equal(retained,0);
      const initial=boardMasks(g,s);
      check(mirrorHats(initial[0],initial[1])&&mirrorHats(b[0],b[1]));
      check(bad.upper.ok&&!bad.lower.ok&&!mirrorHats(a[0],a[1]));
      detail.push('两预置上帽左右镜像；补扣后上通下断。全轴保留镜像上帽、放开脚向位置的完整解 '+retained+'；成功见证破对称。');
      break;
    }
    case 28: {
      const initial=boardMasks(g,s);
      const keepBoth=full.boards.filter(v=>v[0]===initial[0]&&v[1]===initial[1]).length;
      const keepGood=full.boards.filter(v=>v[0]===initial[0]).length;
      const keepBad=full.boards.filter(v=>v[1]===initial[1]).length;
      assert.equal(keepBoth,0); assert.equal(keepBad,0); check(keepGood>0);
      assert.equal(a[0],initial[0]); assert.equal(b[0],initial[0]); assert.equal(b[1],initial[1]);
      check(witnessEdits.every(v=>v.id!=='A'));
      check(witnessEdits.filter(v=>v.type==='rotate').every(v=>v.id==='B'));
      detail.push('同留两预置／只留好件／只留错件的全轴完成解 '+[keepBoth,keepGood,keepBad].join('／')+'。见证保留好件，只翻修另一件再补扣。');
      break;
    }
    case 30: {
      const half=m=>mask(worldFlip(coords(m),[-1,-1]));
      assert.deepEqual(g.BASE.B,g.BASE.C);
      assert.equal(half(a[0]),a[0]); assert.equal(half(a[1]),a[2]);
      assert.equal(a[0],boardMasks(g,s)[0]);
      assert.equal(t.turns.B,t.turns.C);
      detail.push('保留中心扣；成功盘绕竖轴半周，两翼互换、中心扣自映。反例两翼同朝向平移仍未双通；其他合法解照常收录。');
      break;
    }
    case 29: {
      assert.equal(full.lowerStraight,0); assert.equal(full.noStack,0); assert.equal(full.noCross,0);
      assert.equal(solutions['仅 B 限 Z'].ok,0);
      assert.equal(upper(b[1]),upper(fixed[1]));
      assert.notEqual(lower(b[1]),lower(fixed[1]));
      assert.equal(new Set(g.level.counterexample.recovery.slice(0,-1).map(x=>x.id)).size,1);
      check(bad.upper.ok && !bad.lower.ok && !((b[0]|b[1]|b[2])&130) && interlock(b[0],b[1]) && crossEaves(...b));
      const v=remainingFits(g,t,'C');
      assert.equal(v.solutions,0);
      const removals=g.IDS.map(id=>{
        const poses={...w.poses}; delete poses[id];
        return g.inspect({...w,poses,report:null}).upper.ok;
      });
      assert.deepEqual(removals,[false,true,false]);
      assert.equal(b[0],fixed[0]); assert.equal(b[2],fixed[2]);
      assert.equal(fixed[1],a[1]); assert.deepEqual(t.poses.B,h.poses.B);
      assert.ok(g.level.counterexample.recovery.some(x=>x.id==='B' && x.type==='rotate' && ['X','Y'].includes(x.axis)));
      assert.equal(g.level.status,'approved-calibration');
      detail.push('纯 Z／下直／禁厚件异主叠格／禁薄扣上层同时共边的完整解依次为 '+[planar.ok,full.lowerStraight,full.noStack,full.noCross].join('／')+
        '。固定错盘两厚件再放薄扣，物理转向计 '+v.accepted+' 次合法（归并后 '+v.distinctLegal+' 个摆法）、0 个完成。只准 B 平转且放开 A/C 全轴仍为 0 解。移除 A／B／C 的上桥结果为 '+removals.map(x=>x?'通':'断').join('／')+'。');
    }
  }
  check(detail.length>1,'缺少专项验算：'+label(n));
  return detail.join('。');
}

function validateLevel(n,stem) {
  const raw=read('../levels/'+stem+'.json');
  const l=JSON.parse(raw);
  assert.equal(l.localId,stem);
  assert.equal(l.id,'bridge:'+String(n).padStart(2,'0'));
  assert.equal(l.optimal,'unproven'); assert.equal(l.humanPlaytest,'not-run');
  const blueprintRow=blueprint.split('\n').find(v=>v.startsWith('| '+label(n)+' · ')).split('|').map(v=>v.trim());
  assert.equal(l.title,blueprintRow[1].split(' · ')[1]); assert.equal(l.difficulty,blueprintRow[3]);
  const card=cards.get(stem);
  assert.equal((card.match(/^##\s+/gm)??[]).length,8);
  assert.equal(l.hintScope,'initial-state-only');
  assert.deepEqual(l.hints.action,l.witness[0],'具体一步的结构化动作应沿用同一条已复演见证');
  for (const field of ['observation','relation','stepText']) {
    const value=l.hints[field];
    check(typeof value==='string' && value.length>3 && !/[a-zA-Z0-9轴]|坐标|锚点|索引/.test(value),'玩家提示不得包含英文字段或轴名');
    check(card.includes(value),'题卡与 JSON 提示不一致 '+stem+' '+field);
  }
  const g=createBridge(l);
  assert.deepEqual(g.IDS,spec(n).pieces===3?['A','B','C']:['A','B']);
  check(g.validState(g.create())&&!g.complete(g.create()));
  for (const id of Object.keys(l.initial.poses)) {
    check(!g.reduce(g.create(),{type:'return',id}).reason,'预置应能拿起');
  }
  const w=replay(g,g.create(),l.witness,true,n<19);
  const t=replay(g,g.create(),l.counterexample.actions,false,n<19);
  const h=replay(g,t,l.counterexample.recovery,true,n<19);
  const modes=['Z','XYZ'];
  modes.unshift('固定初向');
  if (n===29) modes.push('仅 B 限 Z');
  const solutions=Object.fromEntries(modes.map(mode=>[mode,enumerate(g,mode)]));
  const exceptions=[];
  const message=caseChecks(n,g,w,t,h,solutions,exceptions);
  return {n,stem,l,g,w,t,h,solutions,exceptions,message,hash:sha(raw),sym:symmetries(g)};
}

// Independent design-space audit. Masks encode x + 3*y + 9*z. Every submask
// is a possible ownership assignment; connectivity is six-neighbour in 3D.
function designSpace() {
  const size=1<<18;
  const neighbors=anchors.map(p=>anchors.reduce((bits,q,i)=>
    bits | (Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+Math.abs(p.z-q.z)===1 ? 1<<i : 0),0));
  const connected=new Uint8Array(size), volume=new Uint8Array(size);
  for (let m=1;m<size;m++) {
    volume[m]=1+volume[m & (m-1)];
    let seen=m & -m, pending=seen;
    while (pending) {
      const bit=pending & -pending;
      const next=neighbors[31-Math.clz32(bit)] & m & ~seen;
      seen|=next;
      pending=(pending^bit)|next;
    }
    connected[m]=Number(seen===m);
  }
  const route=(m,solid,start,end)=>findPath((x,y)=>Boolean(m & (1<<(x+3*y)))===solid,start,end).ok;
  const up=Array.from({length:512},(_,m)=>route(m,true,[0,1],[2,1]));
  const low=Array.from({length:512},(_,m)=>route(m,false,[1,0],[1,2]));
  const b15={layouts:0,splits:0,connected:0,pairs:0,forced:0,traps:0};
  const b29=Array.from({length:16},()=>({layouts:0,essentialOverlap:0,all:0}));
  const pairKeys=new Set(), shapeByMask=new Map(), orbits=new Map();
  const peakCandidates=new Map([10,11].map(v=>[v,new Map()]));
  const fitBudget=[];
  const planarBodies=new Map();
  function isThin(m) {
    if (!planarBodies.has(m)) {
      const cells=coords(m);
      planarBodies.set(m,[0,1,2].some(i=>cells.every(p=>p[i]===cells[0][i])));
    }
    return planarBodies.get(m);
  }
  function physicalPlacements(m) {
    if (shapeByMask.has(m)) return shapeByMask.get(m);
    const body=coords(m), signature=shapeKey(body);
    if (!orbits.has(signature)) {
      const placements=new Set();
      for (const f of frames) {
        const rotated=normalized(turnBy(body,f));
        for (const p of anchors) {
          const cells=rotated.map(([x,y,z])=>[x+p.x,y+p.y,z+p.z]);
          if (cells.every(([x,y,z])=>x<3&&y<3&&z<2)) placements.add(mask(cells));
        }
      }
      orbits.set(signature,placements);
      for (const p of placements) shapeByMask.set(p,signature);
    }
    return signature;
  }
  // Any usable B24 has a lower straight lane, an upper detour, and three
  // contributing pieces. Group every connected split by its true rotation orbit.
  function examineCornerBudget() {
    const groupsByVolume=new Map(), examined=new Map();
    for(let used=1;used<size;used++){
      const cap=upper(used),foot=lower(used), v=volume[used];
      if(!up[cap] || (cap&16) || (foot&146)) continue;
      if(!groupsByVolume.has(v))groupsByVolume.set(v,{layouts:0,cuts:0,groups:new Map()});
      const row=groupsByVolume.get(v);
      row.layouts++;
      for(let a=(used-1)&used;a;a=(a-1)&used){
        if(!connected[a] || !upper(a)) continue;
        const rest=used^a;
        for(let b=(rest-1)&rest;b;b=(b-1)&rest){
          const c=rest^b;
          if(a>b || b>c || !connected[b] || !connected[c] || !upper(b) || !upper(c))continue;
          row.cuts++;
          const shapes=[a,b,c].map(physicalPlacements).sort();
          row.groups.set(key(shapes),shapes);
        }
      }
    }
    for(const [v,row] of groupsByVolume){
      let forced=0, openEndsTrap=0;
      for(const shapes of row.groups.values()){
        const [aa,bb,cc]=shapes.map(s=>orbits.get(s));
        let straight=false, trap=false;
        search: for(const a of aa)for(const b of bb){
          if(a&b)continue;
          for(const c of cc){
            const ab=a|b;
            if(ab&c)continue;
            const used=ab|c, cap=upper(used);
            if(!low[lower(used)])continue;
            if((cap&56)===56){straight=true;break search;}
            if((cap&40)===40 && !up[cap])trap=true;
          }
        }
        if(!straight){forced++;if(trap)openEndsTrap++;}
      }
      examined.set(v,{layouts:row.layouts,cuts:row.cuts,groups:row.groups.size,forced,openEndsTrap});
    }
    return [...examined].sort((a,b)=>a[0]-b[0]);
  }
  function inspectPair(a,b) {
    const sa=physicalPlacements(a), sb=physicalPlacements(b);
    const pair=key([sa,sb].sort());
    if (pairKeys.has(pair)) return;
    pairKeys.add(pair);
    b15.pairs++;
    let straight=false, trap=false;
    for (const x of orbits.get(sa)) for (const y of orbits.get(sb)) {
      if (x&y) continue;
      const used=x|y, top=upper(used), foot=lower(used);
      if (!up[top]) continue;
      if (low[foot]) {
        if ((top&16) || !(foot&16)) straight=true;
      } else if (!(top&16) && !(foot&130)) trap=true;
    }
    if (!straight) { b15.forced++; if (trap) b15.traps++; }
  }
  for (let used=1;used<size;used++) {
    const top=upper(used), foot=lower(used), v=volume[used];
    if (!low[foot] || !(foot&16) || !up[top]) continue;
    if (v===9 && !(top&16)) {
      b15.layouts++;
      for (let a=(used-1)&used;a;a=(a-1)&used) {
        const b=used^a;
        if (a>b) continue;
        b15.splits++;
        if (!connected[a] || !connected[b]) continue;
        b15.connected++;
        inspectPair(a,b);
      }
    }
    // A successful board must take part in this synthesis pass. Retain all
    // silhouettes, including plates standing on edge and both possible detours.
    if (peakCandidates.has(v)) {
      const groups=peakCandidates.get(v);
      for (let c=used;c;c=(c-1)&used) {
        if (!connected[c] || !isThin(c)) continue;
        const rest=used^c;
        for (let a=(rest-1)&rest;a;a=(a-1)&rest) {
          const b=rest^a;
          if (a>b || !connected[a] || !connected[b] || !lower(a) || !upper(a) || !lower(b) || !upper(b)) continue;
          if (!interlock(a,b) || !crossEaves(a,b,c)) continue;
          const shape=[physicalPlacements(a),physicalPlacements(b)].sort();
          shape.push(physicalPlacements(c));
          groups.set(key(shape),shape);
        }
      }
    }
    const stat=b29[v];
    stat.layouts++;
    // No thin-piece restriction here. Even a bent nonplanar C may span both layers.
    for (let c=used;c;c=(c-1)&used) {
      const rest=used^c;
      if (!connected[c] || up[upper(rest)]) continue;
      for (let a=(rest-1)&rest;a;a=(a-1)&rest) {
        const b=rest^a;
        if (a>b || !connected[a] || !connected[b]) continue;
        if (up[upper(a|c)] || up[upper(b|c)] || !interlock(a,b)) continue;
        stat.essentialOverlap++;
        if (crossEaves(a,b,c)) stat.all++;
      }
    }
  }
  assert.deepEqual(b15,{layouts:77,splits:19635,connected:337,pairs:104,forced:12,traps:0});
  check(b29.every(s=>s.all===0),'发现满足 B29 原附加条件的构形，应优先重新选题');
  for (const [volume,groups] of peakCandidates) {
    let forced=0, interiorTrap=0;
    for (const shapes of groups.values()) {
      const [aa,bb,cc]=shapes.map(s=>orbits.get(s));
      let bypass=false, trap=false;
      search: for (const a of aa) for (const b of bb) {
        if (a&b) continue;
        for (const c of cc) {
          if ((a|b)&c) continue;
          const used=a|b|c, foot=lower(used);
          if (!up[upper(used)]) continue;
          const coupled=interlock(a,b) && crossEaves(a,b,c);
          if (low[foot] && (!(foot&16) || !coupled)) {
            bypass=true;
            break search;
          }
          if (!low[foot] && !(foot&130) && coupled) trap=true;
        }
      }
      if (!bypass) { forced++; if (trap) interiorTrap++; }
    }
    fitBudget.push([volume,groups.size,forced,interiorTrap]);
  }
  assert.deepEqual(fitBudget,[[10,97,0,0],[11,317,1,0]]);
  return {b15,b29,fitBudget,cornerBudgets:examineCornerBudget()};
}

// Optional design-space certificate: complete 11-voxel impossibility under B26's straight/straight witness.
function verifyB26ElevenVoxelConflict() {
  const adjacent=anchors.map(p=>anchors.reduce((m,q,i)=>m|(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+Math.abs(p.z-q.z)===1?1<<i:0),0));
  const connected=m=>{
    let seen=m&-m, pending=seen;
    while(pending){const b=pending&-pending; pending^=b; const n=adjacent[31-Math.clz32(b)]&m&~seen; seen|=n; pending|=n;}
    return seen===m;
  };
  const pairs=new Map(); let layouts=0,splits=0;
  for(let used=1;used<(1<<18);used++) {
    if(pop(used)!==11||(upper(used)&56)!==56||(lower(used)&146)!==0)continue;
    layouts++;
    for(let x=(used-1)&used;x;x=(x-1)&used){
      const y=used^x;
      if(x>y||!(upper(x)&lower(y))||!(upper(y)&lower(x))||!connected(x)||!connected(y))continue;
      splits++;
      const bodies=[normalized(coords(x)),normalized(coords(y))], signature=bodies.map(shapeKey).sort().join('|');
      if(pairs.has(signature))continue;
      const g=createBridge({id:'bridge:26',rulesVersion:'bridge-voxel-1',revision:1,bounds:[3,3,2],
        routes:[{key:'lower',z:0,start:[1,0],end:[1,2],solid:false},{key:'upper',z:1,start:[0,1],end:[2,1],solid:true}],
        pieces:{A:bodies[0],B:bodies[1]},initial:{poses:{},turns:{A:0,B:0}}});
      const result=enumerate(g,'XYZ');
      const bypass=result.boards.filter(([a,b])=>!((upper(a)&lower(b))&&(upper(b)&lower(a))));
      assert.equal(result.ok,4); assert.equal(bypass.length,2);
      pairs.set(signature,{pieces:g.BASE,solutions:result.ok,bypass:bypass.length,witness:bypass[0]});
    }
  }
  assert.equal(layouts,495);assert.equal(splits,20);assert.equal(pairs.size,10);
  return {layouts,splits,pairs:[...pairs.values()]};
}

const results=numbers.map((n,i)=>validateLevel(n,stems[i]));
const skeletonHash=sha(results.filter(r=>calibration.includes(r.n)).map(r=>key(r.l.pieces)).join('\n'));
assert.equal(skeletonHash,'4940ee00bd7872bcf2838755c8f5954c21aef319267e73407325e81dc635e4d8','Batch 1 形体改变');
for(const r of results.filter(r=>[5,6,9,15].includes(r.n))){
  const changed=r.g.IDS.filter(id=>r.w.turns[id]!==r.l.initial.turns[id]);
  assert.ok(changed.length>=1 && changed.length<=2);
  assert.ok(changed.every(id=>orientationOrbit(r.g,id,'Z').includes(r.w.turns[id])));
}
const space=designSpace();
const oldB26=verifyB26ElevenVoxelConflict();
assert.ok(space.cornerBudgets.every(([,v])=>v.openEndsTrap===0));
assert.deepEqual(space.cornerBudgets.find(([v])=>v===11)[1],{layouts:148,cuts:5236,groups:634,forced:16,openEndsTrap:0});
const lines=[];
const line=(...rows)=>lines.push(...rows);
const table=(head,rows)=>line('| '+head.join(' | ')+' |','| '+head.map(()=> '---').join(' | ')+' |',
  ...rows.map(r=>'| '+r.join(' | ')+' |'),'');
const title=r=>label(r.n);
const symRows=[],nearPairs=[];
for (const [i,a] of results.entries()) for (const b of results.slice(i+1)) {
  const shape=b.sym.some(s=>s.shape===a.sym[0].shape);
  const initial=b.sym.some(s=>s.initial===a.sym[0].initial);
  assert.ok(!initial,'两题在保端点变换下同构：'+a.stem+'/'+b.stem);
  const nearShape=oneVoxelApart(a.g,b.g);
  if (nearShape || shape) nearPairs.push(title(a)+'/'+title(b));
  symRows.push([title(a)+'/'+title(b),4,shape?'同形':'不同',initial?'同态':'不同',nearShape?'有一格增减关系':'无']);
}
assert.equal(symRows.length,pairCount);
const exceptions=results.flatMap(r=>r.exceptions);
if(process.argv.includes('--strict-blueprint')){
  // All previously flagged pairs in this release were recut. A new flag needs a recorded review.
  assert.deepEqual(nearPairs,[],'出现尚未登记实质决策差异的新近邻，需逐对复核');
  assert.deepEqual(exceptions,[],'仍有未批准的蓝图偏差');
}
line('# 陨石立交 · 分章生产核验报告','',
  '**'+numbers.length+' 关真实引擎严格验算通过，已检查 '+pairCount+' 对。'+(exceptions.length?'存在待裁决条件。':'逐关几何、操作与回放条件全部通过。')+'**',
  '',...exceptions.map(s=>'- '+s),'',
  '校准十题的原始形体与 Batch 1 放行版本逐件相同，合并 SHA-256 为 `'+skeletonHash+'`。由 [verify-bridge.mjs](verify-bridge.mjs) 从本表各关的 JSON 重新计算。复核命令为 `node docs/review/level-design-staging/bridge-workshop/verify/verify-bridge.mjs`。加 `--strict-blueprint` 时，同时拦截未复核的几何近邻和未获准的蓝图偏差。','',
  '蓝图 SHA-256 为 `'+blueprintHash+'`。真实 [bridge.js](../../../../../demo/phase-one/bridge.js) 与 [voxel-rules.js](../../../../../demo/fusion-lab/voxel-rules.js) 的 SHA-256 分别为 `'+sha(read('../../../../../demo/phase-one/bridge.js'))+'` 和 `'+sha(read('../../../../../demo/fusion-lab/voxel-rules.js'))+'`。','','## 1. 成功回放、错盘试跑与局部恢复','',
  '每个动作由真实 reduce 接受，逐步 validState。成功与恢复的末步都验证试跑前 complete=false，主动试跑后 complete=true。错盘末步仍为 false。恢复从这份带失败报告的原盘继续，全程禁止 reset，每一步至少保留一件在台。表中诊断顺序为上桥／下路／已装件数。','');
table(['题卡／定义','成功诊断','错盘诊断','恢复诊断','题意与消融实测'],results.map(r=>[
  '['+title(r)+'](../cards.json)／[JSON](../levels/'+r.stem+'.json)',diag(r.w.report),diag(r.t.report),diag(r.h.report),r.message
]));
line('### 分章复跑与零转向对照','',
  '校准批固定为十关。每次纳入下一章的五道新题，仍复跑此前的全部题目与题对。用下表参数可以在同一版本重演任一批次。每次运行会另存一份临时报告，终审使用不带章节参数的全线命令。','');
table(['复跑范围','参数','累计关数','累计题对'],Array.from({length:chapter},(_,i)=>{
  const stage=i+1, count=10+5*i;
  return [stage===1?'校准十关':'加齐 Ch'+stage,'`--through-chapter='+stage+' --strict-blueprint`',count,count*(count-1)/2];
}));
const easyZero=new Set([1,4,7,10,16]);
const fixedByDesign=results.filter(r=>easyZero.has(r.n));
line('明示可零转向的题为 '+fixedByDesign.map(title).join('、')+'。其余 '+(results.length-fixedByDesign.length)+' 题即使拆掉预置、任意平移，所有件保持初向仍为 0 解。逐题数量见下表“固定初向”。','');
table(['微调题','初始朝向（按件号）','见证朝向','全件保持初向的通解'],results.filter(r=>[5,6,9,15].includes(r.n)).map(r=>[
  title(r),r.g.IDS.map(id=>r.l.initial.turns[id]).join('/'),r.g.IDS.map(id=>r.w.turns[id]).join('/'),r.solutions['固定初向'].ok]));
line('## 2. 全空间终态枚举','',
  '先清空所有可回槽的预置，从各件真实初向取指定轴的朝向闭包。每种不同形态遍历 18 个锚点并调用 fits，枚举不同件的全部无重叠组合，每个合法完整终态调用 inspect。任何枚举到的终态均可通过“回槽、在托盘转向、依次落位”抵达。当件有自身旋转对称时，同一世界占格只计一次。归并列再对终盘施加四个保端点变换与构件重命名，不含初态。','');
table(['题号','旋转权限','各件不同朝向','朝向×锚点试次（各件合计）','各件界内摆法','摆法乘积','无重叠全件终态','完整解','终盘归并'],results.flatMap(r=>
  Object.entries(r.solutions).map(([mode,v])=>[title(r),mode,v.options.map(o=>o.turns.length).join('/'),
    v.options.reduce((k,o)=>k+18*o.turns.length,0),v.options.map(o=>o.placements.length).join('/'),
    v.options.reduce((k,o)=>k*o.placements.length,1),v.legal,v.ok,v.classes.size])));
line('## 3. 制作人裁决与设计空间穷举','',
  'B15 预计 9 格。遍历 18 格中全部九格占用，保留上、下都通且都必须绕行的 '+space.b15.layouts+' 块盘面。按两件交换归并，检查 '+space.b15.splits+' 个非空切分，得 '+space.b15.connected+' 个六邻连通切分、'+space.b15.pairs+' 组真旋转归并形体。逐组重枚举所有方向和落点，其中 '+space.b15.forced+' 组满足上直、下直各 0 解；同时拥有“两端均空，上绕通、下路断”反例的形体组为 '+space.b15.traps+'。实际题面改用 10 格（7+3），保留这组反例、纯平转解和双绕必要性。弯檐本身能搭桥，长杆负责在安放全件时给回弯留空。','',
  '为保留裁决依据，另查 B29 已撤换的“逐件取掉都断上桥”。穷举 2¹⁸ 个占用掩码，以真实四邻寻路核对上桥与下绕。下绕且上通的占格共有 1,185 种。给每个可行盘面枚举**所有** C 的非空六邻连通占格及余格的 A/B 连通二分，合并 A、B 的交换。对照甚至放宽 A/B 必须双层的设计意图，C 也可跨层或非平面。先检验移除任何一件都断上桥且两厚件异主上下叠格，再检查 C 在上层各与 A、B 共边。下绕至少留五个空格，实际总体积最多 13 格。','');
line('**B24 与 B26 的制作人追加裁决**','',
  'B24 保留三件共同搭檐、成功上绕下直、全轴上直零解，错翻后下路仍通，改为一端接到、另一桥头缺口。下表对已撤换的“两桥头均在、上断下通”反例做全空间复算。遍历全部 262,144 个占格，在双通且上中格空、下中列空的成功格图上，枚举三个非空六邻连通构件的所有无序切分。每件必须对上层有贡献，对厚肩尺寸、身份和初向不再设限。每种构件组逐姿态、逐落点检查上直旁路与旧错盘。总量少于五格或为十五格时，没有符合前提的格图。','');
table(['体积','双通上绕下直格图','连通分割','形体组','全轴上直零解的组','兼具旧错盘的组'],
  space.cornerBudgets.map(([v,r])=>[v,r.layouts,r.cuts,r.groups,r.forced,r.openEndsTrap]));
line('B26 已批准由 11 格校准至 12 格。原预算产生 '+oldB26.layouts+' 张双直格图、'+oldB26.splits+' 个双向叠序连通切分、'+oldB26.pairs.length+' 组物理形体。每组全轴各有 4 个通解，其中 2 个无需双向叠序。新题的实际禁止双向叠序结果见逐关表。','','**B29 历史切分明细**','');
table(['总体积','上通下绕的占格','三件各断且厚件互叠的切分','再满足薄扣同时跨两檐'],space.b29.slice(1,14).map((s,i)=>[i+1,s.layouts,s.essentialOverlap,s.all]));
line('对预计体积再做一次独立筛选。用同一批双通下弯盘面切 A/B 两个跨层厚件及任意横放或竖放的平面 C，保留已实现互叠与双触的形状组。逐组对全部真旋转和界内坐标穷举，先检验下直／禁叠／禁双触均无解，再找南北口皆空、三件齐、上通下断且保有叠格和双触的错盘。','');
table(['体积','去重候选形状组','三项结构消融均零的组','兼有中途断路反例的组'],space.fitBudget);
line('因此，改变朝向、位置、初态或切分均无法在此容器中同时满足四项硬消融和上述取件见证。局部取件只让安装数减少；上桥是否仍通另行检查。当前 12 格候选保留四项硬消融和原定错盘。制作人已批准两端断桥、中件控制下路。保持 A、C 和 B 上帽的格位，只翻修 B 就能恢复下路。单限 B 平转、其余件任翻的全空间解数为零。','','## 4. 占格与遮挡自检','',
  '每格用构件字母标识，· 表示空。每张图从北到南分三排，排内从西到东。列出上层覆盖数、上下同列均实数，以及上层投影压住的下路实际路径格数。错盘断路没有成功路径可统计。此处指标描述垂直投影，不能据此推断斜视镜头与人眼可读性。','');
table(['题号','状态','上层','下层','上盖/9','上下同列实格','下路投影重合','下路路径／访问范围'],results.flatMap(r=>[['成功',r.w],['反例',r.t]].map(([s,b])=>[
  title(r),s,...visibility(r.g,b),b.report.lower.ok ? fmtPath(b.report.lower.route) : fmtVisited(b.report.lower.visited)])));
// Independent native capture. Bind observations to the exact puzzle data and
// native rules/paint scripts; the Node command does not invoke the GPU.
line('### 两档原生画面与实际提示','');
const sourceFiles=["bridge_board.gd", "bridge_attempt.gd", "bridge_paint.gd", "bridge_projection.gd", "bridge_layout.gd"];
const sourceDigest=sha(sourceFiles.map(n=>sha(read('../../../../../godot/scenes/bridge-workshop/'+n))).join('\n'));
if (results.length===30 && sha(results.map(r=>r.hash).join('\n'))==='0ada1c0b11cfccee9896a885f9055a298446f832e79069b64f00837cddd604f7' && sourceDigest==='4a56af71c079e86710086d8a8bd9871863201794c6a8b253afdf9e1af70c3a05') {
  const samples=[
    ["B01", "2/4 → 0/4", "3/4 → 0/4", "2/4 → 0/4", "3/4 → 0/4", "1/1/2", "0/0/2"],
    ["B02", "3/8 → 0/8", "3/8 → 0/8", "3/8 → 0/8", "3/8 → 0/8", "1/1/2", "0/1/2"],
    ["B03", "1/6 → 0/6", "2/6 → 0/6", "1/6 → 0/6", "2/6 → 0/6", "1/1/2", "1/0/2"],
    ["B04", "1/4 → 0/4", "1/11 → 1/11", "1/4 → 0/4", "1/11 → 1/11", "1/1/2", "0/0/2"],
    ["B05", "1/5 → 0/5", "2/5 → 0/5", "1/5 → 0/5", "2/5 → 0/5", "1/1/2", "1/0/2"],
    ["B06", "3/7 → 0/7", "5/7 → 1/7", "3/7 → 0/7", "5/7 → 1/7", "1/1/2", "1/0/2"],
    ["B07", "3/8 → 1/8", "2/5 → 0/5", "3/8 → 1/8", "2/5 → 0/5", "1/1/3", "1/1/2"],
    ["B08", "3/5 → 0/5", "2/5 → 0/5", "3/5 → 0/5", "2/5 → 0/5", "1/1/3", "0/1/3"],
    ["B09", "6/10 → 0/10", "4/6 → 0/6", "6/10 → 0/10", "4/6 → 0/6", "1/1/3", "1/1/2"],
    ["B10", "3/5 → 0/5", "0/5 → 0/5", "3/5 → 0/5", "0/5 → 0/5", "1/1/3", "0/1/2"],
    ["B11", "4/7 → 0/7", "3/7 → 0/7", "4/7 → 0/7", "3/7 → 0/7", "1/1/3", "1/0/3"],
    ["B12", "6/11 → 0/11", "7/11 → 0/11", "6/11 → 0/11", "7/11 → 0/11", "1/1/3", "1/0/3"],
    ["B13", "2/4 → 0/4", "4/9 → 0/9", "2/4 → 0/4", "4/9 → 0/9", "1/1/2", "0/1/2"],
    ["B14", "2/5 → 0/5", "4/5 → 0/5", "2/5 → 0/5", "4/5 → 0/5", "1/1/2", "0/0/2"],
    ["B15", "4/4 → 0/4", "4/11 → 1/11", "4/4 → 0/4", "4/11 → 1/11", "1/1/2", "1/0/2"],
    ["B16", "1/2 → 0/2", "4/5 → 0/5", "1/2 → 0/2", "4/5 → 0/5", "1/1/2", "1/0/2"],
    ["B17", "5/8 → 0/8", "6/8 → 0/8", "5/8 → 0/8", "6/8 → 0/8", "1/1/2", "1/0/2"],
    ["B18", "8/9 → 1/9", "7/9 → 1/9", "8/9 → 1/9", "7/9 → 1/9", "1/1/3", "1/0/3"],
    ["B19", "1/2 → 0/2", "2/4 → 0/4", "1/2 → 0/2", "2/4 → 0/4", "1/1/2", "0/1/2"],
    ["B20", "1/4 → 0/4", "4/6 → 0/6", "1/4 → 0/4", "4/6 → 0/6", "1/1/2", "1/0/2"],
    ["B21", "1/4 → 0/4", "2/6 → 1/6", "1/4 → 0/4", "2/6 → 1/6", "1/1/2", "0/1/2"],
    ["B22", "3/4 → 0/4", "0/4 → 0/4", "3/4 → 0/4", "0/4 → 0/4", "1/1/2", "0/1/1"],
    ["B23", "5/6 → 0/6", "2/8 → 1/8", "5/6 → 0/6", "2/8 → 1/8", "1/1/2", "1/0/2"],
    ["B24", "3/12 → 0/12", "6/12 → 0/12", "3/12 → 0/12", "6/12 → 0/12", "1/1/3", "0/1/3"],
    ["B25", "1/4 → 0/4", "3/7 → 1/7", "1/4 → 0/4", "3/7 → 1/7", "1/1/2", "0/0/2"],
    ["B26", "5/10 → 0/10", "7/9 → 0/9", "5/10 → 0/10", "7/9 → 0/9", "1/1/2", "0/0/2"],
    ["B27", "4/6 → 0/6", "2/8 → 0/8", "4/6 → 0/6", "2/8 → 0/8", "1/1/3", "1/0/3"],
    ["B28", "1/6 → 0/6", "4/10 → 1/10", "1/6 → 0/6", "4/10 → 1/10", "1/1/3", "0/0/3"],
    ["B29", "7/8 → 0/8", "6/8 → 0/8", "7/8 → 0/8", "6/8 → 0/8", "1/1/3", "1/0/3"],
    ["B30", "3/8 → 0/8", "1/8 → 0/8", "3/8 → 0/8", "1/8 → 0/8", "1/1/3", "0/0/3"]
  ];
  for(const [i,row] of samples.entries()){
    assert.equal(row[0],title(results[i]));
    const diagnostic=({report:r})=>[Number(r.upper.ok),Number(r.lower.ok),r.count].join('/');
    assert.equal(row[5],diagnostic(results[i].w)); assert.equal(row[6],diagnostic(results[i].t));
  }
  line('在独立 Godot 4.7.2 工程和隔离进度中加载终稿，以原生动作回放然后在主动试跑前取图。30 关 × 成功与反例 × 默认与仅下层 × 两档屏幕，共 240 图。320×568 底部安全区 34 px，390×844 底部 0 px。使用 2 倍 SubViewport 与 OpenGL Metal Compatibility。两档画面来自同一个盘面。原生两路与安装数均和 JS 的 60 份诊断相符。','',
    '下表记录默认观察 → 只看下层时，被后绘制不透明面遮住的下层实体面中心数／取样面数（含下层自遮）。240 个视图的投影全部在工作区内；切层未改变安装位、朝向或落层。','');
  table(['题号','320 成功','320 反例','390 成功','390 反例'], samples.map(row=>row.slice(0,5)));
  line('**原生界面待修。** 320 宽 B07 的标题越过分隔线 4 px；B17、B20、B26 的长标题已覆盖安装数标签，分别越线 29、28、28.5 px。390 宽的后三题也分别越线 26.5、26、26 px。工作台几何通过与标题排版分别记录。','',
    '原生第三级提示读取动作并自行配文。B10、B16 的落上层动作被写作下层；B19–B25 以及 B27–B30 的水平翻面被写作“顺转”。B27 终稿先翻五格肩章，随后再取回另一件。390 宽的常驻操作签也在 B19 前显示双指翻转。两栏均须在接入正式客户端时按本题操作和题序校正。[原生绘制入口](../../../../../godot/scenes/bridge-workshop/bridge_paint.gd)','',
    '终稿采图记录 SHA-256：`d4af5436166cd839008bd063f8fea8632a320181fd4a0a70758188928a443988`。联系表 SHA-256：`29c2769b2c487dbc02b5a7e97cce99439ff7621567656f149b1be1f8c4fc2a1b`。此处记录已完成的独立采样，运行 Node 仅复算规则并核对采样身份。实体触控、真人理解与美术签批待验。','');
} else {
  line('原生采样绑定完整的三十题与对应原生源文件；此范围或版本未匹配。使用全线终稿复跑核对当前原生记录。','');
}
line('## 5. 全部 '+pairCount+' 对保端点对称去重','',
  '对每对应用恒等、左右镜像、南北镜像、绕竖轴半周。形体比较取 24 种真旋转轨道并统一处理整题镜像。初态比较额外保留每件实际初向、在台／在槽及世界占格，将对应元组排序以消除构件 ID 命名差别。单格增减列在相差一格体积的形体组间逐件尝试删除一格再比对。','');
if(chapter===5) line('生产中曾发现 B01/B16、B05/B20、B17/B21、B04/B25、B20/B25、B10/B28 的单格近邻候选；已重选 B16、B20、B21、B25 和 B28 的形体并重跑消融。下表只比较最终交付版本。主要判断也分别复核：B01 补缺桥头，B16 保护双侧空路；B05 保帽换脚，B20 同锚选翻向；B17 分析两端可达区，B21 要求双方分别翻面；B04 选落层，B25 必须搬桥座；B10 分辨同列不同层，B28 识别可保留的半桥。','');
table(['题对','整题变换数','构件组','完整初态','近重复复查'],symRows);
line('完整初态重复 0 对。几何近邻：'+(nearPairs.join('、')||'未发现一格增减或整组同形')+'。','','## 6. 内容身份与复核边界','');
table(['题号','候选 JSON SHA-256'],results.map(r=>[title(r),r.hash]));
line('最优性均为 `unproven`，真人试玩均为 `not-run`。本次仅验算暂存题面，未运行原生客户端。');
writeReport(import.meta.url,lines.join('\n')+'\n');
console.log('PASS: '+numbers.length+' engine replays / counterexamples / recoveries; required ablations; '+pairCount+' symmetry pairs.');
for (const issue of exceptions) console.log('BLUEPRINT REVIEW: '+issue);
if (process.argv.includes('--strict-blueprint') && exceptions.length) process.exitCode=1;
