import {LEVELS} from './levels.js';

// A separate six-stop playtest. Original campaign data and save keys stay intact.
const specs=[
  [3,'第一船，刚刚好','轻松热身','先把三位伙伴安排好，听听满载的声音。'],
  [7,'一口气，拼起来','拼成一整块','把两位弯弯组合起来，再给条条留一排。'],
  [19,'窗外有颗星','窗边心愿','拼满就能出发，也可以帮星云条条看看窗外。',{kind:'window',piece:'C',cell:[3,0],label:'星云条条想坐窗边',short:'条条的窗边',thanks:'这颗星，好近呀！'}],
  [21,'把好位置留给你','窗边心愿','先照顾想看风景的伙伴，再安排其他人。',{kind:'window',piece:'A',cell:[4,0],label:'薄荷弯弯想坐窗边',short:'弯弯的窗边',thanks:'你真的给我留了位置！'}],
  [11,'这次坐在一起','同行心愿','让标记同一颗心的伙伴共边相邻。'],
  [28,'最后一船，出发','轻松收尾','慢慢想好，再一口气送大家出发。'],
];
export const SAMPLE_LEVELS=specs.map(([source,title,tag,instruction,wish],i)=>{
  const level=structuredClone(LEVELS[source-1]);
  delete level.challenge;
  return {...level,id:i+1,version:1,chapterId:1,title,tag,instruction,...(wish?{wish}:{})};
});
// This pair can sit together or apart; verified by exhaustive sample tests.
SAMPLE_LEVELS[4].wish={kind:'neighbors',pieces:['A','D'],label:'薄荷和珊瑚想坐一起',short:'一起看星星',thanks:'挨着你，真好！'};
const chapter={id:1,name:'心愿试航',start:1,end:6,availableEnd:6,postcardAvailable:false,milestones:[]};
export const SAMPLE_CATALOG={
  levels:SAMPLE_LEVELS,chapters:[chapter],friends:[],sample:true,
  saveKey:'packabunchas.wish-playtest.v1',
  chapterFor:id=>id>=1&&id<=6?chapter:undefined,
  chapterLevels:()=>SAMPLE_LEVELS,
  chapterComplete:save=>SAMPLE_LEVELS.every(l=>save?.cleared?.[l.id]),
  journeyComplete:save=>SAMPLE_LEVELS.every(l=>save?.cleared?.[l.id]),
  postcardProgress:()=>null,
};
