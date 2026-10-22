import {occupied,orient,key} from '../core.js';

// Independent exhaustive enumerator for the small authored sample boards.
export function enumerateLayouts(level){
  const board=new Set(level.board.map(key));
  const choices=level.pieces.map(piece=>{
    const out=[],seen=new Set();
    for(let r=0;r<4;r++){
      const sig=orient(piece.cells,r).map(key).sort().join('|');if(seen.has(sig))continue;seen.add(sig);
      for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
        const pose={x,y,r},cells=occupied(piece,pose).map(key);
        if(cells.every(k=>board.has(k)))out.push({pose,cells});
      }
    }return out;
  });
  const results=[];
  function visit(i,used,layout){
    if(i===level.pieces.length){if(used.size===board.size)results.push(layout);return;}
    for(const c of choices[i])if(c.cells.every(k=>!used.has(k)))visit(i+1,new Set([...used,...c.cells]),{...layout,[level.pieces[i].id]:c.pose});
  }
  visit(0,new Set(),{});return results;
}
