// Frozen authoring candidates. These are not registered in the live route.
// Increment revision whenever a level's geometry or initial state changes.
export const BRIDGE_RULES_VERSION = 'bridge-voxel-1';
const freeze = value => {if (value && typeof value === 'object') {Object.values(value).forEach(freeze); Object.freeze(value);} return value;};
const routes = [{key:'lower',z:0,start:[1,0],end:[1,2],solid:false},{key:'upper',z:1,start:[0,1],end:[2,1],solid:true}];
const place = (id,x,y,z) => ({type:'place',id,x,y,z});
const candidate = (number, properties) => ({id:`bridge:${number}`,rulesVersion:BRIDGE_RULES_VERSION,revision:1,status:'candidate',bounds:[3,3,2],routes,
  hintScope:'initial-state-only',evidence:{solvable:'witness',unique:'unproven',optimal:'unproven',playerTest:'pending'},...properties});
export const BRIDGE_LEVELS = freeze([
  candidate('01', {
    title:'双层第一眼', decision:'辨认上层实体桥面与下层空路；预置仍可移动',
    pieces:{A:[[0,0,0],[0,0,1],[1,0,1]],B:[[0,0,0],[0,0,1]]},
    initial:{poses:{A:{x:0,y:1,z:0}},turns:{A:0,B:0}},
    witness:[place('B',2,1,0),{type:'trial'}],
    counterexample:{claim:'待放件合法落在下层入口后，下路被阻断',actions:[place('B',1,0,0),{type:'trial'}]},
    hints:{observation:'分别看上层桥头与下层入口。',relation:'上层要有实体连接，下层要保留连续空格。',action:place('B',2,1,0)},
  }),
  candidate('02', {
    title:'横桥翻身', decision:'初始两件均只有一列宽；平转第二件补齐桥面并避开下路',
    pieces:{A:[[0,0,0],[0,1,0],[0,1,1]],B:[[0,0,0],[0,0,1],[0,1,1]]},
    initial:{poses:{},turns:{A:0,B:0}},
    witness:[place('A',0,0,0),{type:'rotate',id:'B',axis:'Z'},place('B',1,1,0),{type:'trial'}],
    counterexample:{claim:'同一落点转向前合法但双路失败，平转后双路成功',actions:[place('A',0,0,0),place('B',1,1,0),{type:'trial'}]},
    hints:{observation:'观察第二件上层的两个桥格。',relation:'平转会同时改变上层覆盖和下层占位。',action:{type:'rotate',id:'B',axis:'Z'}},
  }),
  candidate('03', {
    title:'通道让位', decision:'上层已经连通仍不能送达；检查下层整排占位，再取回堵路件',
    pieces:{A:[[0,0,0],[0,0,1],[1,0,1]],B:[[0,0,0],[1,0,0],[1,0,1]]},
    initial:{poses:{},turns:{A:0,B:0}},
    witness:[place('A',0,1,0),{type:'rotate',id:'B',axis:'Z'},place('B',2,0,0),{type:'trial'}],
    counterexample:{claim:'两件均合法就位且上层相通，但下层中排三格全被占用；取回B后平转重放可以恢复',
      actions:[place('A',0,1,0),place('B',1,1,0),{type:'trial'}],
      recovery:[{type:'return',id:'B'},{type:'rotate',id:'B',axis:'Z'},place('B',2,0,0),{type:'trial'}]},
    hints:{observation:'上层已通时，再看下层中间一排。',relation:'合法落位和上层相通，都不能代替下层空路连续。',action:place('A',0,1,0)},
    evidenceBoundary:'见证只用平转；反例在全件合法就位时形成下层整排阻挡，不能只重试就通关。未证明唯一解、最优或指定动作必要。',
  }),
  candidate('04', {
    title:'三件初会', decision:'两件先成桥仍可能占掉第三件的完整体积',
    pieces:{A:[[0,0,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]],B:[[0,1,1],[1,0,1],[1,1,1],[2,1,0],[2,1,1]],C:[[0,0,0],[0,0,1],[0,1,0],[0,1,1],[0,2,0]]},
    initial:{poses:{},turns:{A:0,B:0,C:0}},
    witness:[place('A',1,0,0),place('C',0,0,0),place('B',0,1,0),{type:'trial'}],
    counterexample:{claim:'A与C已连通双路，但B在所有刚体朝向均无合法位置；必须调整已放构件',remaining:'B',actions:[place('A',1,1,0),place('C',0,0,0),{type:'trial'}]},
    hints:{observation:'看第三件的完整轮廓，不只看桥是否铺满。',relation:'桥通、空路通与全部构件就位必须同时成立。',action:place('A',1,0,0)},
  }),
]);
export function getBridgeLevel(id) {
  const level = BRIDGE_LEVELS.find(level => level.id === id);
  if (!level) throw new Error(`Unknown bridge level: ${id}`);
  return level;
}
