import {SIGNAL_RULES_VERSION} from '../../fusion-lab/signal-rules.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const returnCard=id=>({type:'return',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data for the second phase-one signal batch (S05-S07).
// The registry, the WeChat entry and the save format stay with the integration
// owner; this module only ships the level facts and their replay evidence.
const levels=[
 {
  id:'signal:05',localId:'S05',title:'相同第一格',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D2',
  teaching:'两张候选的第一对符号相同，比较第二对再决定把哪张放上去。',
  deck:{A:[5,2,0,0,2,4],B:[2,4,4,4,0,4],C:[1,2,3,1,4,1],D:[1,0,4,3,1,2],
   E:[5,3,5,1,1,0],F:[0,3,1,0,5,3],G:[2,3,0,4,1,1],H:[4,1,2,1,5,3],I:[4,1,3,0,5,2]},
  initialPoses:{A:pose(0,18),B:pose(0,21)},
  witness:[place('I',0,15),place('C',0,12),place('D',0,9),place('E',0,6),place('F',0,3),read],
  counterexamples:[{id:'same-first-cell',
   actions:[place('H',0,15),place('C',0,12),place('D',0,9),place('E',0,6),place('F',0,3),read],
   expected:{count:7,pair:['A','H'],contacts:2,matches:1},
   recovery:[returnCard('H'),place('I',0,15),read]}],
  hints:{observe:'把 I 卡和 H 卡并排比一比：它们只有一处符号相同。',relation:'同一条缝的两对符号都要分别相同，只对第一对还不够。'},
  hintExamples:{
   authorPath:{from:[],action:place('I',0,15)},
   alternative:{from:[place('H',0,15)],action:returnCard('H')},
   relationFallback:{from:[place('I',0,15),place('C',0,12),place('D',0,9),place('E',0,6),place('F',0,3),place('H',0,0)]},
  },
  evidenceBoundary:'见证验证双候选同位、正确候选两对都匹配、换回后主动译读通关；诱例摆满七张后译读指向 A–H 的符号错配（接触两格、只匹配第一对）。穷举确认预置开放端只有 I 能以正确接缝接上，H 可以放上去但第二对不匹配。未证明必须使用 I 卡或必须从这一端起手。',
 },
 {
  id:'signal:06',localId:'S06',title:'留在手里的两张',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D2',
  teaching:'九张只放七张：先组出连通的七张，多放的那两张要留在手里。',
  deck:{A:[0,1,0,5,5,5],B:[2,3,3,4,0,1],C:[4,5,3,0,2,3],D:[0,2,3,1,4,5],E:[1,3,3,3,0,2],
   F:[2,4,1,4,1,3],G:[3,5,2,0,2,4],H:[0,4,4,3,3,5],I:[5,0,0,3,0,2]},
  initialPoses:{},
  witness:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('F',0,6),place('G',0,3),read],
  counterexamples:[{id:'all-nine-on-paper',
   actions:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('F',0,6),place('G',0,3),place('H',0,0),read],
   expected:{count:8,badSeams:0,connected:true},
   recovery:[returnCard('H'),read]}],
  hints:{observe:'数一数托盘里还剩几张，再看纸面现在有几张。',relation:'九张里只放七张；纸面多于七张时译读只会报数量，多放的卡要收回待选区。'},
  hintExamples:{
   authorPath:{from:[],action:place('A',0,21)},
   alternative:{from:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('I',0,9)],action:returnCard('I')},
   relationFallback:{from:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('F',0,6),place('G',0,3),place('H',0,0)]},
  },
  evidenceBoundary:'见证验证空纸起手、九选七后主动译读通关；反例把第八张合法放下后译读报“纸面有8张，收回1张即可”，收回后恢复通关。穷举确认从作者首张 A 出发只有一处正确接缝（B 在 A 上方），另有一处需转向 90° 的侧接也算可行；未证明必须按作者顺序摆放，也未排除其他七张组合。',
 },
 {
  id:'signal:07',localId:'S07',title:'一条长链',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D1',
  teaching:'为末端留出能延伸的边；接不上的卡要收回重摆。',
  deck:{A:[0,1,1,5,2,1],B:[2,3,3,1,0,1],C:[4,5,0,4,2,3],D:[0,2,4,2,4,5],E:[1,3,4,2,0,2],
   F:[2,4,1,1,1,3],G:[3,5,2,0,2,4],H:[2,0,5,0,1,3],I:[0,3,4,3,3,0]},
  initialPoses:{},
  witness:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('F',0,6),place('G',0,3),read],
  counterexamples:[{id:'blocked-end',
   actions:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('H',0,6),place('G',0,3),read],
   expected:{count:7,pair:['G','H'],contacts:2,matches:1},
   recovery:[returnCard('G'),returnCard('H'),place('F',0,6),place('G',0,3),read]}],
  hints:{observe:'看链的末端还剩哪条边能接。',relation:'末端边决定还能接什么；接不上的卡要先收回待选区再重摆。'},
  hintExamples:{
   authorPath:{from:[],action:place('A',0,21)},
   alternative:{from:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('H',0,6)],action:returnCard('H')},
   relationFallback:{from:[place('A',0,21),place('B',0,18),place('C',0,15),place('D',0,12),place('E',0,9),place('F',0,6),place('G',0,3),place('H',0,0)]},
  },
  evidenceBoundary:'见证验证空纸起手、七卡链终局后主动译读通关；诱例里 H 与 E 正确相接（两格全对）却堵住末端，玩家把 G 放到 H 上方后译读报 G–H 错配，撤回重摆后通关。按“每次放置都与现有牌正确相接且保持连通”的扩展模型穷举，该六张局面没有任何延伸，因此末端确实无法再接。未证明必须沿链的单向顺序摆放。与 S06 的同口径比较记录在 demo/tests/phase-one-signal-s05-s07.test.js。',
 },
];

function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export const SIGNAL_LEVELS_S05_S07=freeze(levels);

export function getSignalLevelS05S07(id){
  const level=SIGNAL_LEVELS_S05_S07.find(entry=>entry.id===id);
  if(!level)throw new Error(`Unknown signal level: ${id}`);
  return level;
}

export const SIGNAL_HINTS_S05_S07={
 S05:{observe:'比比 H 卡和 I 卡',relation:'第二对图案也要对上',tray:['H','I'],target:'H'},
 S06:{observe:'数数纸面有几张',relation:'九张里挑七张上纸面'},
 S07:{observe:'看看链尾哪条边还能接',relation:'接不上就换张卡',mode:'chain'},
};
