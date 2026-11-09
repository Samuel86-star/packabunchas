// Generated from demo/packing-plush.js by build.mjs. Do not edit.
/** Continuous stuffed fabric for the approved packing partners.
 * The caller owns the occupied cells, outer contour, face, and hit geometry.
 * Only ordinary Canvas 2D paths are used; no per-frame bitmap allocation.
 */
const outlines = new Map();

// Keep the seam a fixed distance from the fabric edge, including L-shaped
// recesses. Scaling a whole silhouette would move its concave corners wrongly.
function seamOutline(cells) {
 const key=cells.map(c=>c.join(',')).sort().join(';');
 if(outlines.has(key))return outlines.get(key);
 const occupied=new Set(cells.map(c=>c.join(','))),edges=[];
 for(const[x,y]of cells){
  if(!occupied.has(`${x},${y-1}`))edges.push([[x,y],[x+1,y]]);
  if(!occupied.has(`${x+1},${y}`))edges.push([[x+1,y],[x+1,y+1]]);
  if(!occupied.has(`${x},${y+1}`))edges.push([[x+1,y+1],[x,y+1]]);
  if(!occupied.has(`${x-1},${y}`))edges.push([[x,y+1],[x,y]]);
 }
 const loops=[];
 while(edges.length){
  const first=edges.shift(),vertices=[first[0]];let end=first[1];
  while(end.join(',')!==first[0].join(',')){
   vertices.push(end);const i=edges.findIndex(e=>e[0][0]===end[0]&&e[0][1]===end[1]);
   if(i<0)throw Error('Open plush seam contour');
   end=edges.splice(i,1)[0][1];
  }
  loops.push(vertices.filter((p,i)=>{const a=vertices[(i+vertices.length-1)%vertices.length],b=vertices[(i+1)%vertices.length];return(p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);}));
 }
 // Board poses vary during play. Bound the tiny vector cache rather than
 // retaining every visited placement for the lifetime of the game.
 if(outlines.size>=64)outlines.delete(outlines.keys().next().value);
 outlines.set(key,loops);return loops;
}

function traceSeam(ctx,loops,u,inset){
 ctx.beginPath();
 for(const loop of loops){
  const points=loop.map((p,i)=>{
   const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
   const dx=Math.sign(p[0]-a[0]),dy=Math.sign(p[1]-a[1]),ex=Math.sign(b[0]-p[0]),ey=Math.sign(b[1]-p[1]);
   return{x:p[0]*u-(dy+ey)*inset,y:p[1]*u+(dx+ex)*inset,r:u*.32-(dx*ey-dy*ex)*inset};
  });
  for(let i=0;i<points.length;i++){
   const p=points[i],a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];
   const radius=Math.min(p.r,Math.hypot(p.x-a.x,p.y-a.y)/3,Math.hypot(p.x-b.x,p.y-b.y)/3);
   const x=p.x+Math.sign(a.x-p.x)*radius,y=p.y+Math.sign(a.y-p.y)*radius;
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   ctx.quadraticCurveTo(p.x,p.y,p.x+Math.sign(b.x-p.x)*radius,p.y+Math.sign(b.y-p.y)*radius);
  }
  ctx.closePath();
 }
}

function shadeFabricEdge(ctx,trace,bounds,u,light=false){
 const{x,y,w,h}=bounds,pad=u;
 ctx.save();trace(ctx);
 // The supplied silhouette is clockwise. This counterclockwise rectangle
 // forms its exterior with the normal nonzero fill rule. The caller's clip
 // hides the solid exterior, leaving only its soft shadow inside the fabric.
 // Unlike translated strokes, this has no visible straight band or step.
 ctx.moveTo(x-pad,y-pad);ctx.lineTo(x-pad,y+h+pad);
 ctx.lineTo(x+w+pad,y+h+pad);ctx.lineTo(x+w+pad,y-pad);ctx.closePath();
 ctx.fillStyle=light?'#fff4c9':'#524127';
 ctx.shadowColor=light?'rgba(255,249,214,.86)':'rgba(62,49,26,.67)';
 ctx.shadowBlur=u*(light?.14:.19);
 ctx.shadowOffsetX=u*(light?.028:-.035);
 ctx.shadowOffsetY=u*(light?.045:-.075);
 ctx.fill();ctx.restore();
}

// Fine short pile follows the fabric, not the cell grid. The stable local seed
// prevents shimmer during dragging; the host caches this with the stuffed body.
function paintFibers(ctx,x,y,w,h,u){
 let seed=1729;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const count=Math.min(1800,Math.ceil(w*h/3)),length=Math.max(.65,Math.min(1.5,u*.035));
 for(const light of [false,true]){
  ctx.beginPath();
  for(let i=0;i<count;i++){
   const px=x+random()*w,py=y+random()*h,dx=(random()-.5)*length,dy=length*(.45+random()*.55);
   ctx.moveTo(px,py);ctx.quadraticCurveTo(px+dx*.3,py-dy*.6,px+dx,py-dy);
  }
  ctx.lineWidth=light?.45:.35;ctx.strokeStyle=light?'rgba(255,250,219,.27)':'rgba(72,60,35,.13)';ctx.stroke();
 }
}

function paintPlushBody(ctx,{trace,cells,u,color,texture,selected=false}) {
 const xs=cells.map(c=>c[0]*u),ys=cells.map(c=>c[1]*u);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)+u-x,h=Math.max(...ys)+u-y;
 ctx.save();
 ctx.setLineDash([]);ctx.lineJoin='round';ctx.lineCap='round';
 trace(ctx);ctx.fillStyle=color;
 ctx.shadowColor='rgba(75,44,20,.53)';ctx.shadowBlur=Math.max(1.6,u*.085);
 ctx.shadowOffsetX=u*.018;ctx.shadowOffsetY=Math.max(1.3,u*.085);ctx.fill();
 ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
 ctx.save();trace(ctx);ctx.clip();
 const light=ctx.createLinearGradient(x,y,x+w*.32,y+h);
 light.addColorStop(0,'rgba(255,248,208,.13)');
 light.addColorStop(.45,'rgba(255,244,204,.015)');
 light.addColorStop(1,'rgba(89,56,27,.055)');
 ctx.fillStyle=light;ctx.fillRect(x,y,w,h);

 shadeFabricEdge(ctx,trace,{x,y,w,h},u);
 shadeFabricEdge(ctx,trace,{x,y,w,h},u,true);

 // Multiply the fine fibers into the pigment, preserving its hue instead of
 // laying a pale gray film over the partner.
 if(texture){ctx.save();ctx.globalAlpha*=.20;ctx.globalCompositeOperation='multiply';ctx.fillStyle=texture;ctx.fillRect(x,y,w,h);ctx.restore();}
 paintFibers(ctx,x,y,w,h,u);
 const loops=seamOutline(cells),inset=u*.07;
 traceSeam(ctx,loops,u,inset);
 ctx.setLineDash([Math.max(.8,u*.085),Math.max(.8,u*.055)]);
 ctx.strokeStyle='rgba(82,65,34,.32)';ctx.lineWidth=Math.max(.9,u*.035);ctx.stroke();
 ctx.save();ctx.translate(0,-Math.max(.3,u*.012));traceSeam(ctx,loops,u,inset);
 ctx.strokeStyle='rgba(255,245,202,.65)';ctx.lineWidth=Math.max(.45,u*.017);ctx.stroke();ctx.restore();ctx.setLineDash([]);
 ctx.restore();
 if(selected){trace(ctx);ctx.lineWidth=2.5;ctx.strokeStyle='#ffe1a0';ctx.setLineDash([5,3]);ctx.stroke();}
 ctx.restore();
}

/** Cache only the static stuffed body; faces belong to the caller and the
 * selection contour is painted on the destination on every selected frame.
 * The host owns canvas creation and supplies physical pixels per drawing unit.
 */
function createPlushPainter({createSurface,pixelRatio=()=>1}={}) {
 const budget=2*1024*1024,cache=new Map();
 let bytes=0,lastTexture,hasTexture=false,unavailable=false;
 const release=entry=>{entry.surface.width=1;entry.surface.height=1;bytes-=entry.bytes;};
 const clear=()=>{
  for(const entry of cache.values())release(entry);
  cache.clear();bytes=0;lastTexture=undefined;hasTexture=false;unavailable=false;
 };
 function paint(ctx,args){
  if(hasTexture&&lastTexture!==args.texture)clear();
  lastTexture=args.texture;hasTexture=true;
  if(!createSurface||unavailable){paintPlushBody(ctx,args);return;}
  const requested=Number(pixelRatio()),density=Number.isFinite(requested)&&requested>0?requested:1;
  const minX=Math.min(...args.cells.map(c=>c[0])),minY=Math.min(...args.cells.map(c=>c[1]));
  const cells=args.cells.map(([x,y])=>[x-minX,y-minY]);
  const w=(Math.max(...cells.map(c=>c[0]))+1)*args.u,h=(Math.max(...cells.map(c=>c[1]))+1)*args.u;
  // Contact shadow has a downward offset and a soft penumbra. Keep both in
  // the bitmap rather than clipping the pillow against its nominal cells.
  const pad=Math.ceil(Math.max(4,args.u*.085*3+Math.max(1.3,args.u*.085)));
  const width=Math.ceil((w+2*pad)*density),height=Math.ceil((h+2*pad)*density),cost=width*height*4;
  if(!Number.isFinite(cost)||cost>budget){paintPlushBody(ctx,args);return;}
  const shape=cells.map(c=>c.join(',')).sort().join(';');
  const key=JSON.stringify([shape,args.u,args.color,density]);
  let entry=cache.get(key);
  if(entry){cache.delete(key);cache.set(key,entry);}
  else {
   while(bytes+cost>budget){const oldest=cache.keys().next().value;release(cache.get(oldest));cache.delete(oldest);}
   let surface;
   try{
    surface=createSurface();surface.width=width;surface.height=height;
    const source=surface.getContext('2d');
    if(!source)throw Error('Plush surface has no 2D context');
    source.scale(density,density);source.translate(pad,pad);
    const trace=c=>{c.save();c.translate(-minX*args.u,-minY*args.u);args.trace(c);c.restore();};
    paintPlushBody(source,{...args,cells,trace,selected:false});
   }catch{
    if(surface){surface.width=1;surface.height=1;}
    unavailable=true;paintPlushBody(ctx,args);return;
   }
   entry={surface,bytes:cost};cache.set(key,entry);bytes+=cost;
  }
  ctx.drawImage(entry.surface,minX*args.u-pad,minY*args.u-pad,width/density,height/density);
  if(args.selected){
   ctx.save();args.trace(ctx);ctx.lineJoin='round';ctx.lineCap='round';
   ctx.lineWidth=2.5;ctx.strokeStyle='#ffe1a0';ctx.setLineDash([5,3]);ctx.stroke();ctx.restore();
  }
 }
 return{paint,clear};
}

module.exports={paintPlushBody,createPlushPainter};
