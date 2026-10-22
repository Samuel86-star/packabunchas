// Generated from demo/levels.js by build.mjs. Do not edit.
// Authored solution maps define the board and each connected piece; dots are hull gaps.
// Runtime accepts every legal tiling, not only these reference solutions.
const recipes = [
  ['第一船，出发', ['AA','BB'], [0,0], '把下方的伙伴拖进船舱，填满所有格子。', '拖放与覆盖'],
  ['转个身，刚刚好', ['AB','AB','AB'], [1,1], '点一下伙伴，再点「旋转」改变方向。', '必要旋转'],
  ['这次你来安排', ['AABB','AACC'], [1,1,0], '先看形状，再给每一位找到位置。', '独立短局'],
  ['角落里的朋友', ['ABBB','ABCC','AACC'], [1,2,0], '弯弯的伙伴，喜欢靠着角落坐。', '角落与相遇'],
  ['换个位置试试', ['AABB','ACCB','ADDB'], [1,3,1,1], '放不下？可以撤销，也能拖回待命区。', '回收与重排'],
  ['看看它们的轮廓', ['AACC','ABCC','ABBD','ABDD'], [2,1,0,3], '相似的颜色旁，也藏着不同的形状。', '轮廓辨认'],
  ['拼成一整块', ['AAAB','ABBB','CCCC'], [1,3,1], '', '把伙伴组合成大形状', 2],
  ['给条条留个位置', ['AA.D','AB.D','BBCD','..CD'], [1,3,0,1], '', '合法落点与完整安排的区别', 2],
  ['一船两舱', ['AABB.','A.BCC','DDBCC','DD...'], [1,2,0,0], '', '先观察整体，再划分空间', 2],
  ['同一艘船，新乘客', ['AACC.','A.CBB','DDBBB','DD...'], [1,0,3,0], '', '相同船舱，重新理解空间', 2],
  ['这样也能坐下', ['AABB','CCBB','CDDD'], [1,0,2,1], '', '多种合法安排与自主完成', 2],
  ['大家一起出发', ['AABB','AABB','CADD','CCCD'], [1,0,2,3], '', '组合、预留与整体安排', 2],
  ['回声星，慢慢来', ['AABB.','ACCBB','..CC.'], [1,2,0], '船舱换了新轮廓，先从熟悉的形状开始。', '新船舱与温和重启'],
  ['先请难放的伙伴', ['AAABB','AC.BB','ACCDD'], [2,0,1,3], '先安排最挑位置的伙伴，再照顾其他人。', '优先安排特殊形状'],
  ['留下来的形状', ['AABBC','A.BCC','ADDDC'], [1,2,3,1], '每放下一位，也看看剩下的空缺像谁。', '从剩余空缺推理'],
  ['桥边的新伙伴', ['ABB.','AABB','CCDD','C.DD'], [1,2,3,1], '给后来的伙伴留出一段相连的空间。', '留白与新伙伴'],
  ['像，却不一样', ['AABB','ACCB','ADDB','..DD'], [2,1,3,0], '轮廓很像的伙伴，也有各自合适的方向。', '相似轮廓辨认'],
  ['回声星的合奏', ['AABBC','A.BCC','ADDDC','.D...'], [3,1,2,1], '把起手、留白和旋转连起来，送大家登船。', '章节方法综合'],
  ['邻座的默契', ['BBBC','ABAC','AAAC'], [1,2,1], '', '凹口与伙伴嵌合'],
  ['换一边靠近', ['AAABB','ACABB','CCDDD'], [2,1,3,1], '', '把嵌合关系转到另一边'],
  ['各有位置', ['BBBAA','BB.CA','DDDC.'], [0,1,1,1], '', '把稀缺空间留给更挑位置的伙伴'],
  ['换一位乘客', ['AABBB','AA.CB','DDDC.'], [1,2,0,1], '', '相同船舱，重新分配宽窄空间'],
  ['留一条回声', ['AABB.','A.BCC','ADBC.','DDCC.'], [2,1,3,1], '', '先照顾曲折轮廓，再连接两边'],
  ['让回声相遇', ['AAABB','ACABB','CCCDD','..DD.'], [2,1,3,1], '', '凹口嵌合与边舱预留的合奏'],
  ['星环停靠', ['AAAAB','C..BB','C..DB','CCDDD'], [1,2,1,1], '', '围绕固定设备安排环形空间'],
  ['绕过长边', ['AABBB','A..BC','A..DC','DDDDC'], [1,2,1,2], '', '长弯伙伴需要连续的外侧边带'],
  ['错开的航道', ['AAABB','C.ABB','CCD.B','CDDDD'], [1,2,3,2], '', '设备错开后重新连接可用空间'],
  ['三位也刚好', ['AAAAB','A..BB','CCCBB'], [2,1,1], '', '短局喘息：用三位伙伴围出一圈'],
  ['为转角留位', ['AABBB','A..BC','ADDCC','.DD.C'], [1,2,3,1], '', '给分叉伙伴留下转角与内侧空位'],
  ['一起满载而归', ['AAABB','ACABB','CC.DD','.CDDD'], [2,1,3,1], '', '嵌合、预留与绕行的最后一次合奏'],
];
const PALETTE = [ ['#b2f0ca','#46b79e'], ['#ffe4a0','#efa653'], ['#e3d3ff','#a18bd5'], ['#ffb6a5','#ee7b76'] ];
const CHAPTERS = [
  {id:1,name:'薄荷星',start:1,end:12,availableEnd:12,postcardAvailable:true,postcardArt:'postcard-mint',milestones:[3,6,9,12],caption:['从一个刚刚好的位置，','到一群刚刚好的朋友。']},
  {id:2,name:'回声星',start:13,end:24,availableEnd:24,postcardAvailable:true,postcardArt:'postcard-echo',milestones:[15,18,21,24],caption:['你留出的那一小块，','刚好接住了我的回声。']},
  {id:3,name:'星环星',start:25,end:30,availableEnd:30,postcardAvailable:true,postcardArt:'postcard-ring',milestones:[26,27,29,30],caption:['绕过遥远的星环，','我们一起，满载而归。']},
];
function chapterFor(levelId){return CHAPTERS.find(chapter=>levelId>=chapter.start&&levelId<=chapter.end);}
function authoredLevel([title, map, rotations, instruction, lesson, version=1], id, chapterId){
  const board=[]; const groups={};
  map.forEach((row,y)=>[...row].forEach((id,x)=>{if(id!=='.'){board.push([x,y]); (groups[id]??=[]).push([x,y]);}}));
  const solution={};
  // Version 2 and the expanded campaign use stable A–D identities; preserve the
  // original campaign version 1 tray/colors/rotations.
  const entries=Object.entries(groups);
  if(version>=2||id>18)entries.sort(([a],[b])=>a.localeCompare(b));
  const pieces=entries.map(([id,cells],i)=>{
    const x=Math.min(...cells.map(c=>c[0])), y=Math.min(...cells.map(c=>c[1]));
    solution[id]={x,y,r:0};
    return {id,cells:cells.map(([cx,cy])=>[cx-x,cy-y]),color:PALETTE[i],initialRotation:rotations[i]??0};
  });
  return {id,version,chapterId,title,instruction,lesson,board,pieces,solution,width:map[0].length,height:map.length};
}
// Sparse challenges keep discovery, chapter arrivals and finales unhurried.
// Seconds for time challenges; committed board changes for move challenges.
const challenges={7:{kind:'time',limit:120},11:{kind:'moves',limit:6},17:{kind:'time',limit:150},22:{kind:'moves',limit:7},26:{kind:'time',limit:150},29:{kind:'moves',limit:7}};
const LEVELS = recipes.map((recipe,index)=>({...authoredLevel(recipe,index+1,chapterFor(index+1).id),...(challenges[index+1]?{challenge:challenges[index+1]}:{})}));
function chapterLevels(chapter){
  const selected=typeof chapter==='number'?CHAPTERS.find(item=>item.id===chapter):chapter;
  return selected?LEVELS.filter(level=>level.id>=selected.start&&level.id<=selected.end&&level.id<=selected.availableEnd):[];
}
function chapterComplete(save,chapter){
  const selected=typeof chapter==='number'?CHAPTERS.find(item=>item.id===chapter):chapter;
  if(!selected)return false;
  for(let id=selected.start;id<=selected.end;id++)if(save?.cleared?.[id]!==true)return false;
  return true;
}
// Release completion is distinct from a future chapter's canonical reward end.
// Derive it from authored levels so old saves need no new completion flag.
function journeyComplete(save){return LEVELS.every(level=>save?.cleared?.[level.id]===true);}
// Completion flags are the only reward ledger. Old saves gain earned pieces
// silently; repeated completions cannot duplicate a fragment.
function postcardProgress(save,chapterId=1){
  const chapter=CHAPTERS.find(ch=>ch.id===chapterId);if(!chapter?.postcardAvailable)return null;
  const milestones=chapter.milestones,collected=milestones.filter(id=>save?.cleared?.[id]===true);
  return {chapterId,milestones:[...milestones],collected,count:collected.length,total:milestones.length,nextLevel:milestones.find(id=>!collected.includes(id))??null,complete:chapterComplete(save,chapter)};
}
const FRIENDS = [
  {level:4,id:'A',chapterId:1,name:'薄荷弯弯',quote:'“角落里，也有刚刚好的位置。”',description:'安安静静地，给大家留好空间。',cells:[[0,0],[0,1],[0,2],[1,2]],color:PALETTE[0]},
  {level:8,id:'D',chapterId:1,name:'珊瑚条条',quote:'“转个身，就能和大家坐一起！”',description:'喜欢把自己横成一条小长凳。',cells:[[0,0],[1,0],[2,0],[3,0]],color:PALETTE[3]},
  {level:12,id:'C',chapterId:1,name:'星云卷卷',quote:'“下一次出发，我们也一起吧。”',description:'总能从另一边，看到新的可能。',cells:[[1,0],[1,1],[1,2],[0,2]],color:PALETTE[2]},
  {level:16,id:'B',chapterId:2,name:'回声桥桥',quote:'“给后来的人留一段路，我们就能在中间相遇。”',description:'喜欢连起两边，也记得给伙伴留下空间。',cells:[[0,0],[1,0],[1,1],[2,1]],color:PALETTE[1]},
  {level:19,id:'A',chapterId:2,name:'薄荷抱抱',quote:'“留在中间的位置，是给你的。”',description:'张开小小的凹口，等一个刚好的拥抱。',cells:[[0,0],[2,0],[0,1],[1,1],[2,1]],color:PALETTE[0]},
  {level:25,id:'D',chapterId:3,name:'珊瑚灯灯',quote:'“绕过转角，星光也在等你。”',description:'举起小小的星光，陪大家绕过转角。',cells:[[1,0],[0,1],[1,1],[2,1]],color:PALETTE[3]},

];
const CAMPAIGN={levels:LEVELS,chapters:CHAPTERS,friends:FRIENDS,chapterFor,chapterLevels,chapterComplete,postcardProgress,journeyComplete};

module.exports={PALETTE,CHAPTERS,chapterFor,LEVELS,chapterLevels,chapterComplete,journeyComplete,postcardProgress,FRIENDS,CAMPAIGN};
