import {DEFAULT_SIGNAL_DECK,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S05_S07,SIGNAL_HINTS_S05_S07} from './signal-levels/s05-s07.js';
import {SIGNAL_LEVELS_S08_S11,SIGNAL_HINTS_S08_S11} from './signal-levels/s08-s11.js';
import {SIGNAL_LEVELS_S12_S14,SIGNAL_HINTS_S12_S14} from './signal-levels/s12-s14.js';
import {SIGNAL_LEVELS_S15_S18,SIGNAL_HINTS_S15_S18} from './signal-levels/s15-s18.js';
import {SIGNAL_LEVELS_S19_S22,SIGNAL_HINTS_S19_S22} from './signal-levels/s19-s22.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const rotate=id=>({type:'rotate',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data. These candidates teach different starting decisions;
// witness geometry is evidence, never an additional victory restriction.
const levels=[
 {
  id:'signal:01',localId:'S01',title:'第一道缝',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',
  teaching:'比较开放缝的两对符号，再把四张预置链延长到七张。',
  deck:{A:[0,1,2,5,2,3],B:[2,3,5,4,4,5],C:[4,5,0,2,0,2],D:[0,2,4,3,1,4],E:[1,4,2,0,3,5],F:[3,5,4,1,2,0],G:[2,0,5,3,4,1],H:[1,5,3,0,4,2],I:[5,3,1,1,0,4]},
  initialPoses:{A:pose(0,0),B:pose(0,3),C:pose(0,6),D:pose(0,9)},
  witness:[place('E',0,12),place('F',0,15),place('G',0,18),read],
  counterexamples:[{id:'only-first-symbol-matches',actions:[place('H',0,12),read],expected:{pair:['D','H'],contacts:2,matches:1},recovery:[{type:'return',id:'H'},place('E',0,12),place('F',0,15),place('G',0,18),read]}],
  hints:{observe:'看看预置链末端的两枚符号。',relation:'同一条缝的两对符号都要相同，只对一格不够。'},
  evidenceBoundary:'见证验证单缝匹配与七张连通；预置可拆开，未证明开放末端或某张牌必须使用。',
 },
 {
  id:'signal:02',localId:'S02',title:'旋转读信',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'bent-chain',
  teaching:'保留三张竖链，旋转横卡后比较侧缝的符号顺序，再延伸转弯。',
  deck:{A:[0,1,2,3,4,5],B:[4,5,4,5,0,1],C:[0,1,0,1,2,3],D:[0,1,2,3,1,3],E:[2,3,4,5,0,1],F:[2,5,3,1,2,3],G:[2,3,2,3,4,5],H:[3,0,2,1,5,4],I:[4,5,0,1,2,3]},
  initialPoses:{A:pose(0,0),B:pose(0,3),C:pose(0,6)},
  witness:[rotate('D'),place('D',2,7),rotate('E'),place('E',5,7),place('F',8,7),place('G',8,10),read],
  counterexamples:[{id:'unrotated-order',actions:[place('D',2,7),read],expected:{pair:['C','D'],contacts:2,matches:0},recovery:[rotate('D'),rotate('E'),place('E',5,7),place('F',8,7),place('G',8,10),read]}],
  hints:{observe:'比较纸卡D转向前后的左侧两枚符号。',relation:'转向带着六枚符号一起转；同样的位置，接缝顺序可能不同。'},
  evidenceBoundary:'成功回放含旋转，反例验证该侧缝未旋转时不匹配；未完备排除无旋转的其他七卡解，不能宣称旋转必要。',
 },
 {
  id:'signal:03',localId:'S03',title:'七张成组',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'bent-chain',
  teaching:'数量达到七张且每条接缝正确仍不够；把分开的两组卡接成一体。',
  deck:{A:[0,1,2,3,4,5],B:[4,5,4,5,0,1],C:[0,1,0,1,2,3],D:[0,1,2,3,1,3],E:[2,3,4,5,0,1],F:[2,5,3,1,2,3],G:[2,3,4,0,2,5],H:[3,0,2,1,5,4],I:[4,5,0,1,2,3]},
  initialPoses:{A:pose(0,0),B:pose(0,3)},
  witness:[place('C',0,6),rotate('D'),place('D',2,7),rotate('E'),place('E',5,7),place('F',8,7),place('G',8,4),read],
  counterexamples:[{id:'seven-in-two-matched-groups',
    actions:[place('C',0,6),rotate('D'),place('D',2,7),rotate('E'),place('E',5,7),place('F',8,0),place('G',8,3),read],
    expected:{count:7,components:[['A','B','C','D','E'],['F','G']],badSeams:0,connected:false},
    recovery:[place('F',8,7),place('G',8,4),read]}],
  hints:{observe:'数一数纸面上的卡，再看看它们分成几组。',relation:'两组内部都接对了，仍要把七张通过正确接缝连成一体。'},
  evidenceBoundary:'反例有七张、五条正确双格接缝，但分成五张与两张两组；移动两张后连通。复用已教侧缝转向以集中检查数量与连通，未证明指定卡或拓扑必要。',
 },
 {
  id:'signal:04',localId:'S04',title:'分支的选择',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'fusion-signal-deck-with-authored-preset',evidence:{...evidence},expectedTopology:'branched-tree',
  teaching:'从三张竖链的中间卡接出两侧分支，逐边比较候选。',
  deck:structuredClone(DEFAULT_SIGNAL_DECK),
  initialPoses:{C:pose(3,0),A:pose(3,3),E:pose(3,6)},
  witness:[rotate('D'),place('D',0,4),rotate('B'),place('B',5,3),rotate('F'),place('F',8,3),place('G',6,0),read],
  counterexamples:[{id:'wrong-side-branch',actions:[rotate('H'),place('H',0,4),read],expected:{pair:['A','H'],contacts:2,matches:0},recovery:[{type:'return',id:'H'},rotate('D'),place('D',0,4),rotate('B'),place('B',5,3),rotate('F'),place('F',8,3),place('G',6,0),read]}],
  hints:{observe:'看看竖链中间的A卡两侧。',relation:'中段卡可以向多边延伸，每条缝都需要独立匹配。'},
  evidenceBoundary:'复用原型牌组但采用三张可移动预置；见证产生中段四分支，未证明所有解都必须分支，不限制其他合法拓扑。',
 },
];
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
const revisions={
 'signal:02':{
  symbols:[['G',4,0]],
  extra:['E','F','G'],
  necessity:'turn-proven',
  evidenceBoundary:'全九卡的连通终局枚举排除了零转向解；预置仍可拆，其他合法的转向解均可通过。',
 },
 'signal:04':{
  symbols:[['D',4,0],['H',2,1]],
  extra:['B','F','G'],
  necessity:'branch-proven',
  evidenceBoundary:'含全部朝向的连通终局枚举排除了无分支的七卡链及环；通过仍以实际接缝与连通为准。',
 },
};
const previous=freeze(levels);
const baseline=freeze(previous.map(level=>{
 const revision=revisions[level.id];
 if(!revision)return level;
 const deck=structuredClone(level.deck);
 for(const [id,index,value] of revision.symbols)deck[id][index]=value;
 const counterexamples=level.counterexamples.map(example=>({...example,
  actions:[...example.actions.slice(0,-1),...revision.extra.map((id,index)=>place(id,20+index*10,0)),read],
  expected:{...example.expected,count:7},
 }));
 return {...level,levelVersion:2,deck,counterexamples,
  evidence:{...level.evidence,necessity:revision.necessity},evidenceBoundary:revision.evidenceBoundary};
}));
// The five authored batches extend the baseline. They carry their own version
// numbers and never borrow the baseline revision rules.
const batchLevels=[
 ...SIGNAL_LEVELS_S05_S07,...SIGNAL_LEVELS_S08_S11,...SIGNAL_LEVELS_S12_S14,
 ...SIGNAL_LEVELS_S15_S18,...SIGNAL_LEVELS_S19_S22,
];
export const SIGNAL_LEVELS=freeze([...baseline,...batchLevels]
 .sort((a,b)=>a.id.localeCompare(b.id)));
export function getSignalLevel(id,{version}={}){
 const current=SIGNAL_LEVELS.find(level=>level.id===id);
 if(!current)throw new Error(`Unknown signal level: ${id}`);
 if(version===undefined||version===current.levelVersion)return current;
 // Only the baseline levels own an earlier revision; batches start at their
 // own version and must not inherit that fallback.
 const legacy=previous.find(level=>level.id===id);
 if(version===1&&legacy)return legacy;
 throw new Error(`Unknown signal level: ${id}`);
}

// Display copy stays outside the level object used as the save signature.
export const SIGNAL_HINTS=freeze({
 S01:{observe:'看看链尾的两枚图案',relation:'选张卡\n对上两对图案',mode:'chain'},
 S02:{observe:'转转 D 卡，看左侧图案',relation:'图案会随卡一起转',preset:['C'],tray:['D'],target:'D'},
 S03:{observe:'数数现在分成几组',relation:'把 {n} 组接成一组',mode:'groups'},
 S04:{observe:'看看 A 卡两侧能接什么',relation:'先接哪侧，会影响后面',preset:['A','C','E'],target:'A'},
 ...SIGNAL_HINTS_S05_S07,
 ...SIGNAL_HINTS_S08_S11,
 ...SIGNAL_HINTS_S12_S14,
 ...SIGNAL_HINTS_S15_S18,
 ...SIGNAL_HINTS_S19_S22,
});
