// New geometry: turning the 3×3 middle cabin changes both side bays.
// The two seated crew can only move with the cabin. The other three are draggable.
const level={
  id:1,version:1,chapterId:1,title:'一转，全船通了',tag:'联动船舱',
  instruction:'中舱里的两位伙伴，会随舱室一起转动。',
  width:5,height:3,board:Array.from({length:15},(_,i)=>[i%5,Math.floor(i/5)]),
  cabin:{x:1,y:0,size:3},
  initialPlacements:{A:{x:1,y:0,r:0},B:{x:2,y:2,r:0}},
  pieces:[
    {id:'A',cells:[[0,0],[0,1],[1,1]],color:['#a1e9db','#36ac9a'],initialRotation:0,locked:true},
    {id:'B',cells:[[0,0],[1,0]],color:['#ffe3a3','#e7a54e'],initialRotation:0,locked:true},
    {id:'C',cells:[[0,0],[1,0],[0,1],[0,2]],color:['#cdbbff','#9173ce'],initialRotation:1},
    {id:'D',cells:[[0,0],[0,1],[1,1]],color:['#ffb6a8','#e97c6e'],initialRotation:2},
    {id:'E',cells:[[0,0],[1,0],[2,0]],color:['#a8daff','#5c9bdb'],initialRotation:1},
  ],
};
export const LINKED_LEVEL=level;
const chapter={id:1,name:'联动船舱',start:1,end:1,availableEnd:1,postcardAvailable:false,milestones:[]};
export const LINKED_CATALOG={
  levels:[level],chapters:[chapter],friends:[],sample:true,linked:true,
  saveKey:'packabunchas.linked-cabin.v1',
  chapterFor:id=>id===1?chapter:undefined,chapterLevels:()=>[level],
  chapterComplete:save=>!!save?.cleared?.[1],journeyComplete:save=>!!save?.cleared?.[1],postcardProgress:()=>null,
};
