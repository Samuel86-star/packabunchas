// Exact editable Canvas geometry from approved route-preview.js; no screenshot sampling.
export function createNodeArtwork(ctx){
ctx.lineCap='round';ctx.lineJoin='round';
function box(x,y,w,h,r,fill,stroke,line=1){
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
}
function circle(x,y,r,fill,stroke,line=1){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
}
function line(points,color,weight=1){
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));
  ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
}
function check(x,y,color){
  line([[x-4,y],[x-1,y+3],[x+4,y-3]],color,1.8);
}
function finishGradient(x,y,r,[highlight,middle,shadow]){
  const finish=ctx.createLinearGradient(x-r*.6,y-r,x+r*.6,y+r);
  finish.addColorStop(0,highlight);
  finish.addColorStop(.48,middle);
  finish.addColorStop(1,shadow);
  return finish;
}

function statusLatch(x,y){
  const rim=finishGradient(x,y,6.6,['#f3dfaf','#b5955e','#684c32']);
  const enamel=finishGradient(x,y,4.7,['#688270','#446756','#2e4b43']);
  box(x-7.9,y-5,15.8,10,2.8,'#583d29');
  box(x-7.65,y-5.15,15.3,9.55,2.55,rim,'#5a4432',.64);
  box(x-6,y-3.86,12,7.4,2.1,enamel,'#435343',.64);
  line([[x-4.15,y-2.94],[x+3.45,y-2.94]],'rgba(191,210,166,.71)',.59);
  ctx.save();
  ctx.translate(x,y+.50);ctx.scale(.67,.67);
  check(0,0,'#274641');
  ctx.translate(0,-.56);
  check(0,0,'#edf0c8');
  ctx.restore();
}

function lockShadow(x,y){
  const shadow=ctx.createRadialGradient(x+.9,y+5,1,x+.9,y+5,5.9);
  shadow.addColorStop(0,'rgba(40,29,22,.62)');
  shadow.addColorStop(1,'rgba(40,29,22,0)');
  ctx.save();ctx.translate(x+.9,y+4.7);ctx.scale(1,.45);ctx.translate(-x-.9,-y-4.7);
  circle(x+.9,y+4.7,5.9,shadow);ctx.restore();

}
function lockShackle(x,y){
  ctx.beginPath();ctx.moveTo(x-3.05,y+.3);ctx.lineTo(x-3.05,y-2.05);
  ctx.bezierCurveTo(x-3.05,y-6.05,x+3.05,y-6.05,x+3.05,y-2.05);
  ctx.lineTo(x+3.05,y+.3);
  const shackle=ctx.createLinearGradient(x-3.1,y-6,x+3,y+1);
  shackle.addColorStop(0,'#edca92');
  shackle.addColorStop(.48,'#a88b63');
  shackle.addColorStop(1,'#5c5140');
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.lineWidth=2.5;ctx.strokeStyle='#40372d';ctx.stroke();
  ctx.lineWidth=1.58;ctx.strokeStyle=shackle;ctx.stroke();

}
function lockBody(x,y){
  const body=ctx.createLinearGradient(x-5,y-.75,x+5,y+6.1);
  body.addColorStop(0,'#d1b581');body.addColorStop(.31,'#b8996a');
  body.addColorStop(.67,'#94714c');body.addColorStop(1,'#624f3c');
  box(x-5.15,y-.4,10.45,6.65,1.34,body,'#3b3026',.75);
  line([[x-3.85,y+.52],[x+3.7,y+.52]],'#e1c49a',.65);
  line([[x-3.6,y+5.25],[x+3.55,y+5.25]],'#866647',.55);
  circle(x,y+2.6,.91,'#392e25');
  line([[x,y+2.85],[x-.13,y+4.04]],'#392e25',.84);
}
function checkLight(x,y){ctx.save();ctx.translate(x,y+.5);ctx.scale(.67,.67);ctx.translate(0,-.56);check(0,0,"#fff4ca");ctx.restore();}
return {check:statusLatch,checkLight,lockShadow,lockShackle,lockBody};
}
