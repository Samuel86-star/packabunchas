const {getStarChartLevel}=require('./chart-levels.js');
const {validSnapshot,validLedger}=require('./chart-session.js');
const CHART_KEY='jigsaw:01',level=getStarChartLevel('J01');
function validateChart(record){
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 assert(record&&Number.isSafeInteger(record.order)&&record.order>=0&&Array.isArray(record.finished),'星图存档版本异常');
 assert(record.finished.length<=1&&record.finished.every(key=>key===CHART_KEY),'星图关卡记录异常');
 assert(record.draft===null||record.draft&&typeof record.draft==='object','星图盘面异常');
 if(record.draft){
  const d=record.draft,s=d.session;
  assert(!record.finished.length&&d.key===CHART_KEY&&d.version===1&&s&&s.schema===1&&s.levelId===level.id&&s.signature===level.signature&&Number.isSafeInteger(s.attemptId)&&s.attemptId>=0&&Number.isSafeInteger(s.sequence)&&s.sequence>=0&&validSnapshot(level,s.board),'星图盘面版本或拼片异常');
  assert(s.board.placed.length<level.pieces.length&&s.completionId===null,'星图完成记录异常');
  assert(!s.restart||validSnapshot(level,s.restart.memory)&&validSnapshot(level,s.restart.confirmed),'星图撤销历史异常');
  assert(d.hints===undefined||validLedger(level,d.hints),'星图提示记录异常');
 }
 assert((record.order>0)===Boolean(record.draft||record.finished.length),'星图进度来源异常');
 return true;
}
module.exports={validateChart,CHART_KEY};
