// One confirmed record contains the original packing payload and the independent
// route drafts. Only a successful normal start changes the cross-route order.
const {PACKING_SAVE_KEY}=require('./dist/packing-storage.js');
const {levels}=require('./convoy-levels.js');
const {validateTracks}=require('./convoy-model.js');
const {validateBridge}=require('./bridge-save.js');
const {validateChart}=require('./chart-save.js');
const KEY='working-dock.journey.v1';
const emptyRoute=()=>({order:0,finished:[],draft:null});
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
function checkConvoy(c){
  assert(c&&Number.isSafeInteger(c.order)&&c.order>=0&&Array.isArray(c.finished),'编队存档版本异常');
  assert(c.finished.length<=levels.length&&c.finished.every((v,i)=>v===levels[i].key),'编队关卡记录异常');
  assert(c.draft===null||c.draft&&typeof c.draft==='object','编队盘面异常');
  if(c.draft){
    const l=levels[c.finished.length],d=c.draft;
    assert(l&&d.key===l.key&&d.version===l.version&&validateTracks(l,d.tracks).ok&&Array.isArray(d.history)&&d.history.length<=200&&d.history.every(t=>validateTracks(l,t).ok),'编队盘面版本或轨道异常');
  }
  assert((c.order>0)===Boolean(c.draft||c.finished.length),'编队进度来源异常');
}
function createJourney(storage){
  let expected,pending,data,blocked='';
  try{
    expected=storage.getItem(KEY);
    data=expected===null?{version:3,packing:storage.getItem(PACKING_SAVE_KEY),convoy:emptyRoute(),bridge:emptyRoute(),chart:emptyRoute()}:JSON.parse(expected);
    // Upgrade in memory; the first confirmed game write publishes the envelope.
    if(data?.version===1&&!Object.hasOwn(data,'bridge'))data={...data,version:2,bridge:emptyRoute()};
    if(data?.version===2&&!Object.hasOwn(data,'chart'))data={...data,version:3,chart:emptyRoute()};
    assert(data?.version===3&&(data.packing===null||typeof data.packing==='string'),'船坞存档版本异常');
    if(data.packing!==null){
      const p=JSON.parse(data.packing),order=p.packing?.dockVisit??0;
      assert(Number.isSafeInteger(order)&&order>=0,'船舱访问记录异常');
    }
    checkConvoy(data.convoy);validateBridge(data.bridge);validateChart(data.chart);
  }catch(e){blocked=e.message;data={version:3,packing:null,convoy:emptyRoute(),bridge:emptyRoute(),chart:emptyRoute()};}
  function checked(){
    assert(!blocked,'存档受保护，请重新进入');
    const actual=storage.getItem(KEY);
    if(pending&&actual===pending){data=JSON.parse(actual);expected=actual;pending=null;}
    if(actual!==expected){blocked='存档已在其他会话更新';throw Error(blocked);}
    if(actual===null&&storage.getItem(PACKING_SAVE_KEY)!==data.packing){blocked='船舱来源记录已更新';throw Error(blocked);}
  }
  function commit(next){
    checked();const raw=JSON.stringify(next);pending=raw;
    storage.setItem(KEY,raw);assert(storage.getItem(KEY)===raw,'存档写入尚未确认');
    expected=raw;data=next;pending=null;
  }
  let lastPackingRaw=null,lastPackingOrder=0;
  function packingOrder(){
    if(data.packing!==lastPackingRaw){
      const p=data.packing?JSON.parse(data.packing):null;
      lastPackingOrder=p?.packing?.dockVisit??(Object.keys(p?.cleared??{}).length||p?.current?.history?.length?1:0);
      lastPackingRaw=data.packing;
    }
    return lastPackingOrder;
  }
  function saveRoute(key,value,validate){
    checked();validate(value);
    // A committed receipt survives an interrupted readback and an older board.
    const prior=data[key];
    assert(value.order>=prior.order&&value.finished.length>=prior.finished.length&&value.finished.length<=prior.finished.length+1,'路线进度已更新，请重新进入');
    commit({...data,[key]:value});
  }
  return {
    get issue(){return blocked;},
    get convoy(){return data.convoy;},
    get bridge(){return data.bridge;},
    get chart(){return data.chart;},
    packingOrder,
    nextOrder(){return Math.max(packingOrder(),data.convoy.order,data.bridge.order,data.chart.order)+1;},
    saveConvoy(value){saveRoute('convoy',value,checkConvoy);},
    saveBridge(value){saveRoute('bridge',value,validateBridge);},
    saveChart(value){saveRoute('chart',value,validateChart);},
    storage:{...storage,getItem(key){if(key!==PACKING_SAVE_KEY)return storage.getItem(key);checked();return data.packing;},
      setItem(key,value){if(key!==PACKING_SAVE_KEY)return storage.setItem(key,value);checked();commit({...data,packing:value});}},
  };
}
module.exports={createJourney,KEY};
