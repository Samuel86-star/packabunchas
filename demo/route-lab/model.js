import {orient,validPlacement,validLayout} from '../core.js';

const bar=[[0,0],[1,0],[2,0],[3,0]], square=[[0,0],[1,0],[0,1],[1,1]], ell=[[0,0],[0,1],[0,2],[1,2]];
export const pieces=[
  {id:'P',cells:bar,color:['#c5a4c9','#916f9c'],to:2},
  {id:'Y',cells:bar,color:['#f4d788','#c49b49'],to:1},
  {id:'C',cells:square,color:['#e4c6a0','#ae885e'],to:1},
  {id:'D',cells:square,color:['#a4c4d1','#6f98b1'],to:2},
  {id:'U',cells:ell,color:['#b0ccb0','#719c85'],to:2},
  {id:'V',cells:ell,color:['#e5af9d','#b98074'],to:2},
];
export const level={pieces,board:Array.from({length:16},(_,i)=>[i%4,Math.floor(i/4)])};
export const fresh=()=>({stop:0,placements:{C:{x:0,y:2,r:0},D:{x:2,y:2,r:0}},rotations:{P:0,Y:0,C:0,D:0,U:0,V:1},history:[],departures:[]});
export const waiting=s=>s.stop===0?['P','Y']:s.stop===1?['U','V']:[];
export const editable=(s,id)=>waiting(s).includes(id);
export const canDepart=s=>s.stop<2&&waiting(s).every(id=>s.placements[id])&&validLayout(level,s.placements);
const snapshot=s=>structuredClone({stop:s.stop,placements:s.placements,rotations:s.rotations});
const save=s=>s.history.push({...snapshot(s),departures:structuredClone(s.departures)});
export function canPlace(s,id,pose){return editable(s,id)&&validPlacement(level,s.placements,id,pose);}
export function act(s,a){
  if(a.type==='undo'){
    const old=s.history.pop();if(!old)return false;Object.assign(s,old);return true;
  }
  if(a.type==='back'){
    const old=s.departures.at(-1);if(!old)return false;save(s);
    s.departures.pop();Object.assign(s,structuredClone(old));return true;
  }
  if(a.type==='move'){
    if(!editable(s,a.id)||a.pose!==null&&!canPlace(s,a.id,a.pose))return false;
    if(JSON.stringify(s.placements[a.id]??null)===JSON.stringify(a.pose))return false;
    save(s);if(a.pose){s.placements[a.id]={...a.pose};s.rotations[a.id]=a.pose.r;}else delete s.placements[a.id];return true;
  }
  if(a.type==='rotate'){
    if(!editable(s,a.id))return false;
    const r=(s.rotations[a.id]+1)%4,pose=s.placements[a.id];
    if(pose&&!canPlace(s,a.id,{...pose,r}))return false;
    save(s);s.rotations[a.id]=r;if(pose)s.placements[a.id]={...pose,r};return true;
  }
  if(a.type==='depart'){
    if(!canDepart(s))return false;
    save(s);s.departures.push(snapshot(s));s.stop++;
    for(const p of pieces)if(p.to===s.stop)delete s.placements[p.id];
    return true;
  }
  return false;
}
export function fittingPoses(s,id){
  const out=[];for(let r=0;r<4;r++)for(let y=0;y<4;y++)for(let x=0;x<4;x++)if(canPlace(s,id,{x,y,r}))out.push({x,y,r});return out;
}
export const cellsFor=(s,id)=>orient(pieces.find(p=>p.id===id).cells,s.rotations[id]);
