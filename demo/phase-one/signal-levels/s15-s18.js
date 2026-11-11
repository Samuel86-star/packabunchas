import {SIGNAL_RULES_VERSION} from '../../fusion-lab/signal-rules.js';

const pose=(x,y,r=0)=>({x,y,r});
const place=(id,x,y)=>({type:'place',id,x,y});
const rotate=id=>({type:'rotate',id});
const returnCard=id=>({type:'return',id});
const read={type:'read'};
const evidence={status:'candidate',solvability:'witness',necessity:'unproven',optimality:'unproven',humanPlaytest:'not-run'};

// Frozen authored data for the fifth phase-one signal batch (S15-S18).
// The registry, the WeChat entry and the save format stay with the integration
// owner; this module only ships the level facts and their replay evidence.
const levels=[
 {
  repro:{
   preset:[
     "A(0,9,0°)",
     "B(0,6,0°)",
     "C(2,10,90°)"
   ],
   steps:[
     {
       "card": "E",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,3"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "A",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "C",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,9"
     },
     {
       "card": "C",
       "turn": 1,
       "spot": "2,10"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,12"
     },
     {
       "card": "H",
       "turn": 0,
       "spot": "0,15"
     },
     {
       "card": "I",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,3"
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
       "turn": 0,
       "spot": "0,12"
     }
   ],
  },
  id:'signal:15',localId:'S15',title:'换掉中枢',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'branched-tree',difficulty:'D3',
  teaching:'A 卡是预置的中枢；换成 D 卡也能接住两边，但中枢下方能续的卡随之换人。',
  claims:[
   {kind:'local-legal',subject:'A 与 D 作为中枢时与 B、C 的接缝，以及中枢下方的候选',basis:'exhaustive-enumeration',result:'两张中心都能接住两边；保留 A 时下方可接 E 与 H，换成 D 后只剩 F'},
   {kind:'solution-exists',subject:'保留中枢与换掉中枢两条见证回放',basis:'replay',result:'两次都是七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'必须保留 A 作中枢',basis:'not-proven',result:'未证：换掉中枢的回放同样通过，已证两种中枢都能通关'},
  ],
  deck:{A:[0,1,2,3,0,4],B:[5,0,1,2,0,1],C:[3,4,5,0,3,4],D:[0,1,1,3,1,4],E:[0,4,2,3,3,4],
   F:[1,4,4,5,3,4],G:[0,1,2,3,5,0],H:[3,4,4,5,0,1],I:[0,1,2,3,4,5]},
  initialPoses:{A:pose(0,9),B:pose(0,6),C:pose(2,10,1)},
  witness:[place('E',0,12),place('H',0,15),place('I',0,18),place('G',0,3),read],
  extraReplays:[{id:'hub-swap',
   actions:[returnCard('A'),returnCard('C'),place('D',0,9),place('C',2,10),
    place('F',0,12),place('H',0,15),place('I',0,18),place('G',0,3),read]}],
  counterexamples:[{id:'wrong-tail',
   actions:[returnCard('A'),returnCard('C'),place('D',0,9),place('C',2,10),place('E',0,12),
    place('H',0,15),place('I',0,18),place('G',0,3),read],
   expected:{count:7,pair:['D','E'],contacts:2,matches:1},
   recovery:[returnCard('E'),place('F',0,12),read]}],
  hints:{observe:'看中枢卡下方的那个落位，再把 D 卡转过来比一比。',
   relation:'预置不是锁定：中心可以换成 D，但换过之后下面能续上的卡也换了。'},
  hintExamples:{
   authorPath:{from:[],action:place('E',0,12)},
   alternative:{from:[returnCard('A'),returnCard('C'),place('D',0,9),place('C',2,10)],action:place('F',0,12)},
   relationFallback:{from:[place('E',0,12),place('H',0,15),place('I',0,18),place('G',0,3),rotate('F'),place('F',5,10)]},
  },
  evidenceBoundary:'见证保留预置中枢 A，下方落位上接 E 卡，七张连通后译读通过；另一条回放把 A 与 C 收回、换上 D 卡当中枢，再由 F 卡续在下方，同样译读通过，证明预置的中枢可以局部拆换。对照两局在中枢正下方的落位：保留 A 时那里能接 E（另有 H 可以侧贴进去），换成 D 之后只剩 F 可接，E 接不上了，两组候选互不相交。诱例在换成 D 之后仍把 E 接到下方，译读先报 D–E 的符号错配（接触两格、只匹配一对），取回 E 换 F 后恢复通关。两条路都能通关，未证明必须保留 A 或必须换成 D。',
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
       "card": "F",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 1,
       "spot": "2,16"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,7"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "D",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "0,18"
     },
     {
       "card": "G",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "G",
       "turn": 1,
       "spot": "2,16"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "2,7"
     }
   ],
   decoyRead:'C与E：两对符号必须分别相同。',
   recovery:[
     {
       "card": "D",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,6"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "0,18"
     }
   ],
  },
  id:'signal:16',localId:'S16',title:'两头同时延长',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D4',
  teaching:'D 卡在链的两端都接得上，但一张卡只能占一头；占错了一头，另一头就再无候选。',
  claims:[
   {kind:'local-legal',subject:'D 卡分别接在链两端的接缝',basis:'replay',result:'两端都是两格接触且两对符号都匹配'},
   {kind:'solution-exists',subject:'两端各分配一张卡的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'D 被放到上端后下端再无候选',basis:'exhaustive-enumeration',result:'已证：下端落位对剩余五张卡四种朝向后候选为零'},
  ],
  deck:{A:[3,4,0,5,1,1],B:[1,1,2,3,4,5],C:[4,5,0,2,0,1],D:[0,1,1,3,3,4],E:[0,2,0,2,3,4],
   F:[5,1,4,3,3,4],G:[2,3,5,0,2,1],H:[4,5,1,2,3,4],I:[1,2,3,4,5,1]},
  initialPoses:{A:pose(0,9),B:pose(0,12),C:pose(0,15)},
  witness:[place('F',0,6),place('D',0,18),rotate('G'),place('G',2,16),rotate('H'),place('H',2,7),read],
  extraReplays:[],
  attachments:[
   {id:'top-end',card:'D',pose:{x:0,y:6,r:0},partner:'A'},
   {id:'bottom-end',card:'D',pose:{x:0,y:18,r:0},partner:'C'},
  ],
  counterexamples:[{id:'wrong-end',
   actions:[place('D',0,6),place('E',0,18),rotate('G'),place('G',2,16),rotate('H'),place('H',2,7),read],
   expected:{count:7,pair:['C','E'],contacts:2,matches:1},
   recovery:[returnCard('D'),returnCard('E'),place('F',0,6),place('D',0,18),read]}],
  hints:{observe:'链的两个末端，各有哪些卡能贴上去。',
   relation:'同一张卡不能同时占两端：D 卡两头都接得上，只能占一头，另一头就空了。'},
  hintExamples:{
   authorPath:{from:[],action:place('F',0,6)},
   alternative:{from:[place('F',0,6)],action:place('D',0,18)},
   relationFallback:{from:[place('F',0,6),place('D',0,18),rotate('G'),place('G',2,16),rotate('H'),place('H',2,7),rotate('I'),place('I',2,10)]},
  },
  evidenceBoundary:'从预置的三张链出发，D 卡分别落在上端 (0,6) 与下端 (0,18) 都能形成恰好两格、两对符号都匹配的接缝，证明一张卡可接两端；见证回放让 F 卡占上端、D 卡占下端，七张连通后译读通过。穷举下端落位 (0,18)：除 D 以外的五张卡在四种朝向下都无法形成合法接缝，所以 D 一旦被放到上端，下端就再无候选可接。诱例正是这样错配：D 放上端、E 放下端，译读先报 C–E 的符号错配（接触两格、只匹配一对），把 D 换到下端、F 放上端后恢复通关。未证明只有这一种两端分配。',
 },
 {
  repro:{
   preset:[],
   steps:[
     {
       "card": "G",
       "turn": 0,
       "spot": "3,0"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "3,3"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "3,6"
     },
     {
       "card": "A",
       "turn": 0,
       "spot": "3,9"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "3,12"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "3,15"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "0,1"
     }
   ],
   read:'七张卡连成完整星讯；真实排布已保存。',
   decoy:[
     {
       "card": "A",
       "turn": 0,
       "spot": "3,9"
     },
     {
       "card": "B",
       "turn": 0,
       "spot": "3,12"
     },
     {
       "card": "C",
       "turn": 0,
       "spot": "3,15"
     },
     {
       "card": "D",
       "turn": 0,
       "spot": "3,6"
     }
   ],
   decoyRead:'纸面有4张，还差3张。',
   recovery:[
     {
       "card": "D",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "E",
       "turn": 0,
       "spot": "3,6"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "3,3"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "3,0"
     },
     {
       "card": "H",
       "turn": "转向",
       "spot": "-"
     },
     {
       "card": "H",
       "turn": 1,
       "spot": "0,1"
     }
   ],
  },
  id:'signal:17',localId:'S17',title:'接得上却走不远',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'chain',difficulty:'D4',
  teaching:'D 卡接上 A 之后，纸面就再没有位置能接下一张；把它挪开，路才重新打开。',
  claims:[
   {kind:'local-legal',subject:'诱例里 A–D 的接缝',basis:'replay',result:'两格接触，两对符号都匹配'},
   {kind:'solution-exists',subject:'收回 D 之后的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'固定四张卡时无法扩到七张',basis:'exhaustive-enumeration',result:'已证：五张剩余卡四种朝向全部落位穷举后合法落位为零'},
  ],
  deck:{A:[0,1,1,2,1,2],B:[1,2,1,2,1,2],C:[1,2,1,1,1,1],D:[2,2,2,2,0,1],E:[3,0,4,5,0,1],
   F:[4,0,3,4,3,0],G:[5,5,3,0,4,0],H:[3,4,3,0,4,5],I:[5,0,4,5,3,0]},
  initialPoses:{},
  witness:[place('G',3,0),place('F',3,3),place('E',3,6),place('A',3,9),place('B',3,12),
   place('C',3,15),rotate('H'),place('H',0,1),read],
  extraReplays:[],
  locked:{
   cards:[{id:'A',x:3,y:9,r:0},{id:'B',x:3,y:12,r:0},{id:'C',x:3,y:15,r:0},{id:'D',x:3,y:6,r:0}],
   seams:[['A','B'],['B','C'],['A','D']],
   note:'这四张卡固定在纸面上，朝向与三条接缝关系都不动；其余五张只能新放，不能挪动这四张，也不能把它们收回。',
   searchRange:'剩余五张 E、F、G、H、I，各四种朝向，落在纸面任意不与已放卡重叠、且与已放卡接触的格位；按正式纸面规则，只接受与已放卡每一处接触都是恰好两格且两对符号都相同的落位。',
  },
  counterexamples:[{id:'dead-end',
   actions:[place('A',3,9),place('B',3,12),place('C',3,15),place('D',3,6),read],
   expected:{count:4,badSeams:0,connected:true},
   recovery:[returnCard('D'),place('E',3,6),place('F',3,3),place('G',3,0),rotate('H'),place('H',0,1),read]}],
  hints:{observe:'D 卡接到 A 之后，纸面还剩哪些位置能接下一张。',
   relation:'接得上不等于走得远：这一步把后面的路封住了，要先把这张卡挪开。'},
  hintExamples:{
   authorPath:{from:[],action:place('G',3,0)},
   alternative:{from:[place('G',3,0),place('F',3,3)],action:place('E',3,6)},
   relationFallback:{from:[place('G',3,0),place('F',3,3),place('E',3,6),place('A',3,9),place('B',3,12),
    place('C',3,15),rotate('H'),place('H',0,1),place('I',0,3)]},
  },
  evidenceBoundary:'诱例把 D 卡接在 A 上方，四张卡组成合法的一列：A–B、B–C、A–D 三条缝都恰好两格且两对符号都相同，本地接缝合法。固定这四张卡与三条接缝关系后，按正式纸面规则穷举其余五张卡的四种朝向与全部可接格位，能与这四张卡形成合法接缝的落位为零，因此纸面无法再扩到七张；搜索范围与用时都记录在锁定条件里，未标记为未证。解除“固定 D 卡”这一条约束（把 D 收回）后，E、F、G、H 依次补上同一列，七张连通并译读通过。未证明这四张固定卡是唯一的死路组合，也未证明死路只有这一种成因。',
 },
 {
  repro:{
   preset:[
     "A(0,9,0°)",
     "B(0,12,0°)",
     "C(5,9,0°)",
     "D(5,12,0°)"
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
       "spot": "0,6"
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
       "spot": "3,6"
     },
     {
       "card": "G",
       "turn": 0,
       "spot": "0,15"
     }
   ],
   decoyRead:'E与F：两对符号必须分别相同。',
   recovery:[
     {
       "card": "F",
       "turn": "收回",
       "spot": "-"
     },
     {
       "card": "F",
       "turn": 0,
       "spot": "0,6"
     }
   ],
  },
  id:'signal:18',localId:'S18',title:'分组合流',rulesVersion:SIGNAL_RULES_VERSION,levelVersion:1,
  source:'phase-one-authored',evidence:{...evidence},expectedTopology:'bridged-chain',difficulty:'D4',
  teaching:'两组各两张；桥接卡接上两组还不够，它若同时碰到第三张卡，那条旁接也得合法。',
  claims:[
   {kind:'local-legal',subject:'桥接卡通向两组的两条主缝与诱例里的旁接',basis:'replay',result:'两条主缝两格全匹配；旁接两格只匹配一半'},
   {kind:'solution-exists',subject:'避开旁接后的见证回放',basis:'replay',result:'七张连通，主动译读通过'},
   {kind:'necessary-condition',subject:'桥接卡只需核对通向两组的两条主缝',basis:'not-proven',result:'未证：只验证旁接确实会出错，未枚举全部桥接落位'},
  ],
  deck:{A:[0,0,1,2,3,4],B:[3,4,5,0,1,2],C:[1,3,4,5,0,1],D:[0,1,2,3,4,5],E:[1,4,0,0,0,2],
   F:[1,2,3,4,0,0],G:[1,2,5,0,1,2],H:[3,4,5,0,0,2],I:[1,2,3,4,5,0]},
  initialPoses:{A:pose(0,9),B:pose(0,12),C:pose(5,9),D:pose(5,12)},
  witness:[rotate('E'),place('E',2,9),place('F',0,6),place('G',0,15),read],
  extraReplays:[],
  counterexamples:[{id:'side-seam',
   actions:[rotate('E'),place('E',2,9),place('F',3,6),place('G',0,15),read],
   expected:{count:7,pair:['E','F'],contacts:2,matches:1},
   recovery:[returnCard('F'),place('F',0,6),read]}],
  hints:{observe:'桥接卡落下后，看它四周还有没有别的卡。',
   relation:'接上两组只是两条主缝；桥接卡若还挨着第三张卡，那条旁接也要恰好两格且符号相同。'},
  hintExamples:{
   authorPath:{from:[],action:rotate('E')},
   alternative:{from:[rotate('E'),place('E',2,9)],action:place('F',0,6)},
   relationFallback:{from:[rotate('E'),place('E',2,9),place('F',0,6),place('G',0,15),rotate('H'),place('H',2,16)]},
  },
  evidenceBoundary:'见证里 E 卡转向 90° 落在 (2,9)，与 A、B 一组和 C、D 一组各形成一条恰好两格、两对符号都匹配的接缝，七张连通后译读通过。诱例把 F 卡放在桥接卡上方 (3,6)，它与桥接卡 E 产生一条两格接触、只匹配一半的旁接，译读按顺序先报 E–F 的旁接而不是任何主缝；把 F 收回并改放到 A 卡上方 (0,6) 后旁接消失，七张连通后译读通过。比 S09 多出的判断正在此处：S09 的桥接位四周是空的，只需核对通向两组的两条主缝；本关桥接位上方还有落位，桥接卡会顺手压到第三张卡，核对范围从两条主缝扩到整片邻域。未证明只有这一处桥接位，也未穷举全部七张解。',
 },
];

function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export const SIGNAL_LEVELS_S15_S18=freeze(levels);

export function getSignalLevelS15S18(id){
  const level=SIGNAL_LEVELS_S15_S18.find(entry=>entry.id===id);
  if(!level)throw new Error(`Unknown signal level: ${id}`);
  return level;
}

export const SIGNAL_HINTS_S15_S18={
 S15:{observe:'看看 A 卡下边的图案',relation:'换中间卡，下边也会变',preset:['A','B','C'],tray:['D'],target:'A'},
 S16:{observe:'比较链的两个末端',relation:'同一张卡只能接一头',mode:'chain'},
 S17:{observe:'看看接上 D 后还有哪条边',relation:'接不下去就挪开 D 卡',seam:['A','D'],target:'D'},
 S18:{observe:'看看两组间还有谁',relation:'桥卡碰到的缝都要对齐',mode:'groups'},
};
