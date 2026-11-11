import {SIGNAL_RULES_VERSION} from '../../fusion-lab/signal-rules.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const rotate=id=>({type:'rotate',id});
const returnCard=id=>({type:'return',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data for the sixth phase-one signal batch (S19-S22).
// The registry, the WeChat entry and the save format stay with the integration
// owner; this module only ships the level facts and their replay evidence.
const levels=[
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "A",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "5,10"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,15"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "A",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 2,
       "spot": "5,10"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,15"
     }
   ],
   decoyRead:'D与E：两对符号必须分别相同。',
   recovery:[
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     }
   ],
  },
  id:'signal:19',localId:'S19',title:'稀有符号',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D3',
  teaching:'牌组里符号 3 只出现两次；D 与 E 的左边缘都读作 (3,0)，这一个接点只有一种配法。',
  claims:[
   {kind:'local-legal',subject:'D 与 E 之间那条稀有有序符号对 (3,0) 的接缝',basis:'replay',result:'两格接触，两对符号都匹配'},
   {kind:'solution-exists',subject:'七张连成一列的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'稀有有序符号对只有一种配法',basis:'exhaustive-enumeration',result:'已证：九张卡四种朝向与四类边的读序穷举后，能同时读出 (3,0) 的左右两侧组合只有一组'},
  ],
  deck:{A:[0,1,2,4,5,1],B:[5,1,2,4,5,0],C:[5,0,1,2,4,5],D:[3,0,1,2,2,5],E:[3,5,0,0,4,0],
   F:[4,5,0,1,2,4],G:[2,4,5,0,1,2],H:[1,2,4,5,0,1],I:[0,4,5,0,1,2]},
  initialPoses:{},
  witness:[place('A',0,3),place('B',0,6),place('C',0,9),rotate('D'),place('D',2,10),
   place('E',5,10),place('F',0,12),place('G',0,15),read],
  extraReplays:[],
  rarePair:{
   pair:[3,0],
   symbolCount:{value:3,slots:2,note:'符号 3 只出现在 D 的第一格和 E 的第一格，全牌组仅此两处。'},
   providers:[{id:'D',rotation:1,side:'right',reads:[3,0]},{id:'E',rotation:0,side:'left',reads:[3,0]}],
   note:'能同时读出 (3,0) 的左边缘只有 D 转 90°，能同时读出 (3,0) 的右边缘只有 E 保持 0°；因此这一处接缝只有一种配法。',
  },
  burden:{openings:36,switches:1,pages:1,openingBudget:36,switchBudget:2,
   note:'缓冲题记录：九张卡乘四种朝向共 36 个起手都能长出下一步，第二个候选之后不再增加盲试；见证路径的托盘翻页一次。'},
  counterexamples:[{id:'rare-pair-mismatch',
   actions:[place('A',0,3),place('B',0,6),place('C',0,9),rotate('D'),place('D',2,10),
    rotate('E'),rotate('E'),place('E',5,10),place('F',0,12),place('G',0,15),read],
   expected:{count:7,pair:['D','E'],contacts:2,matches:1},
   recovery:[rotate('E'),rotate('E'),read]}],
  hints:{observe:'数一数每张卡上的符号 3 有几张卡有。',
   relation:'稀有的有序符号对只有一处接缝能用；转错方向，它就读不出来了。'},
  hintExamples:{
   authorPath:{from:[],action:place('A',0,3)},
   alternative:{from:[place('A',0,3),place('B',0,6),place('C',0,9),rotate('D'),place('D',2,10)],action:place('E',5,10)},
   relationFallback:{from:[place('A',0,3),place('B',0,6),place('C',0,9),rotate('D'),place('D',2,10),
    place('E',5,10),place('F',0,12),place('G',0,15),place('H',0,18)]},
  },
  evidenceBoundary:'牌组里符号 3 只出现在 D 与 E 的第一格，全牌组共两处；按牌组全部九张卡、四种朝向与四类边的读序穷举，只有 D 转 90° 的右边缘与 E 保持 0° 的左边缘同时读出 (3,0)，其余带 3 的边缘只出现在一侧、无法配成接缝，因此这一处稀有接缝只有一种配法。诱例把 E 转 180° 放进同一个位置，它的左边缘改读 (0,0)，译读先报 D–E 的符号错配（接触两格、只匹配一对），把 E 转回 0° 后恢复通关。作为缓冲题，另记录了本关的可行起手数、第二步候选数与托盘翻页次数，均不高于相邻关卡；未证明这一处配法是唯一解，也未穷举全部七张组合。',
 },
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "G",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "F",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 1,
       "spot": "2,6"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 2,
       "spot": "0,3"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "F",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 1,
       "spot": "2,6"
     }
   ],
   decoyRead:'A与G：两对符号必须分别相同。',
   recovery:[
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     }
   ],
  },
  id:'signal:20',localId:'S20',title:'对称陷阱',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D4',
  teaching:'G 卡转 180° 占着同样的格子，看着一样，边缘符号的顺序却反了。',
  claims:[
   {kind:'local-legal',subject:'G 卡 0° 与 180° 的占格与边缘读序',basis:'replay',result:'占格完全相同，下边缘读序分别是 (0,0) 与 (1,0)'},
   {kind:'solution-exists',subject:'G 卡 0° 时的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须把 G 卡转回 0°',basis:'not-proven',result:'未证：只验证转向可行，未枚举其他落点与卡片'},
  ],
  deck:{A:[0,0,1,2,3,4],B:[3,4,5,2,3,4],C:[3,4,5,0,1,2],D:[1,2,3,4,5,0],E:[5,0,1,2,3,4],
   F:[5,0,1,2,0,2],G:[0,1,3,4,0,0],H:[5,0,1,2,4,2],I:[0,4,5,0,1,2]},
  initialPoses:{},
  witness:[place('G',0,3),place('A',0,6),place('B',0,9),place('C',0,12),place('D',0,15),
   place('E',0,18),rotate('F'),place('F',2,6),read],
  extraReplays:[],
  counterexamples:[{id:'half-turn',
   actions:[rotate('G'),rotate('G'),place('G',0,3),place('A',0,6),place('B',0,9),place('C',0,12),
    place('D',0,15),place('E',0,18),rotate('F'),place('F',2,6),read],
   expected:{count:7,pair:['A','G'],contacts:2,matches:1},
   recovery:[rotate('G'),rotate('G'),read]}],
  hints:{observe:'把 G 卡放上去，再看它下边缘两枚符号的左右顺序。',
   relation:'转向不等于翻面；占着同样格子，边缘符号的顺序反了就接不上。'},
  hintExamples:{
   authorPath:{from:[],action:place('G',0,3)},
   alternative:{from:[place('G',0,3),place('A',0,6),place('B',0,9),place('C',0,12),place('D',0,15)],action:place('E',0,18)},
   relationFallback:{from:[place('G',0,3),place('A',0,6),place('B',0,9),place('C',0,12),place('D',0,15),
    place('E',0,18),rotate('F'),place('F',2,6),rotate('H'),place('H',2,9)]},
  },
  evidenceBoundary:'G 卡在 0° 与 180° 占据完全相同的六格，差别只在边缘顺序：0° 的下边缘读 (0,0)，180° 的下边缘读 (1,0)。诱例把 G 卡转 180° 放进同一个落位，与 A 卡的目标缝仍是恰好两格接触但只匹配一对，译读先报 A–G 的符号错配；转回 0° 后七张连通并译读通过。未证明只有 G 卡存在这种近似对称，也未穷举其他朝向组合。',
 },
 {
  repro:{
   preset:[
     "A(0,10,0°)",
     "B(0,13,0°)",
     "C(0,16,0°)"
   ],
   steps:[
     {
       "card": "D",
       "turn": 0,
       "spot": "0,7"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "F",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 1,
       "spot": "3,12"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,4"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "D",
       "turn": 0,
       "spot": "0,7"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "F",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 1,
       "spot": "3,12"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 3,
       "spot": "2,8"
     }
   ],
   decoyRead:'E与G：接触必须恰好两格。',
   recovery:[
     {
       "card": "G",
       "turn": 3,
       "spot": "0,4"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     }
   ],
  },
  id:'signal:21',localId:'S21',title:'三路合流',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D4',
  teaching:'中心卡 A 分出上、右、下三路；补第三路时顺手压到 E 卡，就多出一条坏旁接。',
  claims:[
   {kind:'local-legal',subject:'诱例里 D–G 的目标缝与 E–G 的旁接',basis:'replay',result:'目标缝两格全匹配；旁接三格全部匹配却是三格接触'},
   {kind:'solution-exists',subject:'三分支树的见证回放',basis:'replay',result:'七张连通，中心度数为 3，主动译读通过'},
   {kind:'necessary-condition',subject:'G 卡必须避开 E 卡',basis:'not-proven',result:'未证：只验证这一处落位会出错，未枚举全部第三路落位'},
  ],
  deck:{A:[0,1,2,3,4,5],B:[4,5,0,1,2,3],C:[2,3,4,5,0,1],D:[2,3,0,5,0,1],E:[2,0,1,2,1,3],
   F:[3,4,0,5,2,0],G:[1,5,1,1,2,3],H:[2,3,4,5,3,5],I:[1,1,2,3,4,5]},
  initialPoses:{A:pose(0,10),B:pose(0,13),C:pose(0,16)},
  witness:[place('D',0,7),rotate('E'),place('E',2,10),rotate('F'),place('F',3,12),place('G',0,4),read],
  extraReplays:[],
  counterexamples:[{id:'branch-side-seam',
   actions:[place('D',0,7),rotate('E'),place('E',2,10),rotate('F'),place('F',3,12),
    rotate('G'),rotate('G'),rotate('G'),place('G',2,8),read],
   expected:{count:7,pair:['E','G'],contacts:3,matches:3},
   recovery:[place('G',0,4),rotate('G'),read]}],
  hints:{observe:'中心卡 A 已经有上、下两路，右边再接一张就成三路。',
   relation:'分支要同时避免多余触碰：新卡落下后，看它有没有挨到别的卡。'},
  hintExamples:{
   authorPath:{from:[],action:place('D',0,7)},
   alternative:{from:[place('D',0,7),rotate('E'),place('E',2,10)],action:rotate('F')},
   relationFallback:{from:[place('D',0,7),rotate('E'),place('E',2,10),rotate('F'),place('F',3,12),
    place('G',0,4),rotate('H'),place('H',2,7)]},
  },
  evidenceBoundary:'见证里中心卡 A 同时接出上（D）、右（E）、下（B）三路，另加 F、G 两张续接，七张连通后译读通过，中心卡度数为 3。诱例把第三路的 G 卡放到 (2,8)：它与 D 卡的目标缝仍是恰好两格且两对符号都匹配，却同时贴到 E 卡上，多出一条三格接触的旁接，译读按接触格数优先报 E–G；只把 G 卡挪到 (0,4) 再转回 0° 就恢复通关，其余六张一张未动。未证明三分支是唯一拓扑，也未穷举其他分支选择。',
 },
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "A",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "I",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "I",
       "turn": 1,
       "spot": "3,12"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "A",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "I",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "I",
       "turn": 1,
       "spot": "5,11"
     }
   ],
   decoyRead:'H与I：接触必须恰好两格。',
   recovery:[
     {
       "card": "I",
       "turn": 1,
       "spot": "3,12"
     }
   ],
  },
  id:'signal:22',localId:'S22',title:'星讯终章',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'mixed',difficulty:'D4',
  teaching:'同一套九张能拼出两种拓扑：三腿等长的蛛网，和一长两短的扫帚；接缝图不一样，都算译读通过。',
  claims:[
   {kind:'local-legal',subject:'两条路线的无标号接缝图',basis:'replay',result:'边数同为 6，度数序列同为 3,2,2,2,1,1,1，同构检查判定不同构'},
   {kind:'solution-exists',subject:'蛛网路线与扫帚路线两条见证回放',basis:'replay',result:'两次都是七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'只有这两种拓扑',basis:'not-proven',result:'未证：已证两种拓扑都合法，未穷举全部七张终局'},
  ],
  deck:{A:[0,1,2,3,4,5],B:[0,1,2,3,4,1],C:[5,0,1,2,3,4],D:[5,0,1,4,0,1],E:[4,5,2,3,5,0],
   F:[4,5,4,5,4,5],G:[4,5,0,1,2,3],H:[2,3,4,3,3,5],I:[5,0,3,1,3,5]},
  initialPoses:{},
  witness:[place('A',0,9),place('D',0,6),place('E',0,3),place('F',0,12),place('G',0,15),
   rotate('H'),place('H',2,10),rotate('I'),place('I',3,12),read],
  extraReplays:[{id:'broom-route',
   actions:[place('A',0,9),place('D',0,6),place('E',0,3),place('F',0,0),place('G',0,12),
    place('H',0,15),rotate('I'),place('I',2,10),read]}],
  counterexamples:[{id:'half-cell-drift',
   actions:[place('A',0,9),place('D',0,6),place('E',0,3),place('F',0,12),place('G',0,15),
    rotate('H'),place('H',2,10),rotate('I'),place('I',5,11),read],
   expected:{count:7,pair:['H','I'],contacts:1,matches:1},
   recovery:[place('I',3,12),read]}],
  hints:{observe:'中心卡 A 的三条腿，各能拉多长。',
   relation:'不同的合法拓扑都能译读通过；续接卡放偏半格就会多出旁接。'},
  hintExamples:{
   authorPath:{from:[],action:place('A',0,9)},
   alternative:{from:[place('A',0,9),place('D',0,6),place('E',0,3)],action:place('F',0,12)},
   relationFallback:{from:[place('A',0,9),place('D',0,6),place('E',0,3),place('F',0,12),place('G',0,15),
    rotate('H'),place('H',2,10),rotate('I'),place('I',3,12),rotate('B'),place('B',2,7)]},
  },
  evidenceBoundary:'同一套九张交出两条七张终局。蛛网路线：中心 A 在 (0,9)，上腿 D(0,6)-E(0,3)、下腿 F(0,12)-G(0,15)、右腿 H(2,10,90°)-I(3,12,90°)，六条接缝，度数序列 3,2,2,2,1,1,1。扫帚路线：上腿拉长成 D-E-F(0,0)，下腿换成 G-H(0,15)，右腿只剩 I(2,10,90°)，六条接缝，度数序列同为 3,2,2,2,1,1,1。两者边数与度数序列都相同，因此继续做了无标号接缝图的同构检查：蛛网的中心三条腿长度都是 2，扫帚是 3、2、1，同构检查判定两者不同构，两条路线各自都经主动译读通过。诱例把右腿第二张 I 挪到 (5,11)，与 H 卡只剩一格接触，译读先报 H–I；只把 I 挪回 (3,12) 就恢复通关。两条路线在“中心三条腿怎么分长度”这一点上作了不同选择：蛛网把 F 放在下腿首位，扫帚把 F 放到上腿第三位。未证明只有这两种拓扑。',
 },
];

function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export const SIGNAL_LEVELS_S19_S22=freeze(levels);

export function getSignalLevelS19S22(id){
  const level=SIGNAL_LEVELS_S19_S22.find(entry=>entry.id===id);
  if(!level)throw new Error(`Unknown signal level: ${id}`);
  return level;
}

export const SIGNAL_HINTS_S19_S22={
 S19:{observe:'找找重复最少的图案',relation:'少见的两对图案要先对'},
 S20:{observe:'看看 G 卡下边的顺序',relation:'转向时顺序也会改变',tray:['G'],target:'G'},
 S21:{observe:'看看 B 卡侧边还能接谁',relation:'接新一支时避开旁边卡',preset:['A','B','C'],target:'B'},
 S22:{observe:'看看 A 卡接出了几支',relation:'每条支路都要对齐旁接',branch:'A',target:'A'},
};
