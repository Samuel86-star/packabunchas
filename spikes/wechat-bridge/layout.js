const rect=(x,y,w,h)=>({x,y,w,h});
const touchFor=(face,extraY=0)=>({x:face.x-1,y:face.y+(face.h-44)/2+extraY,w:face.w+2,h:44});

function createBridgeLayout({width,height,safeBottom=0,capsuleCenter=32,capsuleLeft=width-80,navigation=null}){
 const compact=width<350||height<700;
 if(compact){
  const faces=[rect(22,488,86.66666666666667,40),rect(116.66666666666667,488,86.66666666666667,40),rect(211.33333333333334,488,86.66666666666667,40)];
  return {
   compact,width,height,safeBottom,capsuleCenter,capsuleLeft,
   nav:navigation??{back:rect(8,4,44,44),menu:rect(56,4,44,44)},target:rect(14,49,292,45),emblem:rect(21,54.5,34,34),
   board:rect(14,102,292,254),grid:{ox:160,oy:213,u:30.5,v:15.4,h:29},
   observe:{titleCenter:{x:160,y:114},track:{x:104,y:128,w:112},touch:rect(96,116,128,44),stops:[104,160,216]},
   layers:[{id:'layer-down',value:0,face:rect(134,318,42,22),touch:rect(133,307,44,44)},{id:'layer-up',value:1,face:rect(182,318,42,22),touch:rect(181,307,44,44)}],
   feedback:rect(14,364,292,28),tray:Object.assign(rect(14,403,292,72),{plate:rect(103,398,114,17),straighten:{face:rect(124,449,72,22),touch:rect(124,442,72,44)},selectedCenterY:434,selectedPieceLift:6}),
   tools:Object.assign(rect(14,483,292,50),{buttons:['undo','hint','trial'].map((id,index)=>({id,face:faces[index],touch:rect(faces[index].x,486,faces[index].w,44)}))}),
   receipt:rect(38,365,244,104),
   hint:{bounds:rect(14,360,292,38),moreFace:rect(198,366,54,25),moreTouch:rect(198,357,54,44),closeFace:rect(272,368,20,20),closeTouch:rect(260,356,44,44)},
   menu:{bounds:rect(36,118,248,306),switchRows:[0,1,2].map(index=>rect(54,165+44*index,212,44)),actions:[{id:'rules',...rect(51,309,104,44)},{id:'reset',...rect(165,309,104,44)},{id:'continue',...rect(51,365,218,44)}]},
   guide:{bounds:rect(16,48,288,466),illustration:rect(31,130,258,244),closeTouch:rect(252,52,44,44),continue:rect(36,449,248,44),dotsY:428},
  };
 }
 const faces=[rect(26,767,107.33333333333333,49),rect(141.33333333333331,767,107.33333333333333,49),rect(256.66666666666663,767,107.33333333333333,49)];
 return {
  compact,width,height,safeBottom,capsuleCenter,capsuleLeft,
  nav:navigation??{back:rect(16,27,44,44),menu:rect(64,27,44,44)},target:rect(18,80,354,67),emblem:rect(25,88,51,51),
  board:rect(18,157,354,399),grid:{ox:195,oy:350,u:46,v:24,h:45},
  observe:{titleCenter:{x:195,y:176},track:{x:120,y:194,w:150},touch:rect(113,183,164,44),stops:[120,195,270]},
  layers:[{id:'layer-down',value:0,face:rect(169,504,42,32),touch:rect(168,498,44,44)},{id:'layer-up',value:1,face:rect(217,504,42,32),touch:rect(216,498,44,44)}],
  feedback:rect(18,566,354,47),tray:Object.assign(rect(18,631,354,115),{plate:rect(125,626,140,22),straighten:{face:rect(149,703,92,30),touch:rect(149,699,92,44)},selectedCenterY:675,selectedPieceLift:0}),
  tools:Object.assign(rect(18,762,354,59),{buttons:['undo','hint','trial'].map((id,index)=>({id,face:faces[index],touch:{...faces[index]}}))}),
  receipt:rect(52,573,286,156),
  hint:{bounds:rect(18,566,354,47),moreFace:rect(235,573,78,32),moreTouch:rect(235,567,78,44),closeFace:rect(330,577,24,24),closeTouch:rect(320,567,44,44)},
  menu:{bounds:rect(44,241,302,346),switchRows:[0,1,2].map(index=>rect(65,301+49*index,260,49)),actions:[{id:'rules',...rect(63,462,126,48)},{id:'reset',...rect(201,462,126,48)},{id:'continue',...rect(63,524,264,48)}]},
  guide:{bounds:rect(20,82,350,678),illustration:rect(38,186,314,397),closeTouch:rect(309,92,44,44),continue:rect(43,684,304,50),dotsY:660},
 };
}
module.exports={createBridgeLayout};
