/** Editable P2 production drawing source. No image sampling or screenshot pixels.
 * Drawing units = approved viewport CSS px. Export canvas scales 2×.
 * Badge size stays fixed across viewports; route endpoints adapt independently.
 * Caller owns context transform. All public functions restore context state.
 */
export const SOURCE_PIXEL_SCALE = 2;
export function createPackingRenderer(ctx) {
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

function sectionMarks(x,y){
  for(const pole of [-Math.PI/2,Math.PI/2]){
    for(const offset of [-.55,-.38,-.22,0,.22,.38,.55]){
      const theta=pole+offset;
      const short=offset!==0;
      const inner=short?26.1:25.7;
      const outer=short?27.25:27.7;
      const c=Math.cos(theta),s=Math.sin(theta);
      line([[x+c*inner,y+s*inner],[x+c*outer,y+s*outer]],short?'#d1b682':'#edce97',short?.58:.78);
    }
  }
  const keyY=y-27.15;
  const brass=finishGradient(x,keyY,4,['#dfc494','#ac8a55','#795c37']);
  box(x-3.85,keyY-2.75,7.7,5.5,1.18,brass,'#6e5537',.63);
  line([[x-2.6,keyY-1.8],[x+2.6,keyY-1.8]],'#e4c38c',.53);
  box(x-1.27,keyY-.7,2.54,1.7,.45,'#516061','#8f744e',.44);
}

function guideStroke(path,color,weight){
  ctx.strokeStyle=color;
  ctx.lineWidth=weight;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.stroke(path);
}

function guidePath(x0,y0,x1,y1,dx=0,dy=0){
  const rise=(y1-y0)*.49;
  const path=new Path2D();
  path.moveTo(x0+dx,y0+dy);
  path.bezierCurveTo(x0+dx,y0+rise+dy,x1+dx,y1-rise+dy,x1+dx,y1+dy);
  return path;
}

function joiningShoe(x,y,slope,reached,powered){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-Math.atan(slope));
  ctx.globalAlpha=reached?.94:.82;
  box(-10.1,-4.2,20.2,8.4,1.75,reached?'#8d6a49':'#65615a','#514439',.88);
  box(-9.4,-3.55,18.8,4.1,1.05,reached?'#b58e62':'#7c7770');
  line([[-7.7,-3],[7.7,-3]],reached?'#e2bb87':'#a19b8c',.77);
  fastener(-6.9,.4,!reached);
  fastener(6.9,.4,!reached);
  box(-2.3,-.8,4.6,2.8,.65,reached?'#704c34':'#48443f');
  if(reached){
    box(-1.64,-.36,3.28,1.58,.55,powered?'#f5d4a0':'#d6a46a');
  }
  ctx.restore();
}
function stateFinish(x,y,state){return finishGradient(x,y,30,hatch[state].collar);}
function drawHinge(x,y,state='done'){
 const locked=state==='locked'||state==='section', finish=stateFinish(x,y,state);
 for(const side of [-1,1]){
  const cap=y+side*28;
  box(x-8.3,cap-3.8,16.6,7.6,1.7,finish,'#635039',.88);
  line([[x-6,cap-1.65],[x+6,cap-1.65]],locked?'#ada088':'#e4c68f',.7);
 }
}
function drawLatch(x,y,state='done'){
 const locked=state==='locked'||state==='section', finish=stateFinish(x,y,state);
 const steel=locked?'#746552':'#916641';
 for(const side of [-1,1]){
  const edge=x+side*28.6;
  box(edge-4.6,y-8.8,9.2,17.6,2.5,steel,'#4f3829',1);
  box(edge-3.2,y-7.3,6.4,14.2,1.25,finish);
  box(edge-1.25,y-4.7,2.5,9.4,1.05,locked?'#554a3c':'#60492f');
  line([[edge-1.55,y-4.1],[edge-1.55,y+3.7]],locked?'#a0917c':'#c5a070',.62);
 }
}
function drawCurrentLatch(x,y){
 for(const sign of [-1,1]){
  const latchX=x+sign*30.9;
  box(latchX-1.05,y-3.1,2.1,6.2,.8,'#eab96c','#7a522d',.56);
  line([[latchX-.22,y-1.8],[latchX-.22,y+1.3]],'#ffe7a2',.65);
 }
}
function drawRivet(x,y,state='done'){fastener(x,y,state==='locked'||state==='section');}
function drawRivets(x,y,state='done'){
 for(const angle of [Math.PI*.25,Math.PI*.75,Math.PI*1.25,Math.PI*1.75])
  drawRivet(x+26.45*Math.cos(angle),y+26.45*Math.sin(angle),state);
}
function drawRail(x0,y0,x1,y1,reached){
 const bed=guidePath(x0,y0,x1,y1);
 guideStroke(guidePath(x0,y0,x1,y1,0,1),'rgba(68,48,37,.52)',17.1);
 guideStroke(bed,reached?'#af825a':'#746e66',15.2);
 guideStroke(bed,reached?'#876145':'#605b55',11.1);
 guideStroke(bed,reached?'#674937':'#494641',5.55);
 const glint=ctx.createLinearGradient(x0,y0,x1,y1);
 for(const [at,color] of [[0,'#d6ac77'],[.34,'#f0ca8f'],[.61,'#dcb17b'],[.82,'#ebc58c'],[1,'#d6aa74']])glint.addColorStop(at,color);
 for(const sign of [-1,1]){
  guideStroke(guidePath(x0,y0,x1,y1,sign*4.65),reached?'#c29764':'#74726b',2.4);
  guideStroke(guidePath(x0,y0,x1,y1,sign*4.65-.42,0),reached?glint:'#918b80',.72);
 }
}
const protect=fn=>(...args)=>{ctx.save();ctx.lineCap='round';ctx.lineJoin='round';try{return fn(...args);}finally{ctx.restore();}};
return Object.fromEntries(Object.entries({drawHinge,drawLatch,drawCurrentLatch,drawRivet,drawRivets,
 drawCheckpointKey:sectionMarks,drawRail,drawJoint:joiningShoe}).map(([k,v])=>[k,protect(v)]));
}
