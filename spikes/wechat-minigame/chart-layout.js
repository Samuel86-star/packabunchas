const rect=(x,y,w,h)=>({x,y,w,h});
const centered=(x,y,w,h)=>rect(x-w/2,y-h/2,w,h);
function rectContains(point,rect){return !!point&&!!rect&&point.x>=rect.x&&point.x<rect.x+rect.w&&point.y>=rect.y&&point.y<rect.y+rect.h;}

function createStarChartLayout({width,height,safeBottom=0,capsuleCenter=32,capsuleLeft=width-80,level,navigation=null}){
 if(!level)throw Error('A real level is required');
 const compact=width<350||height<700,safeLine=height-safeBottom;
 const board=compact?({J01:rect(76,108,168,252),J04:rect(55,108,210,280),J07:rect(55,108,210,280),J21:rect(50,108,220,275)}[level.id]):({J01:rect(47,149,296,444),J04:rect(25.5,149,339,452),J07:rect(25.5,149,339,452),J21:rect(21,149,348,435)}[level.id]);
 if(!board)throw Error(`No approved board geometry for ${level.id}`);
 const tray=compact?rect(12,400,296,72):rect(20,621,350,121),plaque=compact?rect(105,393,110,17):rect(128,614,134,20);
 const slotX=compact?[92,160,228]:[109,195,281],slotY=compact?429:670;
 const slots=slotX.map(x=>({center:{x,y:slotY},touch:centered(x,slotY,compact?52:78,compact?52:78),unit:compact?34:51}));
 const toolbarBounds=compact?rect(12,479,296,53):rect(20,753,350,54),buttonY=compact?483:757,buttonX=compact?19:27,column=compact?88.66666666666667:106.66666666666667;
 const buttons=['rotate','undo','hint'].map((id,index)=>{const face=rect(buttonX+index*(column+8),buttonY,column,44);return {id,face,touch:{...face}};});
 const guideBounds=compact?rect(18,40,284,484):rect(20,91,350,660),guideDotsY=compact?476:680;
 const layout={
  compact,width,height,safeBottom,safeLine,level,
  nav:navigation??{back:compact?rect(4,0,44,44):rect(12,19,44,44),menu:compact?rect(56,0,44,44):rect(64,19,44,44)},
  capsule:{left:capsuleLeft,center:capsuleCenter,bounds:rect(capsuleLeft,capsuleCenter-13,67,26)},
  target:compact?rect(12,44,296,52):rect(20,70,350,60),thumbnail:compact?rect(21,48,44,44):rect(29,76,48,48),board,cell:board.w/level.cols,
  tray,traySwipe:{...tray},trayPageStride:(slotX[1]-slotX[0])*slots.length,plaque,slots,
  pageDots(count){if(count<=1)return [];const last=compact?284:346,y=compact?412:633;return Array.from({length:count},(_,index)=>({x:last-(count-1-index)*8,y,r:1.8}));},
  trayHint:{center:{x:compact?160:195,y:compact?461:729},size:compact?10:11},
  toolbar:{bounds:toolbarBounds,buttons},
  hint:{action:compact?rect(208,48,44,44):rect(245,78,62,44),close:compact?rect(260,48,44,44):rect(315,78,44,44)},
  saveFailure:{retry:compact?rect(197,48,44,44):rect(230,75,50,44),old:compact?rect(249,48,54,44):rect(292,75,66,44)},
  menu:{
   bounds:compact?rect(36,118,248,306):rect(44,241,302,346),
   rows:compact?[186,230,274].map(y=>rect(54,y-22,212,44)):[324,374,424].map(y=>rect(62,y-24,266,48)),
   actions:compact?[{id:'guide',...rect(51,309,104,44)},{id:'restart',...rect(165,309,104,44)},{id:'continue',...rect(51,365,218,44)}]:[{id:'guide',...rect(62,464,127,48)},{id:'restart',...rect(201,464,127,48)},{id:'continue',...rect(62,524,266,48)}],
  },
  guide:{
   bounds:guideBounds,close:compact?rect(245,48,44,44):rect(312,101,44,44),illustration:compact?rect(32,143,256,227):rect(39,201,312,353),
   dots:Array.from({length:5},(_,index)=>{const x=(compact?56:79)+(compact?52:58)*index,y=guideDotsY;return {x,y,touch:centered(x,y,44,44)};}),
   swipe:{...guideBounds},pageText:{x:guideBounds.x+guideBounds.w/2,y:compact?443:638},footer:{x:guideBounds.x+guideBounds.w/2,y:compact?510:723},
  },
  reference:{bounds:compact?rect(18,55,284,444):rect(20,91,350,660),image:compact?rect(36,119,248,330):rect(39,164,312,510),close:compact?rect(241,60,44,44):rect(312,101,44,44)},
  completion:{receipt:compact?rect(22,405,276,68):rect(37,632,316,83),primary:compact?rect(57,481,206,44):rect(75,737,240,48),skip:compact?rect(107,469,106,44):rect(135,737,120,48)},
 };
 return layout;
}

module.exports={rectContains,createStarChartLayout};
