import {LINKED_CATALOG} from './linked-level.js';
import {LINKED_CAMPAIGN_LEVELS as levels} from './linked-campaign-data.js';

const chapter={id:4,name:'转盘港',start:31,end:40,availableEnd:40,postcardAvailable:false,milestones:[]};
export function createLinkedChapterPreview(levels,chapter,saveKey){
const finished=save=>levels.every(l=>save?.cleared?.[l.id]);
function route({add,rect,text},ui,v){
 const s=v.scale,h=v.logicalHeight,count=levels.filter(l=>ui.save.cleared[l.id]).length;
 text(`${chapter.name} · ${chapter.start}—${chapter.end}`,195,76/s,25/s,'#fff0c5',800,'center');
 text(`已完成 ${count} / 10 船`,195,104/s,14/s,'#d3e8dd',650,'center');
 const top=126/s,gap=10/s,row=Math.min(92/s,(h-top-42/s)/5),w=166;
 for(const [i,l]of levels.entries()){
  const x=i%2?204:20,y=top+Math.floor(i/2)*row,done=!!ui.save.cleared[l.id],hh=row-gap;
  rect(x,y+3/s,w,hh,'#061f2b',12/s);
  rect(x,y,w,hh,'#164c58',12/s,done?'#c1dba6':'#72aaa5');
  text(String(l.id),x+12,y+20/s,16/s,'#ffe2a6',800);
  text(done?'✓ 已出发':l.tag.split(' × ')[0],x+w-12,y+19/s,10/s,done?'#bbefce':'#bedcd7',600,'right',w-56/s);
  text(l.title,x+12,y+hh-12/s,13/s,'#fff1cf',750,'left',w-24);
  add({id:'level-'+l.id,label:`第${l.id}关 ${l.title}`,x,y,w,h:hh,kind:'hit-only',action:'level:'+l.id});
 }
 text(count===10?'十船满载！可任选一关再玩':'逐关自动前进 · 也可任选一关试玩',195,h-13/s,12/s,'#c6ddd1',550,'center');
}
return {...LINKED_CATALOG,
 levels,chapters:[chapter],saveKey,
 ui:{...LINKED_CATALOG.ui,route},
 chapterFor:id=>id>=chapter.start&&id<=chapter.end?chapter:undefined,chapterLevels:()=>levels,
 chapterComplete:finished,journeyComplete:finished
};
}
export const LINKED_CAMPAIGN=createLinkedChapterPreview(levels,chapter,'packabunchas.linked-31-40.v1');
