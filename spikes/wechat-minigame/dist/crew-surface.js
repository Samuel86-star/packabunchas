// Generated from demo/crew-surface.js by build.mjs. Do not edit.
const {replayPath}=require('./canvas-path.js');

// The game contour, not the image alpha, owns the occupied footprint.
function paintCrewSurface(c,image,crop,piece,cells,shape,u,{selected,emphasized},grid,sourceSize){
 const sx=sourceSize&&image.width?image.width/sourceSize[0]:1,sy=sourceSize&&image.height?image.height/sourceSize[1]:1;
 const w=(Math.max(...cells.map(p=>p[0]))+1)*u,h=(Math.max(...cells.map(p=>p[1]))+1)*u,inset=Math.max(1,u*.035);
 const trace=()=>{c.beginPath();replayPath(c,shape);};
 c.save();c.translate(inset,inset);c.scale((w-2*inset)/w,(h-2*inset)/h);
 c.save();c.shadowColor='#08213266';c.shadowBlur=u*.09;c.shadowOffsetY=u*.055;
 c.fillStyle=piece.color[1];trace();c.fill();c.restore();
 c.save();trace();c.clip();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(grid){
  // Register generated inner corners to exact unit boundaries. Adjacent pieces
  // share the same source cuts, keeping one continuous surface without seams.
  for(const [x,y]of cells)c.drawImage(image,(crop[0]+grid.x[x])*sx,(crop[1]+grid.y[y])*sy,(grid.x[x+1]-grid.x[x])*sx,(grid.y[y+1]-grid.y[y])*sy,x*u,y*u,u,u);
 }else c.drawImage(image,crop[0]*sx,crop[1]*sy,crop[2]*sx,crop[3]*sy,0,0,w,h);
 // A restrained inner light/dark edge survives thumbnail downsampling. Never
 // enlarge the footprint or draw across a notch, even while hinting/dragging.
 if(u<32){
  c.save();c.translate(0,u*.035);c.strokeStyle='#fff9ed30';c.lineWidth=Math.max(1.3,u*.075);trace();c.stroke();
  c.translate(0,-u*.075);c.strokeStyle='#193d5128';c.lineWidth=Math.max(1.5,u*.085);trace();c.stroke();c.restore();
 }
 if(selected||emphasized){c.strokeStyle=emphasized?'#fff0b7':'#e6fff4';c.lineWidth=Math.max(2,u*.07);trace();c.stroke();}
 c.restore();c.restore();return true;
}

module.exports={paintCrewSurface};
