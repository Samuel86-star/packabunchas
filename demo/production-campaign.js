import {CAMPAIGN} from './levels.js';
import {seatGoalsSatisfied} from './core.js';
import {LINKED_CAMPAIGN_LEVELS} from './linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from './relay-campaign-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from './transfer-campaign-data.js';
import {linkedUI} from './linked-ui.js';
import {linkedFeel} from './linked-feel.js';
import {linkedGuide,learnCabin} from './linked-guide.js';
import {nextLinkedHint,restoreLinkedHint} from './linked-hint.js';

// One production journey and save ledger shared by web and WeChat.
const levels=[...CAMPAIGN.levels,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS];
const chapters=[...CAMPAIGN.chapters,
 {id:4,name:'转盘星',location:'转盘港',start:31,end:40,availableEnd:40,postcardAvailable:true,postcardArt:'postcard-turntable',milestones:[33,36,38,40],caption:['转过一圈又一圈，','总有伙伴在下一站等你。']},
 {id:5,name:'双子星',location:'接力船坞',start:41,end:50,availableEnd:50,postcardAvailable:true,postcardArt:'postcard-twin',milestones:[42,45,48,50],caption:['把这一程交给你，','也把下一程一起接住。']},
 {id:6,name:'晨光星',location:'换班空间站',start:51,end:60,availableEnd:60,postcardAvailable:true,postcardArt:'postcard-dawn',milestones:[53,55,58,60],caption:['换班的晨光亮起，','我们仍在彼此身旁。']},
];
const chapterById=id=>chapters.find(ch=>ch.id===id);
const chapterComplete=(save,chapter)=>{
 const selected=typeof chapter==='number'?chapterById(chapter):chapter;
 return !!selected&&levels.filter(level=>level.chapterId===selected.id).every(level=>save?.cleared?.[level.id]===true);
};
const postcardProgress=(save,chapterId=1)=>{
 const chapter=chapterById(chapterId);if(!chapter?.postcardAvailable)return null;
 const milestones=chapter.milestones,collected=milestones.filter(id=>save?.cleared?.[id]===true);
 return {chapterId,milestones:[...milestones],collected,count:collected.length,total:milestones.length,nextLevel:milestones.find(id=>!collected.includes(id))??null,complete:chapterComplete(save,chapter)};
};
export const PRODUCTION_CAMPAIGN={
 ...CAMPAIGN,levels,chapters,ui:linkedUI,feel:linkedFeel,cabinLessons:true,
 chapterFor:id=>chapters.find(c=>id>=c.start&&id<=c.end),
 chapterLevels:chapter=>levels.filter(l=>l.chapterId===(typeof chapter==='number'?chapter:chapter?.id)),
 chapterComplete,postcardProgress,
 journeyComplete:save=>levels.every(l=>save?.cleared?.[l.id]===true),
 guide:(level,a,save)=>level.seatGoals?.length?{
  stage:'seat',text:a.moves===0?level.instruction:seatGoalsSatisfied(level,a.placements)?'专属座位：已就座':level.pieces.every(p=>a.placements[p.id])?'还有伙伴没坐对专属座位':'专属座位：未就座',
 }:level.cabin?linkedGuide(level,a,save):null,
 learn:learnCabin,hint:nextLinkedHint,
 restoreHint:(level,a,h)=>(level.cabin||level.hintPolicy==='repeatable')?restoreLinkedHint(level,a,h):a.hint,
};
