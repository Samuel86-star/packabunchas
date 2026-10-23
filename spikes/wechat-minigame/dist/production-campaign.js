// Generated from demo/production-campaign.js by build.mjs. Do not edit.
const {CAMPAIGN}=require('./levels.js');
const {LINKED_CAMPAIGN_LEVELS}=require('./linked-campaign-data.js');
const {RELAY_CAMPAIGN_LEVELS}=require('./relay-campaign-data.js');
const {TRANSFER_CAMPAIGN_LEVELS}=require('./transfer-campaign-data.js');
const {linkedUI}=require('./linked-ui.js');
const {linkedFeel}=require('./linked-feel.js');
const {linkedGuide,learnCabin}=require('./linked-guide.js');
const {nextLinkedHint,restoreLinkedHint}=require('./linked-hint.js');

// One production journey and save ledger; prototype catalogs remain isolated.
const levels=[...CAMPAIGN.levels,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS];
const chapters=[...CAMPAIGN.chapters,{id:4,name:'转盘港',start:31,end:40,availableEnd:40,postcardAvailable:false,milestones:[]},{id:5,name:'接力船坞',start:41,end:50,availableEnd:50,postcardAvailable:false,milestones:[]},{id:6,name:'换班空间站',start:51,end:60,availableEnd:60,postcardAvailable:false,milestones:[]}];
const PRODUCTION_CAMPAIGN={
 ...CAMPAIGN,levels,chapters,ui:linkedUI,feel:linkedFeel,cabinLessons:true,
 chapterFor:id=>chapters.find(c=>id>=c.start&&id<=c.end),
 chapterLevels:chapter=>levels.filter(l=>l.chapterId===(typeof chapter==='number'?chapter:chapter?.id)),
 chapterComplete(save,chapter){const c=typeof chapter==='number'?chapters.find(c=>c.id===chapter):chapter;return !!c&&levels.filter(l=>l.chapterId===c.id).every(l=>save?.cleared?.[l.id]===true);},
 journeyComplete:save=>levels.every(l=>save?.cleared?.[l.id]===true),
 guide:(level,a,save)=>level.cabin?linkedGuide(level,a,save):null,
 learn:learnCabin,hint:nextLinkedHint,
 restoreHint:(level,a,h)=>level.cabin?restoreLinkedHint(level,a,h):a.hint,
};

module.exports={PRODUCTION_CAMPAIGN};
