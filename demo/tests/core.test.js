import test from 'node:test';
import assert from 'node:assert/strict';
import {CHAPTERS,FRIENDS,LEVELS,chapterComplete,chapterFor,chapterLevels,journeyComplete} from '../levels.js';
import {orient,newAttempt,move,rotate,undo,complete,validPlacement,snapPlacement,validLayout,solve,findHint} from '../core.js';
import {freshSave,settle,decodeSave,persist,loadSave,SAVE_KEY,hintKey,unlocked} from '../storage.js';
import {layout} from '../render.js';

test('render geometry keeps canonical shapes separate from rotated hit-test cells',()=>{
  for(const l of LEVELS){const a=newAttempt(l);for(const p of layout(l,a).pieces){
    assert.deepEqual(p.cells,l.pieces.find(x=>x.id===p.id).cells);
    assert.deepEqual(p.oriented,orient(p.cells,p.r));
    assert.equal(p.tray.w,(Math.max(...p.oriented.map(c=>c[0]))+1)*p.tray.u);
    assert(p.tray.x>=18&&p.tray.x+p.tray.w<=372);
  }}
});

test('30 authored lessons: connected boards and pieces, exact reference tilings and solver completion',()=>{
  assert.equal(LEVELS.length,30);const maps=new Set();
  for(const l of LEVELS){
    maps.add(l.board.map(c=>c.join(',')).join(';')+'|'+l.pieces.map(p=>JSON.stringify(p.cells)).join('|'));
    assert(l.pieces.length<=4,`level ${l.id} piece count`);assert(l.width<=5&&l.height<=4,`level ${l.id} touch dimensions`);
    assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));
    const boardReached=new Set([l.board[0].join(',')]);let boardOld=0;while(boardOld!==boardReached.size){boardOld=boardReached.size;for(const [x,y] of l.board)if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(c=>boardReached.has(c.join(','))))boardReached.add(`${x},${y}`);}assert.equal(boardReached.size,l.board.length,`level ${l.id} board connected`);
    for(const p of l.pieces){const reached=new Set([p.cells[0].join(',')]);let old=0;while(old!==reached.size){old=reached.size;for(const [x,y] of p.cells)if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(c=>reached.has(c.join(','))))reached.add(`${x},${y}`);}assert.equal(reached.size,p.cells.length,`${l.id}/${p.id} connected`);}
    assert(complete(l,l.solution),`level ${l.id} reference`);
    const r=solve(l);assert.equal(r.status,'solved',`level ${l.id}`);assert(complete(l,r.solution));
  }
  assert.equal(maps.size,LEVELS.length,'authored levels must not duplicate the same board and pieces');
});
test('chapters expose only authored levels and require their canonical end for completion',()=>{
  assert.deepEqual(CHAPTERS.map(({id,start,end,availableEnd,postcardAvailable})=>({id,start,end,availableEnd,postcardAvailable})),[
    {id:1,start:1,end:12,availableEnd:12,postcardAvailable:true},
    {id:2,start:13,end:24,availableEnd:24,postcardAvailable:true},
    {id:3,start:25,end:30,availableEnd:30,postcardAvailable:true},
  ]);
  assert.equal(chapterFor(1)?.id,1);assert.equal(chapterFor(12)?.id,1);assert.equal(chapterFor(13)?.id,2);assert.equal(chapterFor(24)?.id,2);assert.equal(chapterFor(25)?.id,3);assert.equal(chapterFor(30)?.id,3);assert.equal(chapterFor(31),undefined);
  assert.deepEqual(chapterLevels(CHAPTERS[0]).map(l=>l.id),[1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(chapterLevels(2).map(l=>l.id),[13,14,15,16,17,18,19,20,21,22,23,24]);
  const save=freshSave();for(let id=1;id<=18;id++)save.cleared[id]=true;
  assert(chapterComplete(save,1));assert.equal(chapterComplete(save,2),false);
  assert.equal(journeyComplete(save),false);delete save.cleared[9];assert.equal(journeyComplete(save),false);save.cleared[9]=true;
  for(let id=19;id<=24;id++)save.cleared[id]=true;assert(chapterComplete(save,2));assert.equal(journeyComplete(save),false);
  for(let id=25;id<=30;id++)save.cleared[id]=true;assert(chapterComplete(save,3));assert(journeyComplete(save));
});
test('level 16 introduces the chapter 2 friend with the matching connected piece',()=>{
  const friend=FRIENDS.find(f=>f.level===16),level=LEVELS[15];
  assert(friend);assert.equal(friend.name,'回声桥桥');assert.equal(friend.chapterId,2);assert.equal(level.chapterId,2);
  assert.deepEqual(friend.cells,level.pieces.find(p=>p.id===friend.id).cells);
  assert.deepEqual(friend.color,level.pieces.find(p=>p.id===friend.id).color);
});
test('rotation preserves cells without reflection; four rotations restore the original shape',()=>{
  for(const l of LEVELS)for(const p of l.pieces){let cells=p.cells;for(let i=0;i<4;i++)cells=orient(cells,1);assert.deepEqual(cells,p.cells);}
});
test('illegal placement has no side effects; undo restores the full preceding committed state',()=>{
  const l=LEVELS[7],a=newAttempt(l);assert(move(l,a,'A',l.solution.A));const before=structuredClone(a);
  assert.equal(move(l,a,'B',{x:0,y:0,r:0}),false);assert.deepEqual(a,before);
  assert.equal(move(l,a,'B',{x:10,y:0,r:0}),false);assert.deepEqual(a,before);
  assert(move(l,a,'A',null));assert(!a.placements.A);assert(undo(a));assert.deepEqual(a.placements,before.placements);assert.deepEqual(a.rotations,before.rotations);
  assert(rotate(l,a,'D'));assert(undo(a));assert.equal(a.rotations.D,before.rotations.D);
});
test('near-edge drops snap locally without crossing occupied rows or changing orientation',()=>{
  const l=LEVELS[0],fixed={B:{x:0,y:0,r:0}},before=structuredClone(fixed);
  for(const x of [-.55,.5,.6]){
    assert.deepEqual(snapPlacement(l,{},'A',{x,y:0,r:0}),{pose:{x:0,y:0,r:0},valid:true});
    assert.deepEqual(snapPlacement(l,fixed,'A',{x,y:1,r:0}),{pose:{x:0,y:1,r:0},valid:true});
  }
  assert.equal(snapPlacement(l,fixed,'A',{x:0,y:0,r:0}).valid,false,'overlap must not jump to another row');
  assert.equal(snapPlacement(l,{},'A',{x:.7,y:0,r:0}).valid,false,'outside tolerance must return');
  assert.equal(snapPlacement(l,{},'A',{x:3,y:0,r:0}).valid,false);
  assert.deepEqual(snapPlacement(l,{},'A',{x:1,y:.55,r:1}),{pose:{x:1,y:0,r:1},valid:true});
  assert.deepEqual(fixed,before,'preview cannot mutate saved placements');
});
test('hints respect an alternate valid partial layout rather than overwrite with authored solution',()=>{
  const l=LEVELS[10],alt=Object.fromEntries(Object.entries(l.solution).map(([id,p])=>{
    const piece=l.pieces.find(x=>x.id===id),cells=orient(piece.cells,0),w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1;
    return [id,{x:l.width-p.x-w,y:l.height-p.y-h,r:2}];
  }));
  assert(complete(l,alt));const fixed={D:alt.D};const h=findHint(l,fixed);assert.equal(h.status,'ready');assert.equal(h.type,'place');assert(validPlacement(l,fixed,h.id,h.pose));assert.equal(solve(l,{...fixed,[h.id]:h.pose}).status,'solved');
});
test('a legal dead end gives a recovery hint, while solver timeout is not called impossible',()=>{
  let dead=null;
  for(const l of LEVELS){for(const p of l.pieces){for(let r=0;r<4&&!dead;r++)for(let y=0;y<l.height&&!dead;y++)for(let x=0;x<l.width&&!dead;x++){
    const poses={[p.id]:{x,y,r}};if(validLayout(l,poses)&&solve(l,poses).status==='unsolvable')dead={l,poses};
  }if(dead)break;}if(dead)break;}
  assert(dead);const h=findHint(dead.l,dead.poses);assert.equal(h.status,'ready');assert.equal(h.type,'remove');assert(h.id in dead.poses);
  assert.equal(solve(LEVELS[11],{},0).status,'timeout');
});
test('completion is persistent and monotonic; assistance does not block chapter progression',()=>{
  const s=freshSave();for(const l of LEVELS){const a=newAttempt(l);a.placements=structuredClone(l.solution);a.assisted=true;assert(settle(s,l,a));assert.equal(unlocked(s),Math.min(l.id+1,LEVELS.length));}
  assert.equal(Object.keys(s.cleared).length,LEVELS.length);assert.equal(Object.keys(s.independent).length,0);
  const l=LEVELS[0],a=newAttempt(l);a.placements=structuredClone(l.solution);settle(s,l,a);a.assisted=true;settle(s,l,a);assert(s.independent[1]);assert.equal(Object.keys(s.cleared).length,LEVELS.length);
});
test('save roundtrip preserves committed positions, undo, assistance and spent free hint',()=>{
  const l=LEVELS[0],s=freshSave(),a=newAttempt(l);move(l,a,'A',l.solution.A);a.assisted=true;a.hint=findHint(l,a.placements);s.hintUsed[hintKey(l)]=true;s.current=a;
  const recovered=decodeSave(JSON.stringify(s)).save;assert.deepEqual(recovered,s);
  recovered.current=newAttempt(l);assert(recovered.hintUsed[hintKey(l)],'restart does not refill free help');
});
test('schema 1 saves with current level content keep progress, placement and hint state',()=>{
  const level=LEVELS[11],attempt=newAttempt(level);move(level,attempt,'A',level.solution.A);attempt.assisted=true;attempt.hint=findHint(level,attempt.placements);
  const old=freshSave();for(let id=1;id<=12;id++){old.cleared[id]=true;if(id%2)old.independent[id]=true;}old.hintUsed[hintKey(level)]=true;old.current=attempt;
  const {save,recovered}=decodeSave(JSON.stringify(old));
  assert.equal(recovered,false);assert.deepEqual(save.cleared,old.cleared);assert.deepEqual(save.independent,old.independent);assert.deepEqual(save.hintUsed,old.hintUsed);assert.deepEqual(save.current,old.current);
});
test('invalid current layout/version is discarded without erasing chapter progress',()=>{
  const s=freshSave();s.cleared[1]=true;s.current=newAttempt(LEVELS[1]);s.current.placements.A={x:99,y:0,r:0};
  const loaded=decodeSave(JSON.stringify(s));assert(loaded.recovered);assert(loaded.save.cleared[1]);assert.equal(loaded.save.current,null);
  s.current=newAttempt(LEVELS[1]);s.current.version=100;assert(decodeSave(JSON.stringify(s)).recovered);
});
test('storage failures are visible and corrupted payload is not silently overwritten',()=>{
  assert.equal(persist({setItem(){throw Error('quota');}},freshSave()),false);
  const data=new Map([[SAVE_KEY,'bad json']]),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const result=loadSave(storage);assert(result.blocked);assert(result.warning);assert.equal(data.get(SAVE_KEY),'bad json');
});

test('new companions match the actual first-encounter shape and palette',()=>{
  for(const friend of FRIENDS.filter(f=>f.level>18)){
    const level=LEVELS[friend.level-1],piece=level.pieces.find(p=>p.id===friend.id);
    assert.deepEqual(friend.cells,piece.cells);assert.deepEqual(friend.color,piece.color);assert.equal(friend.chapterId,level.chapterId);
  }
});
