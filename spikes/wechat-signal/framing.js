// Approved S01 framing. The normal column starts 14 logical px below the
// paper rim; the opening note uses a 7 px rim and reserves the complete E drop.
// Saved cameras stay integer, so the sub-cell offset is shared by draw and hit.
const LEVEL='signal:01',CARD_ROWS=12,NOTE_ROWS=15;

function centerCamera({paper,u,rows}){
 return {x:1-paper.w/(2*u), y:rows/2-paper.h/(2*u)};
}
function initialCamera({paper,u}){
 const camera=centerCamera({paper,u,rows:CARD_ROWS});
 return {x:Math.round(camera.x), y:-1};
}
function cameraOffset({levelId,paper,u,noteOpen}){
 if(levelId!==LEVEL)return {x:0,y:0};
 const base=initialCamera({paper,u}),target=centerCamera({paper,u,rows:CARD_ROWS});
 return {x:target.x-base.x, y:-(noteOpen?(u===16?7:3):14)/u-base.y};
}
module.exports={LEVEL,CARD_ROWS,NOTE_ROWS,centerCamera,initialCamera,cameraOffset};
