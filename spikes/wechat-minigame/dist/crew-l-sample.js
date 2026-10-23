// Generated from demo/crew-l-sample.js by build.mjs. Do not edit.
const {paintCrewSurface}=require('./crew-surface.js');

// One character, four independently lit poses. Raw generated PNGs stay intact.
// Measured body rectangles exclude transparent padding and generated outer fog.
const specs=[
 {cells:[[0,0],[1,0],[0,1],[0,2]],crop:[62,69,934,1353],w:2,h:3},
 {cells:[[0,0],[1,0],[2,0],[2,1]],crop:[54,97,1385,862],w:3,h:2},
 {cells:[[1,0],[1,1],[0,2],[1,2]],crop:[60,128,905,1280],w:2,h:3},
 {cells:[[0,0],[0,1],[1,1],[2,1]],crop:[54,60,1390,930],w:3,h:2},
];
const key=cells=>cells.map(p=>p.join(',')).sort().join(';');
const keys=specs.map(p=>key(p.cells)),entries=specs.map(()=>({status:'idle',image:null}));
function crewSampleStatus(){return entries.map(e=>e.status);}
function crewSampleReady(){return entries.every(e=>e.status==='ready');}
function sampleOrientation(piece,cells){
 if(piece.color?.[0]!=='#cdbbff'||cells.length!==4)return -1;
 return keys.indexOf(key(cells));
}
function loadCrewSample(redraw,createImage=()=>new Image(),resolve=file=>file){
 const owned=[];
 entries.forEach((entry,r)=>{
  if(entry.status==='ready'||entry.status==='loading')return;
  entry.status='loading';
  try{
   const im=createImage();entry.image=im;owned.push([entry,im]);
   im.onload=()=>{entry.image=im;entry.status='ready';redraw();};
   im.onerror=()=>{entry.status='failed';console.warn(`L形伙伴朝向${r}加载失败，使用原绘制`);redraw();};
   im.src=resolve(`./assets/crew-l-sample/turn-${r}.png`);
  }catch{entry.status='failed';redraw();}
 });
 return {destroy(){for(const [entry,image]of owned){image.onload=null;image.onerror=null;if(entry.image===image){entry.image=null;entry.status='idle';}}}};
}
function paintCrewSample(c,piece,cells,shape,u,{selected,emphasized}){
 const r=sampleOrientation(piece,cells);if(r<0||entries[r].status!=='ready')return false;
 return paintCrewSurface(c,entries[r].image,specs[r].crop,piece,cells,shape,u,{selected,emphasized},null,[[1054,1493],[1493,1054],[1024,1536],[1493,1054]][r]);
}

module.exports={crewSampleStatus,crewSampleReady,sampleOrientation,loadCrewSample,paintCrewSample};
