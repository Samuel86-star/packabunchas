// Generated from demo/linked-creature.js by build.mjs. Do not edit.
const {paintCrewSample}=require('./crew-l-sample.js');
const {paintFamilyMaterial}=require('./crew-family-materials.js');
const {paintCrewSurface}=require('./crew-surface.js');

// Sculpted continuous shapes: depth stays inside the same draggable footprint.
function paintLinkedCreature(c,piece,cells,shape,u,options){
 if(paintCrewSample(c,piece,cells,shape,u,options)||paintFamilyMaterial(c,piece,cells,shape,u,options)){paintCrewFace(c,cells,u,options.happy);return;}
 paintProceduralCreature(c,piece,cells,shape,u,options);
}
function paintProceduralCreature(c,piece,cells,shape,u,{selected,emphasized,happy}){
 paintCrewSurface(c,null,null,piece,cells,shape,u,{selected,emphasized});
 paintCrewFace(c,cells,u,happy);
}
function paintCrewFace(c,cells,u,happy){
 c.save();
 const top=Math.min(...cells.map(([,y])=>y)),center=(Math.max(...cells.map(([x])=>x))+1)/2;
 const [fx,fy]=cells.filter(([,y])=>y===top).sort((a,b)=>Math.abs(a[0]+.5-center)-Math.abs(b[0]+.5-center)||a[0]-b[0])[0];
 const cx=(fx+.5)*u,cy=(fy+.46)*u;
 const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
 for(const side of [-1,1]){
  dot(cx+side*u*.16,cy,Math.max(1.45,u*.064),'#153c40');
  dot(cx+side*u*.16-u*.018,cy-u*.025,Math.max(.45,u*.018),'#fffef5');
  dot(cx+side*u*.28,cy+u*.12,u*.073,'#f68c92aa');
 }
 c.strokeStyle='#153c40';c.lineWidth=Math.max(1.1,u*.055);c.lineCap='round';c.beginPath();
 c.moveTo(cx-u*.08,cy+u*.12);c.quadraticCurveTo(cx,cy+u*(happy?.32:.26),cx+u*.08,cy+u*.12);c.stroke();
 c.restore();
}

module.exports={paintLinkedCreature,paintProceduralCreature};
