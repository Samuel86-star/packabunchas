import {replayPath} from './canvas-path.js';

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
export function crewSampleStatus(){return entries.map(e=>e.status);}
export function crewSampleReady(){return entries.every(e=>e.status==='ready');}
export function sampleOrientation(piece,cells){
 if(piece.color?.[0]!=='#cdbbff'||cells.length!==4)return -1;
 return keys.indexOf(key(cells));
}
export function loadCrewSample(redraw,createImage=()=>new Image()){
 entries.forEach((entry,r)=>{
  if(entry.status==='ready'||entry.status==='loading')return;
  entry.status='loading';
  try{
   const im=createImage();
   im.onload=()=>{entry.image=im;entry.status='ready';redraw();};
   im.onerror=()=>{entry.status='failed';console.warn(`L形伙伴朝向${r}加载失败，使用原绘制`);redraw();};
   im.src=new URL(`./assets/crew-l-sample/turn-${r}.png`,import.meta.url).href;
  }catch{entry.status='failed';redraw();}
 });
}
export function paintCrewSample(c,piece,cells,shape,u,{selected,emphasized}){
 const r=sampleOrientation(piece,cells);if(r<0||entries[r].status!=='ready')return false;
 const {w:cols,h:rows,crop}=specs[r],w=cols*u,h=rows*u,inset=Math.max(1,u*.035);
 const trace=()=>{c.beginPath();replayPath(c,shape);};
 c.save();c.translate(inset,inset);c.scale((w-2*inset)/w,(h-2*inset)/h);
 c.save();c.shadowColor='#08213266';c.shadowBlur=u*.09;c.shadowOffsetY=u*.055;
 c.fillStyle='#a68bd7';trace();c.fill();c.restore();
 // Grid contour is authoritative: no baked halo or texture can occupy a hole.
 c.save();trace();c.clip();c.drawImage(entries[r].image,...crop,0,0,w,h);
 if(selected||emphasized){c.strokeStyle=emphasized?'#fff0b7':'#e6fff4';c.lineWidth=Math.max(2,u*.07);trace();c.stroke();}
 c.restore();c.restore();return true;
}
