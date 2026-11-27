// Generated from demo/packing-route-badges.js by build.mjs. Do not edit.
// P4 shared UI PLACEHOLDERS, ported from the approved P1/P2 editable preview.
// Shared production faces/check/lock/tag remain pending; no screenshot pixels.
const {roundedRectPath}=require('./canvas-path.js');
function createPackingRouteBadges(ctx,p2,displayFont){
function box(x,y,w,h,r,fill,stroke,line=1){
  ctx.beginPath(); roundedRectPath(ctx,x,y,w,h,r);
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
function text(value,x,y,size,color='#352419',weight=400,serif=false){
  ctx.font=weight+' '+size+'px '+(serif?'"Songti SC",serif':'"PingFang SC","Hiragino Sans GB",sans-serif');
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,x,y);
}
function check(x,y,color){line([[x-4,y],[x-1,y+3],[x+4,y-3]],color,1.8);}
const hatch = {
  done: {
    collar:['#dac095','#b78851','#6e4f35'],
    gasket:'#39504a',
    face:['#f7ead0','#e9d6af','#c7a776'],
    number:'#392819', lower:'#fff0d4',
  },
  current: {
    collar:['#ffe4a8','#d49d53','#80502e'],
    gasket:'#613621',
    face:['#a85e35','#884427','#643321'],
    number:'#ffefc8', lower:'#aa6435',
  },
  locked: {
    collar:['#a89d89','#8e7c63','#5e5044'],
    gasket:'#42433c',
    face:['#6e6d60','#5c6055','#484940'],
    number:'#f1e4cb', lower:'#776f5f',
  },
  section: {
    collar:['#baab8b','#a0865f','#62533e'],
    gasket:'#34453e',
    number:'#f1e4cb', lower:'#7f8172',
  },
};

function finishGradient(x,y,r,[highlight,middle,shadow]){
  const finish=ctx.createLinearGradient(x-r*.6,y-r,x+r*.6,y+r);
  finish.addColorStop(0,highlight);
  finish.addColorStop(.48,middle);
  finish.addColorStop(1,shadow);
  return finish;
}

function fastener(x,y,locked){
  circle(x,y,1.8,locked?'#a8977e':'#d7b480','#5e4936',.65);
  line([[x-.63,y+.37],[x+.63,y-.37]],'#62513d',.63);
  circle(x-.4,y-.65,.34,locked?'#ded0b7':'#fff2bc');
}

function hangingLock(x,y){
  const shadow=ctx.createRadialGradient(x+.9,y+5,1,x+.9,y+5,5.9);
  shadow.addColorStop(0,'rgba(40,29,22,.62)');
  shadow.addColorStop(1,'rgba(40,29,22,0)');
  ctx.save();ctx.translate(x+.9,y+4.7);ctx.scale(1,.45);ctx.translate(-x-.9,-y-4.7);
  circle(x+.9,y+4.7,5.9,shadow);ctx.restore();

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

  const body=ctx.createLinearGradient(x-5,y-.75,x+5,y+6.1);
  body.addColorStop(0,'#d1b581');body.addColorStop(.31,'#b8996a');
  body.addColorStop(.67,'#94714c');body.addColorStop(1,'#624f3c');
  box(x-5.15,y-.4,10.45,6.65,1.34,body,'#3b3026',.75);
  line([[x-3.85,y+.52],[x+3.7,y+.52]],'#e1c49a',.65);
  line([[x-3.6,y+5.25],[x+3.55,y+5.25]],'#866647',.55);
  circle(x,y+2.6,.91,'#392e25');
  line([[x,y+2.85],[x-.13,y+4.04]],'#392e25',.84);
}
function arc(x,y,r,from,to,color,weight){
  ctx.beginPath();ctx.arc(x,y,r,from,to);
  ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.lineCap='round';ctx.stroke();
}

function numberOnHatch(value,x,y,size,colors){
  ctx.font=size+'px '+displayFont;
  ctx.textAlign='center';
  ctx.textBaseline='alphabetic';
  const ink=ctx.measureText(value);
  const baseline=y+(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)*.5;
  ctx.fillStyle=colors.lower;
  ctx.fillText(value,x,baseline+.59);
  ctx.fillStyle=colors.number;
  ctx.fillText(value,x,baseline);
}

function sectionFinish(x,y){
  const enamel=ctx.createLinearGradient(x-12,y-21,x+11,y+21);
  enamel.addColorStop(0,'#62777a');
  enamel.addColorStop(.3,'#506367');
  enamel.addColorStop(.68,'#3b4a4d');
  enamel.addColorStop(.87,'#405256');
  enamel.addColorStop(1,'#55594d');
  return enamel;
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

function continueTag(x,y,actionLabel,withText){
  const bronze=finishGradient(x,y+37,14,['#e3c18b','#b98c56','#775034']);
  box(x-28,y+32,56,18,3.5,bronze,'#6a4932',.9);
  box(x-22.5,y+34,45,13.5,2.4,'#ead3a4','#a67b4d',.7);
  fastener(x-24.5,y+40.2,false);
  fastener(x+24.5,y+40.2,false);
  if(withText)text(actionLabel,x,y+40.4,11.8,'#4d3526',650,true);
}


function paint(node,x,y,paintStatus=true){
const on=node.state==='current',locked=node.state.startsWith('locked'),section=node.state==='locked_checkpoint';
const colors=hatch[on?'current':section?'section':locked?'locked':'done'],actionLabel=node.actionLabel;
  const contact=ctx.createRadialGradient(x+1,y+7,15,x+1,y+7,36);
  contact.addColorStop(0,'rgba(47,33,25,.54)');
  contact.addColorStop(.75,'rgba(47,33,25,.26)');
  contact.addColorStop(1,'rgba(47,33,25,0)');
  ctx.save();
  ctx.translate(x+1,y+7);ctx.scale(1,.81);ctx.translate(-x-1,-y-7);
  circle(x+1,y+7,36,contact);
  ctx.restore();

  if(on){
    const supply=ctx.createRadialGradient(x,y,26,x,y,40);
    supply.addColorStop(0,'rgba(248,185,92,.41)');
    supply.addColorStop(.52,'rgba(241,173,77,.16)');
    supply.addColorStop(1,'rgba(241,173,77,0)');
    circle(x,y,40,supply);
  }

  const finish=finishGradient(x,y,30,colors.collar);
  p2.drawHinge(x,y,on?'current':section?'section':locked?'locked':'done');
  p2.drawLatch(x,y,on?'current':section?'section':locked?'locked':'done');
  circle(x,y+2.3,29.1,'#524034','#514031',.9);
  circle(x,y,29.2,finish,'#64503a',.9);
  arc(x,y,28.6,3.55,5.16,locked?'#c2b39a':on?'#ffdfa2':'#f4dcad',.95);
  arc(x,y,28.3,.28,1.88,locked?'#655748':'#846047',.9);
  circle(x,y,24.65,colors.gasket,locked?'#99917b':on?'#f3c67e':'#d8b781',.82);
  const face=section?sectionFinish(x,y):finishGradient(x,y,20,colors.face);
  circle(x,y,22.1,face,section?'#ad9775':locked?'#a2977d':on?'#eabd7d':'#b19669',.88);
  arc(x,y,21.3,3.52,5.05,locked?'rgba(224,214,189,.34)':on?'rgba(249,201,135,.65)':'#fff1cf',.68);

  p2.drawRivets(x,y,on?'current':section?'section':locked?'locked':'done');
  if(section)p2.drawCheckpointKey(x,y);
  if(on){
    p2.drawCurrentLatch(x,y);
    
    continueTag(x,y,actionLabel,false);
  }else if(locked){
    if(paintStatus)hangingLock(x+23,y+22);
  }else{
    if(paintStatus)statusLatch(x+22.7,y+20.1);
  }


}
function label(node,x,y){
const on=node.state==='current',key=on?'current':node.state==='locked_checkpoint'?'section':node.state==='locked'?'locked':'done';
numberOnHatch(String(node.number),x,y,node.number>=100?21:on?26:24,hatch[key]);
if(on)text(node.actionLabel,x,y+40.4,11.8,'#4d3526',650,true);
}
return {paint,label};
}

module.exports={createPackingRouteBadges};
