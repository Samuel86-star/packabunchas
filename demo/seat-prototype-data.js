// Development-only recipes. Not imported by the production catalog or native build.
// Witnesses and recovery states belong in tests/fixtures, never in this module.
export const SEAT_PROTOTYPES=[
 {id:62,version:1,chapterId:7,title:'给你留了座',tag:'专属座位',instruction:'信封伙伴盖住同款座位',lessonKind:'none',hintPolicy:'repeatable',width:4,height:3,
  board:[[0,0],[1,0],[2,0],[3,0],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2]],seatGoals:[{pieceId:'A',cell:[2,0]}],
  pieces:[{id:'A',cells:[[0,0],[1,0],[2,0],[0,1]],color:['#b2f0ca','#46b79e'],initialRotation:1},{id:'B',cells:[[2,0],[0,1],[1,1],[2,1]],color:['#ffe4a0','#efa653'],initialRotation:3},{id:'C',cells:[[0,0],[1,0],[2,0],[3,0]],color:['#e3d3ff','#a18bd5'],initialRotation:1}]},
 {id:65,version:2,chapterId:7,title:'先让一让',tag:'转舱与座位',instruction:'伙伴随舱转，座位留原处',lesson:'伙伴随舱转，座位留原处',lessonKind:'none',hintPolicy:'repeatable',width:5,height:3,feedbackStage:1,
  board:[[0,0],[1,0],[2,0],[3,0],[4,0],[0,1],[1,1],[2,1],[3,1],[4,1],[0,2],[1,2],[2,2],[3,2],[4,2]],cabin:{x:1,y:0,size:3},
  initialPlacements:{A:{x:1,y:0,r:0},B:{x:2,y:2,r:0}},seatGoals:[{pieceId:'D',cell:[3,1]}],
  pieces:[{id:'A',cells:[[0,0],[0,1],[1,1]],color:['#a1e9db','#36ac9a'],initialRotation:0,locked:true},{id:'B',cells:[[0,0],[1,0]],color:['#ffe3a3','#e7a54e'],initialRotation:0,locked:true},{id:'C',cells:[[0,0],[1,0],[0,1],[0,2]],color:['#cdbbff','#9173ce'],initialRotation:1},{id:'D',cells:[[0,0],[0,1],[1,1]],color:['#ffb6a8','#e97c6e'],initialRotation:3},{id:'E',cells:[[0,0],[1,0],[2,0]],color:['#a8daff','#5c9bdb'],initialRotation:1}]},
 {id:66,version:1,chapterId:7,title:'一眼找到你',tag:'专属座位',instruction:'找到座位，再让大家登船',lessonKind:'none',hintPolicy:'repeatable',width:4,height:3,
  board:[[0,0],[1,0],[2,0],[3,0],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2]],seatGoals:[{pieceId:'A',cell:[3,0]}],
  pieces:[{id:'A',cells:[[0,0],[1,0],[0,1],[1,1]],color:['#b2f0ca','#46b79e'],initialRotation:0},{id:'B',cells:[[0,0],[1,0],[0,1],[0,2],[0,3]],color:['#ffe4a0','#efa653'],initialRotation:3},{id:'C',cells:[[1,0],[0,1],[1,1]],color:['#e3d3ff','#a18bd5'],initialRotation:3}]},
];
