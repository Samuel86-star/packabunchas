import {SIGNAL_RULES_VERSION} from '../../fusion-lab/signal-rules.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const rotate=id=>({type:'rotate',id});
const returnCard=id=>({type:'return',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data for the fourth phase-one signal batch (S12-S14).
// The registry, the WeChat entry and the save format stay with the integration
// owner; this module only ships the level facts and their replay evidence.
const levels=[
 {
  repro:{
   preset:[
     "A(0,9,0°)",
     "B(0,12,0°)",
     "C(0,15,0°)"
   ],
   steps:[
     {
       "card": "D",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,4"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,18"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "E",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,4"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,18"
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
       "turn": 0,
       "spot": "0,6"
     }
   ],
  },
  id:'signal:12',localId:'S12',title:'近似替身',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D2',
  teaching:'D 与 E 长得极像，六枚里只差两枚；都能接到链尾，接上之后能续接的卡却不同。',
  claims:[
   {kind:'local-legal',subject:'D 与 E 接在链尾 A 上的接缝',basis:'replay',result:'两格接触，两对符号都匹配'},
   {kind:'solution-exists',subject:'D 分支与 E 分支两条见证回放',basis:'replay',result:'两次都是七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须使用 D 卡',basis:'not-proven',result:'未证：只验证两条路各自合法，未枚举全部七张解'},
  ],
  deck:{A:[0,1,2,3,4,5],B:[4,5,0,1,2,3],C:[2,3,4,5,0,1],D:[0,2,3,1,0,1],E:[2,2,3,3,0,1],
   F:[4,5,0,1,0,2],G:[1,2,2,3,2,2],H:[0,1,4,5,1,2],I:[0,1,0,1,2,3]},
  initialPoses:{A:pose(0,9),B:pose(0,12),C:pose(0,15)},
  witness:[place('D',0,6),place('F',0,3),rotate('H'),place('H',2,4),place('I',0,18),read],
  extraReplays:[{id:'other-substitute',
   actions:[place('E',0,6),place('G',0,3),place('H',0,0),place('I',0,18),read]}],
  counterexamples:[{id:'substitute-follower',
   actions:[place('E',0,6),place('F',0,3),rotate('H'),place('H',2,4),place('I',0,18),read],
   expected:{count:7,pair:['E','F'],contacts:2,matches:1},
   recovery:[returnCard('E'),place('D',0,6),read]}],
  hints:{observe:'把 D 卡和 E 卡并排比一比，六枚符号只差两枚。',
   relation:'长得像不等于一样：接上链尾之后，各自能续上的卡是不一样的。'},
  hintExamples:{
   authorPath:{from:[],action:place('D',0,6)},
   alternative:{from:[place('E',0,6),place('G',0,3)],action:place('H',0,0)},
   relationFallback:{from:[place('D',0,6),place('F',0,3),rotate('H'),place('H',2,4),place('I',0,18),rotate('E'),place('E',5,4)]},
  },
  evidenceBoundary:'见证验证 D 卡接在链尾 A 上方后，链尾正上方的落位上只有 F 卡能续上；E 卡接在同一位置后，同一落位上只有 G 卡能续上（F 卡在那里第二对符号对不上，G 卡却能贴上，两张替身的差别只落在两枚符号上）。诱例验证 F 接到 E 卡旁边时译读先报 E–F 的符号错配（接触两格、只匹配一对），取回 E 换 D 后恢复通关。另一条回放用 E 卡起手，改由 G 卡续接，同样译读通过，证明两条路都是合法终局。D 与 E 的六枚符号中四枚相同、两枚不同，仅这一处差异就足以改变后续可接的卡。未逐一枚举 D 卡四周的其他续接位置（G 卡仍能以 180° 侧贴在 D 卡旁，但不是同一个续接口）。未证明必须使用 D，也未穷举全部七张解。',
 },
 {
  repro:{
   preset:[
     "A(0,9,0°)",
     "B(0,12,0°)",
     "C(0,15,0°)"
   ],
   steps:[
     {
       "card": "G",
       "turn": 0,
       "spot": "0,0"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,6"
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
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "G",
       "turn": 0,
       "spot": "0,0"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "2,10"
     }
   ],
   decoyRead:'B与D：接触必须恰好两格。',
   recovery:[
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     }
   ],
  },
  id:'signal:13',localId:'S13',title:'意外的侧缝',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D3',
  teaching:'新卡和目标卡的缝是好的，可它还顺手碰到了第三张卡；非目标接触同样要算。',
  claims:[
   {kind:'local-legal',subject:'诱例里 A–D 的目标缝与 B–D 的旁接',basis:'replay',result:'目标缝两格全匹配；旁接只有一格接触'},
   {kind:'solution-exists',subject:'转向 D 后的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须转向 D 才能接上 A 卡',basis:'not-proven',result:'未证：只验证转向可行，未枚举其他落点'},
  ],
  deck:{A:[0,1,2,3,4,3],B:[4,3,5,0,1,2],C:[1,2,3,4,5,0],D:[3,1,3,2,3,3],E:[3,4,5,0,0,1],
   F:[1,2,3,4,3,4],G:[5,0,1,2,1,2],H:[3,4,5,0,0,2],I:[0,2,3,4,5,0]},
  initialPoses:{A:pose(0,9),B:pose(0,12),C:pose(0,15)},
  witness:[place('G',0,0),place('F',0,3),place('E',0,6),rotate('D'),place('D',2,10),read],
  extraReplays:[],
  counterexamples:[{id:'extra-side-touch',
   actions:[place('G',0,0),place('F',0,3),place('E',0,6),place('D',2,10),read],
   expected:{count:7,pair:['B','D'],contacts:1,matches:1},
   recovery:[rotate('D'),read]}],
  hints:{observe:'新卡落下后，看它除了目标卡之外还挨着谁。',
   relation:'目标缝对了不算完；和第三张卡的旁接也要恰好两格且符号相同。'},
  hintExamples:{
   authorPath:{from:[],action:place('G',0,0)},
   alternative:{from:[place('G',0,0),place('F',0,3),place('E',0,6),place('D',2,10)],action:rotate('D')},
   relationFallback:{from:[place('G',0,0),place('F',0,3),place('E',0,6),rotate('D'),place('D',2,10),rotate('H'),place('H',2,13)]},
  },
  evidenceBoundary:'诱例把 D 卡以初始朝向贴在 A 卡右侧：目标缝 A–D 仍是恰好两格且两对符号都匹配，但同一张卡顺手挨到了下方的 B 卡，多出一条只有一格接触的旁接；摆足七张后译读按接触格数优先报 B–D 的接触必须恰好两格，而不是 A–D 的问题。把 D 转 90° 后旁接消失、目标缝仍合法，七张连成一组后译读通过。未证明必须转向 D，也未穷举其他落点。',
 },
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "A",
       "turn": 0,
       "spot": "3,0"
     },
     {
       "card": "B",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "B",
       "turn": 1,
       "spot": "5,1"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "5,3"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "5,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "5,9"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "5,12"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "A",
       "turn": 0,
       "spot": "3,0"
     },
     {
       "card": "B",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "B",
       "turn": 1,
       "spot": "5,1"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "5,3"
     },
     {
       "card": "D",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 1,
       "spot": "2,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "2,5"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "2,8"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "2,11"
     }
   ],
   decoyRead:'D与E：两对符号必须分别相同。',
   recovery:[
     {
       "card": "E",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "5,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "5,9"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "5,12"
     }
   ],
  },
  id:'signal:14',localId:'S14',title:'闭环还是树',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'mixed',difficulty:'D3',
  teaching:'同一套九张能拼出两种终局：一张接缝图是树，另一张含环；补最后一笔时常会多出旁接。',
  claims:[
   {kind:'local-legal',subject:'闭环诱例里的 A–D、C–D 与 D–E 三条缝',basis:'replay',result:'前两条合法闭合环，第三条只匹配一半'},
   {kind:'solution-exists',subject:'树终局与环终局两条见证回放',basis:'replay',result:'两次都是七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'闭环是唯一终局拓扑',basis:'not-proven',result:'未证：树终局同样通过，已证存在两种拓扑'},
  ],
  deck:{A:[0,1,2,3,4,2],B:[5,0,1,2,3,2],C:[2,2,4,3,4,0],D:[2,4,4,1,5,4],E:[4,0,0,1,2,3],
   F:[2,3,4,5,0,1],G:[0,1,2,3,4,5],H:[0,1,2,3,0,1],I:[4,5,0,1,2,3]},
  initialPoses:{},
  witness:[place('A',3,0),rotate('B'),place('B',5,1),place('C',5,3),rotate('D'),place('D',2,3),
   place('E',5,6),place('F',5,9),place('G',5,12),read],
  extraReplays:[{id:'tree-ending',
   actions:[place('A',3,0),rotate('B'),place('B',5,1),place('C',5,3),rotate('D'),place('D',0,1),
    place('E',5,6),place('F',5,9),place('G',5,12),read]}],
  counterexamples:[{id:'closure-side-seam',
   actions:[place('A',3,0),rotate('B'),place('B',5,1),place('C',5,3),rotate('D'),place('D',2,3),
    place('E',2,5),place('F',2,8),place('G',2,11),read],
   expected:{count:7,pair:['D','E'],contacts:2,matches:1},
   recovery:[returnCard('E'),returnCard('F'),returnCard('G'),place('E',5,6),place('F',5,9),place('G',5,12),read]}],
  hints:{observe:'数一数七张之间的正确接缝有几条。',
   relation:'树有六条缝，环有七条；补最后一笔时要看它会不会碰到别的卡。'},
  hintExamples:{
   authorPath:{from:[],action:place('A',3,0)},
   alternative:{from:[place('A',3,0),rotate('B'),place('B',5,1),place('C',5,3),rotate('D'),place('D',0,1)],action:place('E',5,6)},
   relationFallback:{from:[place('A',3,0),rotate('B'),place('B',5,1),place('C',5,3),rotate('D'),place('D',0,1),
    place('E',5,6),place('F',5,9),place('G',5,12),rotate('H'),place('H',7,6)]},
  },
  evidenceBoundary:'同一套九张牌交出两条七张终局：环终局的接缝图为 A–B、B–C、C–D、D–A 加 C–E、E–F、F–G，共七条缝并含环 A–B–C–D–A；树终局的接缝图为 A–B、B–C、A–D、C–E、E–F、F–G，共六条缝且无环。两者都经主动译读通过，证明合法终局不止一种拓扑。诱例里 D 卡把环闭上（A–D 与 C–D 都合法），却顺手压到挂在下方的 E 卡，多出一条符号只对一半的旁接，译读先报 D–E；取回 E、F、G 改挂到 C 下方后恢复通关。未证明闭环是必要终局，也未穷举全部七张解。',
 },
];

function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export const SIGNAL_LEVELS_S12_S14=freeze(levels);

export function getSignalLevelS12S14(id){
  const level=SIGNAL_LEVELS_S12_S14.find(entry=>entry.id===id);
  if(!level)throw new Error(`Unknown signal level: ${id}`);
  return level;
}

export const SIGNAL_HINTS_S12_S14={
 S12:{observe:'比比 D 卡和 E 卡',relation:'接好后再比较空边',tray:['D','E'],target:'D'},
 S13:{observe:'看看链尾旁边还有谁',relation:'新卡贴到的缝都要对齐',preset:['A','B','C'],target:'C'},
 S14:{observe:'数数已经接好的缝',relation:'接成环时也要检查旁边',mode:'seams'},
};
