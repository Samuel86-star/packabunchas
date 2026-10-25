// Generated from demo/crew-surface.js by build.mjs. Do not edit.
const {replayPath}=require('./canvas-path.js');

const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');

// Shapes without a photographed pose use the same top-left studio light and
// continuous outer contour. This keeps arbitrary polyominoes rounded without
// stretching a different silhouette or introducing seams between cells.
function paintSoftSurface(c,piece,cells,trace,w,h,u){
 const light=piece.color[0],base=piece.color[1];
 c.save();c.shadowColor='#061e2a70';c.shadowBlur=u*.16;c.shadowOffsetY=u*.075;
 c.fillStyle=mix(base,'#153d45',.2);trace();c.fill();c.restore();
 const body=c.createLinearGradient(w*.09,h*.02,w*.84,h*.98);
 body.addColorStop(0,mix(light,'#ffffff',.28));body.addColorStop(.3,light);
 body.addColorStop(.72,mix(light,base,.34));body.addColorStop(1,mix(base,'#173e48',.1));
 c.fillStyle=body;trace();c.fill();
 c.save();trace();c.clip();
 const volume=c.createRadialGradient(w*.22,h*.14,0,w*.34,h*.3,Math.max(w,h)*.82);
 volume.addColorStop(0,'#ffffff32');volume.addColorStop(.34,'#ffffff0c');volume.addColorStop(.7,'#173e4508');volume.addColorStop(1,'#15384630');
 c.fillStyle=volume;c.fillRect(0,0,w,h);
 // Layered clipped strokes form one soft bevel around the true contour. The
 // broad layers replace the former graphic outline with a cushion-like falloff.
 // Feather many low-opacity contours instead of a few solid bands. Each
 // smaller stroke contributes gradually, so the bevel survives both large
 // portraits and small tray pieces without a hard, printed-looking inner edge.
 for(let i=0;i<12;i++){
  const width=u*(.32-i*.022);
  c.save();c.translate(-u*.022,-u*.03);c.strokeStyle=mix(base,'#153b46',.32)+'0b';c.lineWidth=width;trace();c.stroke();c.restore();
  c.save();c.translate(u*.035,u*.045);c.strokeStyle='#fffdf013';c.lineWidth=width*.82;trace();c.stroke();c.restore();
 }
 // A compact reflection gives the material the same wet, toy-like focal light
 // as the photographed poses, while staying inside any arbitrary silhouette.
 const top=Math.min(...cells.map(([,y])=>y)),left=Math.min(...cells.filter(([,y])=>y===top).map(([x])=>x));
 const hx=(left+.18)*u,hy=(top+.18)*u,glint=c.createRadialGradient(hx,hy,0,hx,hy,u*.23);
 glint.addColorStop(0,'#fffffff2');glint.addColorStop(.22,'#ffffffe5');glint.addColorStop(.56,'#ffffff56');glint.addColorStop(1,'#ffffff00');
 c.fillStyle=glint;c.fillRect(hx-u*.24,hy-u*.24,u*.48,u*.48);
 c.restore();
 c.strokeStyle=mix(base,'#173d47',.16)+'38';c.lineWidth=Math.max(.55,u*.014);trace();c.stroke();
}

// The game contour, not the image alpha, owns the occupied footprint.
function paintCrewSurface(c,image,crop,piece,cells,shape,u,{selected,emphasized},grid,sourceSize){
 const sx=sourceSize&&image?.width?image.width/sourceSize[0]:1,sy=sourceSize&&image?.height?image.height/sourceSize[1]:1;
 const w=(Math.max(...cells.map(p=>p[0]))+1)*u,h=(Math.max(...cells.map(p=>p[1]))+1)*u,inset=Math.max(1,u*.035);
 const trace=()=>{c.beginPath();replayPath(c,shape);};
 c.save();c.translate(inset,inset);c.scale((w-2*inset)/w,(h-2*inset)/h);
 if(image&&crop){
  c.save();c.shadowColor='#08213266';c.shadowBlur=u*.09;c.shadowOffsetY=u*.055;
  c.fillStyle=piece.color[1];trace();c.fill();c.restore();
  c.save();trace();c.clip();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(grid){
   // Register generated inner corners to exact unit boundaries. Adjacent pieces
   // share the same source cuts, keeping one continuous surface without seams.
   for(const [x,y]of cells)c.drawImage(image,(crop[0]+grid.x[x])*sx,(crop[1]+grid.y[y])*sy,(grid.x[x+1]-grid.x[x])*sx,(grid.y[y+1]-grid.y[y])*sy,x*u,y*u,u,u);
  }else c.drawImage(image,crop[0]*sx,crop[1]*sy,crop[2]*sx,crop[3]*sy,0,0,w,h);
 }else paintSoftSurface(c,piece,cells,trace,w,h,u);
 // A restrained inner light/dark edge survives thumbnail downsampling. Never
 // enlarge the footprint or draw across a notch, even while hinting/dragging.
 if(image&&u<32){
  c.save();c.translate(0,u*.035);c.strokeStyle='#fff9ed30';c.lineWidth=Math.max(1.3,u*.075);trace();c.stroke();
  c.translate(0,-u*.075);c.strokeStyle='#193d5128';c.lineWidth=Math.max(1.5,u*.085);trace();c.stroke();c.restore();
 }
 if(selected||emphasized){c.strokeStyle=emphasized?'#fff0b7':'#e6fff4';c.lineWidth=Math.max(2,u*.07);trace();c.stroke();}
 if(image&&crop)c.restore();c.restore();return true;
}

module.exports={paintCrewSurface};
