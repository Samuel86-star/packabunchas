import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEVELS,FRIENDS} from '../levels.js';
import {orient,occupied,validPlacement,solve,complete,newAttempt,move,undo,findHint} from '../core.js';
import {decodeSave,loadSave,SAVE_KEY,hintKey,continuationLevel} from '../storage.js';
import {layout} from '../render.js';

const signature=cells=>cells.map(c=>c.join(',')).sort().join(';');
const shape=cells=>[0,1,2,3].map(r=>signature(orient(cells,r))).sort()[0];
function placements(level,id){
  const piece=level.pieces.find(p=>p.id===id),seen=new Set(),result=[];
  for(let r=0;r<4;r++)for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
    const pose={x,y,r},key=signature(occupied(piece,pose));
    if(!seen.has(key)&&validPlacement(level,{},id,pose)){seen.add(key);result.push(pose);}
  }
  return result;
}

test('only the six refreshed levels get new content and hint versions',()=>{
  assert.deepEqual(LEVELS.filter(l=>l.version===2).map(l=>l.id),[7,8,9,10,11,12]);
  assert(LEVELS.filter(l=>l.id<7||l.id>12).every(l=>l.version===1));
  assert(LEVELS.slice(6,12).every(l=>l.instruction===''),'do not reveal the intended discovery in tutorial copy');
});

test('level 7 lets two L partners form a rectangle beside the long bar',()=>{
  const l=LEVELS[6],[a,b,c]=l.pieces;
  assert.deepEqual([l.width,l.height,l.board.length,l.pieces.length],[4,3,12,3]);
  assert.equal(shape(a.cells),shape(b.cells));
  const together=[...occupied(a,l.solution.A),...occupied(b,l.solution.B)];
  assert.equal(signature(together),signature(Array.from({length:8},(_,i)=>[i%4,Math.floor(i/4)])));
  assert.equal(shape(c.cells),shape([[0,0],[1,0],[2,0],[3,0]]));
});

test('level 8 accepts the tempting horizontal bar but only its vertical position can finish',()=>{
  const l=LEVELS[7],fits=placements(l,'D');assert.equal(fits.length,2);
  const good=fits.filter(p=>solve(l,{D:p}).status==='solved');assert.deepEqual(good,[{x:3,y:0,r:0}]);
  const dead=fits.find(p=>solve(l,{D:p}).status==='unsolvable');
  assert.equal(orient(l.pieces.find(p=>p.id==='D').cells,l.pieces.find(p=>p.id==='D').initialRotation).every(([,y])=>y===0),true);
  const a=newAttempt(l);assert(move(l,a,'D',dead));
  assert.deepEqual(findHint(l,a.placements),{status:'ready',type:'remove',id:'D'});
  assert(undo(a));assert.deepEqual(a.placements,{});assert(move(l,a,'D',good[0]));
  assert.equal(solve(l,a.placements).status,'solved');
});

test('levels 9 and 10 share the exact hull and screen geometry, but require different partitions',()=>{
  const nine=LEVELS[8],ten=LEVELS[9];
  assert.deepEqual(nine.board,ten.board);
  assert.deepEqual(nine.pieces.map(p=>p.cells.length),[3,4,4,4]);
  assert.deepEqual(ten.pieces.map(p=>p.cells.length),[3,5,3,4]);
  for(const height of [660,844,1000])assert.deepEqual(layout(nine,newAttempt(nine),height).board,layout(ten,newAttempt(ten),height).board);
  assert.equal(complete(ten,nine.solution),false,'cannot reuse the previous complete seating plan');
  const b9=placements(nine,'B').filter(p=>solve(nine,{B:p}).status==='solved');
  assert.deepEqual(b9,[{x:2,y:0,r:0}]);
  assert.equal(validPlacement(ten,{},'B',b9[0]),false,'the wider passenger cannot occupy the old L slot');
  assert.equal(solve(ten).status,'solved');
});

test('level 11 supports different spatial arrangements, not just swapping identical partners',()=>{
  const l=LEVELS[10],square=placements(l,'B').filter(p=>solve(l,{B:p}).status==='solved');
  assert(square.length>=2);
  for(const pose of square){const solved=solve(l,{B:pose});assert(complete(l,solved.solution));}
  assert.equal(new Set(l.pieces.map(p=>shape(p.cells))).size,4);
});

test('chapter finale reuses the wider partner and keeps encounter shapes and colors recognizable',()=>{
  const ten=LEVELS[9],twelve=LEVELS[11];
  assert.deepEqual([twelve.width,twelve.height,twelve.board.length],[4,4,16]);
  assert.equal(shape(ten.pieces.find(p=>p.id==='B').cells),shape(twelve.pieces.find(p=>p.id==='A').cells));
  for(const id of [8,12]){
    const friend=FRIENDS.find(f=>f.level===id),p=LEVELS[id-1].pieces.find(p=>p.id===friend.id);
    assert.equal(shape(p.cells),shape(friend.cells));assert.deepEqual(p.color,friend.color);
  }
});

test('real version 1 partial and postcard saves preserve progress but discard stale geometry and hints',()=>{
  const fixtures=JSON.parse(readFileSync(new URL('./fixtures/levels-v1-saves.json',import.meta.url),'utf8'));
  for(const old of fixtures){
    const raw=JSON.stringify(old),{save,recovered}=decodeSave(raw),id=old.current.levelId;
    assert(recovered);assert.equal(save.current,null);
    assert.deepEqual(save.cleared,old.cleared);assert.deepEqual(save.independent,old.independent);
    assert.deepEqual(save.pendingResult,old.pendingResult);
    assert.equal(save.hintUsed[hintKey(LEVELS[id-1])],undefined);assert(save.hintUsed['1:1']);
    assert.equal(save.sound,false);assert.equal(save.reducedMotion,true);
    assert.equal(continuationLevel(save),id===12?13:9);
    const loaded=loadSave({getItem:key=>key===SAVE_KEY?raw:null});assert(loaded.warning);assert(!loaded.blocked);
  }
});

test('version 2 partial saves retain placements, undo history and spent hint on reload',()=>{
  for(const l of LEVELS.slice(6,12)){
    const a=newAttempt(l),cleared={};for(let i=1;i<l.id;i++)cleared[i]=true;
    move(l,a,'A',l.solution.A);a.hint=findHint(l,a.placements);a.assisted=true;
    const {save,recovered}=decodeSave(JSON.stringify({schema:1,cleared,current:a,hintUsed:{[hintKey(l)]:true}}));
    assert.equal(recovered,false);assert.deepEqual(save.current,a);assert(save.hintUsed[hintKey(l)]);
  }
});
