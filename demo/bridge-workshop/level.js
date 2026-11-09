// The workshop level as data: which rules module it runs on, its goal bands
// on the board, the rule texts a hint may cite, palette and save key.
// A second level is a new file like this one; the workshop shell
// (model/view/play) reads everything level-flavoured from here.
import * as B from '../fusion-lab/bridge.js';
export const LEVEL={
 rules:B,
 bounds:B.BOUNDS,
 saveKey:'star-bridge-workshop',
 colors:{A:'#bc885c',B:'#8e9c72',C:'#a48aae'},
 // Solid goals want their cells filled; hollow goals want them kept clear.
 // Drawn from the start so the player can see what the structure is for.
 goals:[
  {key:'deck',z:1,cells:[[0,1],[1,1],[2,1]],solid:true,
   fill:'#93c46d',hollowFill:'#7fae5a2e',stroke:'#c3e3a4',fillStroke:'#e4f3cc',arrow:'#e9f6d6'},
  {key:'tunnel',z:0,cells:[[1,0],[1,1],[1,2]],solid:false,
   blockedFill:'#c46a4e',blockedStroke:'#f2b394',stroke:'#8fd4ef',arrow:'#bfe6f2'},
 ],
 // The hint names the rule a move obeys, never just the target cell.
 rulesText:{
  vacated:'下层中间那一列必须留空，探测器要从这儿穿过',
  blocked:'不能堵住下层中间那一列',
  filled:'上层中间那一横必须铺满桥面',
  forced:'这一关里它的位置是定死的',
 },
 spotNames:[['西北角','北边中间','东北角'],['西边中间','正中','东边中间'],['西南角','南边中间','东南角']],
};
