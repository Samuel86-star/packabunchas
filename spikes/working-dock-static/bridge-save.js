const {BRIDGE_LEVELS}=require('./bridge-levels.js');
const {createBridge}=require('./bridge-model.js');
const games=BRIDGE_LEVELS.map(createBridge);
function validateBridge(record){
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 assert(record&&Number.isSafeInteger(record.order)&&record.order>=0&&Array.isArray(record.finished),'立交存档版本异常');
 assert(record.finished.length<=games.length&&record.finished.every((key,i)=>key===games[i].level.id),'立交关卡记录异常');
 assert(record.draft===null||record.draft&&typeof record.draft==='object','立交盘面异常');
 if(record.draft){const d=record.draft,g=games[record.finished.length];assert(g&&d.key===g.level.id&&d.rulesVersion===g.level.rulesVersion&&d.revision===g.level.revision&&g.validSession(d.session),'立交盘面版本或构件异常');}
 assert((record.order>0)===Boolean(record.draft||record.finished.length),'立交进度来源异常');
 return true;
}
module.exports={validateBridge};
