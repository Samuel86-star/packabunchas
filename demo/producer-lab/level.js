import {newAttempt,occupied,move,turnCabin,undo,validLayout,validCabinState} from '../core.js';

// Isolated experiment: explicit seats replace the campaign's fill-all win rule.
// Movement, heavy orientation, coupled turns, crossing and undo use the real core.
export const level={
  id:'producer-same-turn',version:1,width:6,height:3,
  board:Array.from({length:18},(_,i)=>[i%6,Math.floor(i/6)]),
  cabin:{x:0,y:0,size:3},cabins:[{x:0,y:0,size:3},{x:3,y:0,size:3}],gears:true,
  pieces:[
    {id:'coral',name:'珊瑚伙伴',cells:[[0,0],[0,1],[1,1]],color:['#efa699','#b76658'],initialRotation:0,heavy:true},
    {id:'violet',name:'紫伙伴',cells:[[0,0],[0,1],[1,1]],color:['#c7b5e6','#86709f'],initialRotation:0,heavy:true},
  ],
  initialPlacements:{coral:{x:1,y:0,r:0},violet:{x:4,y:0,r:0}},
};
export const seats={coral:{x:1,y:1,r:1},violet:{x:3,y:0,r:1}};
const cellsKey=cells=>cells.map(p=>p.join(',')).sort().join(';');
export function onSeat(a,id){
  const p=level.pieces.find(p=>p.id===id),pose=a.placements[id];
  return !!pose&&cellsKey(occupied(p,pose))===cellsKey(occupied(p,seats[id]));
}
export const done=a=>level.pieces.every(p=>onSeat(a,p.id));
export const fresh=()=>newAttempt(level);
export function act(a,action){
  let ok=false;
  if(action.type==='turn')ok=turnCabin(level,a,action.index);
  else if(action.type==='move')ok=move(level,a,action.id,action.pose);
  else if(action.type==='undo')ok=undo(a,level);
  if(ok&&(!validLayout(level,a.placements)||!validCabinState(level,a)))throw Error('Invalid experiment state');
  return ok;
}
export const solution=[
  {type:'move',id:'violet',pose:{x:0,y:1,r:0}},
  {type:'turn',index:0},
  {type:'move',id:'violet',pose:{x:3,y:0,r:1}},
];
export const demonstration=[
  {action:{type:'turn',index:0},text:'珊瑚对上了，紫伙伴却反着转了。'},
  {action:{type:'undo'},text:'撤销回来。能不能换个地方搭船？'},
  {action:solution[0],text:'先挤一挤，让两位搭同一个舱。'},
  {action:solution[1],text:'这一次，两位都向需要的方向转身。'},
  {action:solution[2],text:'再送紫伙伴回右舱，两位都就座。'},
];
