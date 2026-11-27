// The mobile compositor samples immutable PNGs. Neither the window nor the
// water is an offscreen render target that can be overwritten by a margin pass.
async function createEnvironment({image,assets}){
 const [depth,foreground,reflections,glints]=await Promise.all(
  ['sky-depth','sky-foreground','water-reflections','water-glints'].map(name=>image(assets['environment/'+name+'.png']))
 );
 function drawSky(ctx,t,upper){
  const zoom=1+.008*t+.15*(1-Math.exp(-t/6)),drift=t/(1+t*.04);
  const sx=96+480*(1-1/zoom)-2.4*drift,sy=96+250*(1-1/zoom)+1.1*drift;
  const sw=941/zoom,sh=535/zoom;
  if(upper>0){
   const overscan=Math.min(sy,upper/zoom);
   ctx.drawImage(depth,sx,sy-overscan,sw,overscan,0,-upper,941,upper);
  }
  ctx.drawImage(depth,sx,sy,sw,sh,0,0,941,535);
 }
 function drawWindow(ctx,upper){
  // The lower edge of the extended crown meets the exact same source row.
  ctx.drawImage(foreground,0,0,941,78,0,-upper,941,upper+78);
  ctx.drawImage(foreground,0,78,941,457,0,78,941,457);
 }
 function drawWater(ctx,t,state){
  // Alpha in both cuts follows the painted banks, including the narrow canal.
  ctx.save();
  ctx.globalAlpha=.52+.12*Math.sin(t*.85)+.16*(state.workLight??0);
  ctx.drawImage(reflections,0,880);
  const bands=12;
  for(let i=0;i<bands;i++){
   const y=i*66,phase=t*1.22+i*.82;
   ctx.globalAlpha=.22+.56*(.5+.5*Math.sin(phase))**2+.12*(state.transitLight??0);
   ctx.drawImage(glints,0,y,941,66,.38*Math.sin(phase),880+y,941,66);
  }
  ctx.restore();
 }
 return {drawSky,drawWindow,drawWater};
}
module.exports={createEnvironment};
