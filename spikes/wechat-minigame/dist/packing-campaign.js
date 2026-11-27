// Generated from demo/packing-campaign.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const {PRODUCTION_CAMPAIGN}=require('./production-campaign.js');
const {loadPackingSave,PACKING_SAVE_KEY,PACKING_RULES_VERSION}=require('./packing-storage.js');

// Stable P-source identities and geometry survive the slow-mode adaptation.
// This catalog still uses the existing 60-puzzle journey, not the 150-node route.
const levels=PRODUCTION_CAMPAIGN.levels.map(source=>{
  const level=cloneData(source);delete level.challenge;return level;
});
const PACKING_CAMPAIGN={
  ...PRODUCTION_CAMPAIGN,levels,packingRuntime:true,hangarLevel:4,
  saveKey:PACKING_SAVE_KEY,rulesVersion:PACKING_RULES_VERSION,
  chapterLevels:chapter=>levels.filter(level=>level.chapterId===(typeof chapter==='number'?chapter:chapter?.id)),
  loadSave:loadPackingSave,
};

module.exports={PACKING_CAMPAIGN};
