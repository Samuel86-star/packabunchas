import {SIGNAL_RULES_VERSION} from '../../fusion-lab/signal-rules.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const rotate=id=>({type:'rotate',id});
const returnCard=id=>({type:'return',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data for the third phase-one signal batch (S08-S11).
// The registry, the WeChat entry and the save format stay with the integration
// owner; this module only ships the level facts and their replay evidence.
const levels=[
 {
  repro:{
   preset:[
     "A(0,0,0°)",
     "B(0,3,0°)",
     "C(0,6,0°)"
   ],
   steps:[
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,4"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "5,4"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,12"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 1,
       "spot": "2,4"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "5,4"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,12"
     }
   ],
   decoyRead:'E与F：两对符号必须分别相同。',
   recovery:[
     {
       "card": "E",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,4"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "5,4"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,12"
     }
   ],
  },
  id:'signal:08',localId:'S08',title:'双枝争边',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D3',
  teaching:'竖链中段 B 的右边只容一张卡；D 与 E 都能转过来接上，接上之后各自剩下的边不同。',
  claims:[
   {kind:'local-legal',subject:'D 与 E 在 B 卡右侧 (2,4) 的接缝',basis:'exhaustive-enumeration',result:'两格接触，两对符号都匹配'},
   {kind:'solution-exists',subject:'两条分支各自的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须使用 D 或 E 之一',basis:'not-proven',result:'未证：只排除同落位的第三张候选，未枚举全部解'},
  ],
  deck:{A:[0,1,2,3,4,5],B:[4,5,0,1,2,3],C:[2,3,4,5,0,1],D:[2,0,3,4,1,3],E:[2,1,5,0,1,3],
   F:[2,1,0,2,3,4],G:[2,5,1,0,1,2],H:[0,1,3,4,5,0],I:[5,0,1,1,2,3]},
  initialPoses:{A:pose(0,0),B:pose(0,3),C:pose(0,6)},
  witness:[rotate('D'),place('D',2,4),place('F',5,4),place('H',0,9),place('I',0,12),read],
  extraReplays:[{id:'other-branch',
   actions:[rotate('E'),place('E',2,4),place('G',5,4),place('H',0,9),place('I',0,12),read]}],
  counterexamples:[{id:'wrong-branch-follower',
   actions:[rotate('E'),place('E',2,4),place('F',5,4),place('H',0,9),place('I',0,12),read],
   expected:{count:7,pair:['E','F'],contacts:2,matches:1},
   recovery:[returnCard('E'),rotate('D'),place('D',2,4),place('F',5,4),place('H',0,9),place('I',0,12),read]}],
  hints:{observe:'把 D 卡和 E 卡都转 90°，看它们能不能贴到 B 卡右边同一个位置。',
   relation:'同一条边只容一张卡；接上以后各自留下的边不一样，接哪张会决定后面能接谁。'},
  hintExamples:{
   authorPath:{from:[],action:rotate('D')},
   alternative:{from:[rotate('E'),place('E',2,4)],action:returnCard('E')},
   relationFallback:{from:[rotate('D'),place('D',2,4),place('F',5,4),place('H',0,9),place('I',0,12),rotate('E'),place('E',2,13)]},
  },
  evidenceBoundary:'枚举 B 卡右侧 (2,4) 落位的全部候选与朝向，只有 D 转向 90° 和 E 转向 90° 都能形成恰好两格、两对符号都匹配的接缝，证明两张卡真的争同一条边。接入后 (5,4) 落位上 F 只能接 D、G 只能接 E（各自仍接得上另一张的 180° 朝向，但那是不同的贴法），两个分支各自都能走到七张并主动译读通关。诱例把 F 接到 E 旁边，译读先报 E–F 的符号错配（接触两格、只匹配一对），撤回 E 换 D 后恢复通关。未证明必须使用 D、必须先接这一支或 D 优于 E。',
 },
 {
  repro:{
   preset:[
     "A(0,6,0°)",
     "B(0,9,0°)",
     "C(5,6,0°)",
     "D(5,9,0°)"
   ],
   steps:[
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 1,
       "spot": "2,9"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "5,3"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,9"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "5,3"
     }
   ],
   decoyRead:'B与H：两对符号必须分别相同。',
   recovery:[
     {
       "card": "H",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 1,
       "spot": "2,9"
     }
   ],
  },
  id:'signal:09',localId:'S09',title:'桥接两组',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'bridged-chain',difficulty:'D3',
  teaching:'两组各两张互相分开；一张桥接卡要同时接上两组的边，两条缝都得合法。',
  claims:[
   {kind:'local-legal',subject:'E 卡在 (2,9) 与两组各一条接缝',basis:'replay',result:'两条缝都是两格接触且两对符号都匹配'},
   {kind:'solution-exists',subject:'桥接回放与拆开预置重拼回放',basis:'replay',result:'两次都是七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须使用 E 卡桥接',basis:'not-proven',result:'未证：只验证桥接位在两组之间，未枚举全部七张解'},
  ],
  deck:{A:[0,1,2,3,4,5],B:[4,5,0,0,5,1],C:[2,3,4,5,5,0],D:[5,0,1,0,2,3],E:[5,1,1,2,5,0],
   F:[3,4,5,0,0,1],G:[5,0,1,2,2,3],H:[5,1,3,4,5,1],I:[5,1,5,0,1,2]},
  initialPoses:{A:pose(0,6),B:pose(0,9),C:pose(5,6),D:pose(5,9)},
  witness:[rotate('E'),place('E',2,9),place('F',0,3),place('G',5,3),read],
  extraReplays:[{id:'rebuilt-from-scratch',
   actions:[returnCard('A'),returnCard('B'),returnCard('C'),returnCard('D'),
    place('F',0,0),place('A',0,3),place('B',0,6),place('E',0,9),
    place('D',0,12),place('C',0,15),place('G',0,18),read]}],
  counterexamples:[{id:'wrong-bridge',
   actions:[rotate('H'),place('H',2,9),place('F',0,3),place('G',5,3),read],
   expected:{count:7,pair:['B','H'],contacts:2,matches:1},
   recovery:[returnCard('H'),rotate('E'),place('E',2,9),read]}],
  hints:{observe:'看两组之间空出来的那一段边。',
   relation:'桥接卡要同时接上两组：两条缝都要恰好两格且两对符号都相同，只接上一组不算桥通。'},
  hintExamples:{
   authorPath:{from:[],action:rotate('E')},
   alternative:{from:[rotate('E'),place('E',2,9)],action:place('G',5,3)},
   relationFallback:{from:[rotate('E'),place('E',2,9),place('F',0,3),place('G',5,3),place('I',0,12)]},
  },
  evidenceBoundary:'见证验证 E 卡转向 90° 落在 (2,9) 时，与第一组的 B 卡、第二组的 D 卡各形成一条恰好两格且两对符号都匹配的接缝，七张经六条正确接缝连成一组后主动译读通关。诱例用 H 卡占同一个桥接位，只与 B 组匹配、对 D 组的那一侧符号错配，译读先报 B–H 的符号错配，撤回 H 换 E 后恢复通关。拆开预置四张重摆成一条竖链的另一次回放同样译读通过，证明预置不是锁定。未证明必须用 E 卡或必须先桥通右侧一组。',
 },
 {
  repro:{
   preset:[
     "A(6,12,0°)",
     "G(3,12,90°)"
   ],
   steps:[
     {
       "card": "D",
       "turn": 0,
       "spot": "6,9"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "6,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "6,3"
     },
     {
       "card": "C",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "C",
       "turn": 1,
       "spot": "8,12"
     },
     {
       "card": "B",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "B",
       "turn": 1,
       "spot": "0,12"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "D",
       "turn": 0,
       "spot": "6,9"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "6,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "6,3"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "8,12"
     },
     {
       "card": "B",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "B",
       "turn": 1,
       "spot": "0,12"
     }
   ],
   decoyRead:'A与C：接触必须恰好两格。',
   recovery:[
     {
       "card": "C",
       "turn": "转向",
       "spot": "-"
     }
   ],
  },
  id:'signal:10',localId:'S10',title:'三格不是好缝',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D2',
  teaching:'两张卡齐平贴着会碰到三格；三对符号全相同也不是好缝，转个方向才接得上。',
  claims:[
   {kind:'local-legal',subject:'C 卡齐平贴在 A 卡右侧的接缝',basis:'replay',result:'接触三格，三对符号全部匹配'},
   {kind:'solution-exists',subject:'转向 C 后的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须转向 C 才能接上 A 卡',basis:'not-proven',result:'未证：只验证转向可行，未枚举其他落点'},
  ],
  deck:{A:[0,1,2,3,4,1],B:[5,0,1,2,3,4],C:[1,5,3,0,1,3],D:[1,2,3,4,0,1],E:[5,0,1,2,1,2],
   F:[3,4,5,0,5,0],G:[0,2,1,2,5,0],H:[3,4,5,0,3,4],I:[1,2,3,4,5,0]},
  initialPoses:{A:pose(6,12),G:pose(3,12,1)},
  witness:[place('D',6,9),place('E',6,6),place('F',6,3),rotate('C'),place('C',8,12),rotate('B'),place('B',0,12),read],
  extraReplays:[],
  counterexamples:[{id:'three-cell-contact',
   actions:[place('D',6,9),place('E',6,6),place('F',6,3),place('C',8,12),rotate('B'),place('B',0,12),read],
   expected:{count:7,pair:['A','C'],contacts:3,matches:3},
   recovery:[rotate('C'),read]}],
  hints:{observe:'数一数新卡和 A 卡贴在一起的是几格。',
   relation:'一条缝必须恰好两格；三格即使三对符号都相同也不是好缝，转个方向让它只碰两格。'},
  hintExamples:{
   authorPath:{from:[],action:rotate('C')},
   alternative:{from:[place('D',6,9),place('E',6,6),place('F',6,3),place('C',8,12)],action:rotate('C')},
   relationFallback:{from:[place('D',6,9),place('E',6,6),place('F',6,3),rotate('C'),place('C',8,12),rotate('B'),place('B',0,12),place('H',6,0)]},
  },
  evidenceBoundary:'诱例把 C 卡原样贴在 A 卡右边，两卡接触三格且三对符号全部相同；摆足七张后译读按“接触格数”优先报 A–C 的接触必须恰好两格，而不是符号错配。见证把同一张 C 卡转 90° 后接触降为两格，两对符号都相同，七张连成一组后译读通过；诱例的恢复动作正是这一次转向。另测过把 C 卡下移一格：接触同样降为两格，但两对符号都不匹配，仍然不通过，所以本关的恢复只靠转向。未证明必须转向 C，也未证明 A 卡右侧只有 C 能接。',
 },
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "C",
       "turn": 0,
       "spot": "6,6"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "6,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "6,9"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "6,12"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "6,15"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "3,6"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 1,
       "spot": "0,6"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "C",
       "turn": 0,
       "spot": "6,6"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "6,3"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "6,9"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "6,12"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "6,15"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "3,6"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 1,
       "spot": "0,6"
     }
   ],
   decoyRead:'A与C：两对符号必须分别相同。',
   recovery:[
     {
       "card": "E",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "A",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "6,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "6,9"
     }
   ],
  },
  id:'signal:11',localId:'S11',title:'交叉的余边',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D3',
  teaching:'空纸起手做三分支树；中心卡上边有 D、E 两个候选，下边只有 E，先用掉的那张会让另一边空掉。',
  claims:[
   {kind:'local-legal',subject:'中心卡上下两条边的候选集合',basis:'exhaustive-enumeration',result:'上边只有 A 与 E，下边只有 E，均为两格匹配接缝'},
   {kind:'solution-exists',subject:'三分支树见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'E 被放到上边后下边再无候选',basis:'exhaustive-enumeration',result:'已证：九张卡四种朝向在下边落位穷举后为空'},
  ],
  deck:{A:[2,0,1,0,2,3],B:[0,0,2,1,1,2],C:[2,3,3,3,1,0],D:[2,3,4,4,4,5],E:[1,0,5,0,2,3],
   F:[2,3,1,1,5,0],G:[4,5,2,2,3,3],H:[5,0,3,4,4,4],I:[4,4,5,5,5,0]},
  initialPoses:{},
  witness:[place('C',6,6),place('A',6,3),place('E',6,9),place('F',6,12),place('H',6,15),
   rotate('D'),place('D',3,6),rotate('G'),place('G',0,6),read],
  extraReplays:[],
  counterexamples:[{id:'cross-edge-swap',
   actions:[place('C',6,6),place('E',6,3),place('A',6,9),place('F',6,12),place('H',6,15),
    rotate('D'),place('D',3,6),rotate('G'),place('G',0,6),read],
   expected:{count:7,pair:['A','C'],contacts:2,matches:1},
   recovery:[returnCard('E'),returnCard('A'),place('A',6,3),place('E',6,9),read]}],
  hints:{observe:'中心卡 C 的上下两边，各有哪些卡能贴上去。',
   relation:'同一条边上的候选会互相占用：上边用掉的那张，下边就再也拿不到。'},
  hintExamples:{
   authorPath:{from:[],action:place('C',6,6)},
   alternative:{from:[place('C',6,6),place('A',6,3)],action:place('E',6,9)},
   relationFallback:{from:[place('C',6,6),place('A',6,3),place('E',6,9),place('F',6,12),place('H',6,15),
    rotate('D'),place('D',3,6),rotate('G'),place('G',0,6),place('I',6,18)]},
  },
  evidenceBoundary:'穷举中心卡 C 上边落位 (6,3) 的全部九张卡与四种朝向，能形成恰好两格且两对符号都匹配的接缝的只有 A 与 E 两张（均为 0°）；穷举下边落位 (6,9)，只有 E 一张（0°）。两个候选集合相交于 E：把 E 放上上边后，下边落位再无任何候选可接，把 A 放上上边则 E 仍可接到下边。这是 S04 之外多出的判断——S04 的左右两侧候选集合互不相交，先接哪边都不影响另一边。诱例把 E 放上上边再把 A 放到下边，译读先报 A–C 的符号错配（接触两格、只匹配一对），换回 A 上、E 下后恢复通关并译读通过。未证明三分支树是唯一拓扑，也未证明必须用 A 或 E。',
 },
];

function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export const SIGNAL_LEVELS_S08_S11=freeze(levels);

export function getSignalLevelS08S11(id){
  const level=SIGNAL_LEVELS_S08_S11.find(entry=>entry.id===id);
  if(!level)throw new Error(`Unknown signal level: ${id}`);
  return level;
}

export const SIGNAL_HINTS_S08_S11={
 S08:{observe:'比比 B 卡右边的图案',relation:'同一落点只能放一张',preset:['B'],tray:['D','E'],target:'B'},
 S09:{observe:'看看两组之间的边',relation:'找张卡同时贴两组',mode:'groups'},
 S10:{observe:'数数 A 卡左边贴了几格',relation:'同一条缝只贴两格',preset:['A','G'],target:'A'},
 S11:{observe:'看看 C 卡上下两边',relation:'同一张卡只能接一边',placed:['C'],target:'C'},
};
