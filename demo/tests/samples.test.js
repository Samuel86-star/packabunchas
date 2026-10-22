import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../levels.js';
import {complete,solve,validPlacement,occupied,orient,newAttempt,findHint,move,undo} from '../core.js';
import {layout} from '../render.js';
const SAMPLE_LEVELS=[19,21,25].map(id=>LEVELS[id-1]);
const key=cell=>cell.join(',');
const connected=cells=>{const reached=new Set([key(cells[0])]);let n=0;while(n!==reached.size){n=reached.size;for(const [x,y] of cells)if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(c=>reached.has(key(c))))reached.add(key([x,y]));}return reached.size===cells.length;};
function poses(l,id){
 const seen=new Set(),result=[];
 for(let r=0;r<4;r++)for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
  const pose={x,y,r},sig=occupied(l.pieces.find(p=>p.id===id),pose).map(key).sort().join(';');
  if(!seen.has(sig)&&validPlacement(l,{},id,pose)){seen.add(sig);result.push(pose);}
 }return result;
}
test('approved samples retain their numbering in the complete campaign, touch dimensions and valid connected tilings',()=>{
 assert.equal(LEVELS.length,30);assert.deepEqual(SAMPLE_LEVELS.map(l=>l.id),[19,21,25]);
 for(const l of SAMPLE_LEVELS){
  assert(l.width<=5&&l.height<=4&&l.pieces.length<=4);assert(connected(l.board));assert.equal(l.instruction,'');
  assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));
  for(const p of l.pieces)assert(connected(p.cells));
  assert(complete(l,l.solution));const result=solve(l);assert.equal(result.status,'solved');assert(complete(l,result.solution));
  for(const height of [660,844,1000])for(const p of layout(l,newAttempt(l),height).pieces){assert(p.tray.x>=18&&p.tray.x+p.tray.w<=372);assert(p.tray.y>=585*height/844);assert(p.tray.y+p.tray.h<=700*height/844);}
 }
});
test('19 requires the T partner to nest inside the U, across every viable U placement',()=>{
 const l=SAMPLE_LEVELS[0],u=l.pieces.find(p=>p.id==='A'),t=l.pieces.find(p=>p.id==='B');
 const viable=poses(l,'A').filter(p=>solve(l,{A:p}).status==='solved');assert(viable.length>1);
 for(const pose of viable){
  const cells=orient(u.cells,pose.r),own=new Set(cells.map(key));let notch;
  for(let y=0;y<=Math.max(...cells.map(c=>c[1]));y++)for(let x=0;x<=Math.max(...cells.map(c=>c[0]));x++)if(!own.has(key([x,y])))notch=[x+pose.x,y+pose.y];
  assert(notch);
  for(const tPose of poses(l,'B').filter(p=>solve(l,{A:pose,B:p}).status==='solved'))assert(occupied(t,tPose).some(c=>key(c)===key(notch)));
 }
});
test('21 makes a flexible small partner compete with the only region for the broad partner',()=>{
 const l=SAMPLE_LEVELS[1],b=poses(l,'B'),goodA=poses(l,'A').filter(p=>solve(l,{A:p}).status==='solved');
 assert(b.every(p=>p.x===0),'all broad-partner locations need the left bay');assert(goodA.length>=2);
 const tempting={x:0,y:0,r:0};assert(validPlacement(l,{},'A',tempting));
 assert(b.every(p=>!validPlacement(l,{A:tempting},'B',p)),'small L consumes every broad-partner option');
 const a=newAttempt(l);assert(move(l,a,'A',tempting));assert.equal(solve(l,a.placements).status,'unsolvable');
 assert.deepEqual(findHint(l,a.placements),{status:'ready',type:'remove',id:'A'});assert(undo(a));assert.equal(solve(l,a.placements).status,'solved');
});
test('25 wraps a connected playable ring around a fixed 2 by 2 device',()=>{
 const l=SAMPLE_LEVELS[2],board=new Set(l.board.map(key));
 const holes=[];for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++)if(!board.has(key([x,y])))holes.push([x,y]);
 assert.deepEqual(holes,[[1,1],[2,1],[1,2],[2,2]]);
 for(const p of l.pieces)for(const pose of poses(l,p.id))assert(occupied(p,pose).every(c=>!holes.some(h=>key(h)===key(c))));
 assert.equal(solve(l).status,'solved');
});


test('approved sample geometry and initial orientations stay exactly as reviewed',()=>{
 for(const [id,map,rotations] of [[19,['BBBC','ABAC','AAAC'],[1,2,1]],[21,['BBBAA','BB.CA','DDDC.'],[0,1,1,1]],[25,['AAAAB','C..BB','C..DB','CCDDD'],[1,2,1,1]]]){
  const l=LEVELS[id-1],rows=Array.from({length:l.height},()=>Array(l.width).fill('.'));
  for(const p of l.pieces)for(const [x,y] of occupied(p,l.solution[p.id]))rows[y][x]=p.id;
  assert.deepEqual(rows.map(row=>row.join('')),map);assert.deepEqual(l.pieces.map(p=>p.initialRotation),rotations);
 }
});
