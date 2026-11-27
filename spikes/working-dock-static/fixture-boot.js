const {startDock}=require('./dock-legacy.js');
const {createWechatStorage}=require('./runtime.js');
const {KEY,createJourney}=require('./journey.js');
const {PACKING_SAVE_KEY}=require('./dist/packing-storage.js');
const {newAttempt}=require('./dist/core.js');
const {PACKING_CAMPAIGN:catalog}=require('./dist/packing-campaign.js');

function startFixture(options,scenario='first'){
  const {wx}=options;
  if(!['first','convoy','packing'].includes(scenario))throw Error('Unknown isolated dock fixture');
  const prefix='internal.static-dock.'+(scenario==='packing'?'packing':'first')+'.';
  const storage=createWechatStorage({
    getStorageSync:key=>wx.getStorageSync(prefix+key),
    setStorageSync:(key,value)=>wx.setStorageSync(prefix+key,value),
  });
  const journey=createJourney(storage);
  if(scenario==='packing'&&!journey.issue&&storage.getItem(KEY)===null&&storage.getItem(PACKING_SAVE_KEY)===null&&storage.getLegacyRaw()===null){
    const record=catalog.loadSave(storage,catalog).save;
    for(const level of catalog.levels.slice(0,23))record.cleared[level.id]=true;
    record.current=newAttempt(catalog.levels[23]);
    record.packing.dockVisit=1;
    journey.storage.setItem(PACKING_SAVE_KEY,JSON.stringify(record));
  }
  wx.showToast?.({title:'船坞 '+(options.dockBuild??'local'),icon:'none',duration:2000});
  return startDock(options,journey);
}
module.exports={startFixture};
