import {puzzles} from '../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';

const REPRESENTATIVE_IDS=Object.freeze(['J01','J04','J07','J21']);
const cache=new Map();

export function getStarChartLevel(id){
 if(!REPRESENTATIVE_IDS.includes(id))throw Error(`Unknown representative star chart: ${id}`);
 if(!cache.has(id)){
  const puzzle=puzzles[id];
  const level={...puzzle,pageSize:3,signature:JSON.stringify({version:puzzle.version,id:puzzle.id,cols:puzzle.cols,rows:puzzle.rows,preset:puzzle.preset,trayOrder:puzzle.trayOrder,hintOrder:puzzle.hintOrder,pieces:puzzle.pieces.map(piece=>({id:piece.id,row:piece.row,col:piece.col,initialTurn:piece.initialTurn,edges:piece.edges}))})};
  cache.set(id,Object.freeze(level));
 }
 return cache.get(id);
}

export {REPRESENTATIVE_IDS};
