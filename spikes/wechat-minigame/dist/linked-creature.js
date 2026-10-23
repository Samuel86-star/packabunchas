// Generated from demo/linked-creature.js by build.mjs. Do not edit.
const {replayPath}=require('./canvas-path.js');
const {paintCrewSample}=require('./crew-l-sample.js');
const {paintFamilyMaterial}=require('./crew-family-materials.js');

const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
// Sculpted continuous shapes: depth stays inside the same draggable footprint.
function paintLinkedCreature(c,piece,cells,shape,u,options){
 if(paintCrewSample(c,piece,cells,shape,u,options)||paintFamilyMaterial(c,piece,cells,shape,u,options)){paintCrewFace(c,cells,u,options.happy);return;}
 paintProceduralCreature(c,piece,cells,shape,u,options);
}
function paintProceduralCreature(c,piece,cells,shape,u,{selected,emphasized,happy}){
 const w=(Math.max(...cells.map(p=>p[0]))+1)*u,h=(Math.max(...cells.map(p=>p[1]))+1)*u;
 const depth=Math.min(5,u*.13),inset=Math.max(1,u*.035),light=piece.color[0],base=piece.color[1];
 const trace=()=>{c.beginPath();replayPath(c,shape);};
 const fill=color=>{c.fillStyle=color;trace();c.fill();};
 const rim=(color,width)=>{c.strokeStyle=color;c.lineWidth=width;trace();c.stroke();};
 c.save();c.translate(inset,inset);c.scale((w-inset*2)/w,(h-inset*2-depth)/h);
 c.save();c.translate(0,depth);c.shadowColor='#082e4055';c.shadowBlur=u*.12;c.shadowOffsetY=u*.05;fill(mix(base,'#163f42',.27));c.restore();
 const face=c.createLinearGradient(0,0,w*.45,h);face.addColorStop(0,mix(light,'#ffffff',.22));face.addColorStop(.35,light);face.addColorStop(1,base);fill(face);
 c.save();trace();c.clip();
 c.translate(0,u*.065);rim('#ffffff70',u*.15);
 c.translate(0,-u*.15);rim(mix(base,'#153e44',.27)+'60',u*.13);
 c.restore();
 c.save();trace();c.clip();
 const sheen=c.createRadialGradient(w*.22,h*.12,0,w*.3,h*.2,Math.max(w,h)*.72);
 sheen.addColorStop(0,'#ffffff30');sheen.addColorStop(.5,'#ffffff08');sheen.addColorStop(1,'#ffffff00');fill(sheen);c.restore();
 rim(mix(base,'#174b50',.18),Math.max(.7,u*.018));
 if(selected||emphasized)rim(emphasized?'#fff0b7':'#e6fff4',Math.max(1.4,u*.045));
 paintCrewFace(c,cells,u,happy);c.restore();
}
function paintCrewFace(c,cells,u,happy){
 c.save();
 const [fx,fy]=cells[0],cx=(fx+.5)*u,cy=(fy+.46)*u;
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
