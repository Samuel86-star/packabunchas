// Editable geometry and shared UI placeholders recovered from the approved legacy Canvas.
// No concept/background screenshot pixels are loaded by this preview.
import {createPackingRenderer} from '../../../art/ui/route/packing/source.mjs';
const params = new URLSearchParams(location.search);
const width = Number(params.get('width')) === 390 ? 390 : 320;
const height = width === 390 ? 844 : 568;
const route='packing', stationName='船舱拼装';
const total=params.get('count')==='124'?124:24;
const current=total-6;
const sectionNode=total===124?120:20;
const dpr = 2;
const screen = document.querySelector('canvas');
screen.width = width * dpr;
screen.height = height * dpr;
screen.style.width = width + 'px';
screen.style.height = height + 'px';
const ctx = screen.getContext('2d', {alpha:false});
ctx.scale(dpr,dpr);
ctx.imageSmoothingQuality = 'high';

function load(src) {
  return new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
const storybook=new FontFace('Packing Storybook','url(../../../assets/fonts/storybook-display.ttf)');
document.fonts.add(await storybook.load());
const manifest = await fetch('../../../art/backgrounds/route/packing/recompose-layers.json').then(r=>{if(!r.ok)throw Error('P1 production manifest unavailable');return r.json();});
const layers = await Promise.all(manifest.layers.map(async item => ({...item,image:await load('../../../'+item.export_file)})));
const [backIcon,settingsIcon]=await Promise.all([
  '../../../art/ui/route/starport/back.png',
  '../../../art/ui/home/lobby-plaques/settings.png',
].map(load));
const p2=createPackingRenderer(ctx);
const stage=params.get('stage')||'full';
const actionLabel=params.get('action')==='depart'?'出发':'继续';
const sharedPlaceholder=['four-state badge base','green-gold check','padlock','action tag','back/settings navigation','host capsule'];
const artPhase=-0.315365;
const map = {x:0,y:0,w:width,h:height};
const focusY = Math.round(height*.57);
const tileHeight = 1731.5 * width / 720;
// Preserve the approved node geometry; scene tiling itself never rounds its period.
const pitch = Math.round(1847*width/768)*.12;
const padding = tileHeight * .12;
const mapLength = padding*2+(total-1)*pitch;
const maxOffset = Math.ceil(mapLength-map.h);
let offset = 0, modal = null, viewed = null, lastAction = null;
let hits = [], press = null;
const motionEnabled=false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
let motionTime=0, manualTime=false, cueSince=0;
const cueDelay=430,cueDuration=1140,cueCycle=7200;
const navShadeBottom=112;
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
function text(value,x,y,size,color='#352419',weight=400,serif=false){
  ctx.font=weight+' '+size+'px '+(serif?'"Songti SC",serif':'"PingFang SC","Hiragino Sans GB",sans-serif');
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,x,y);
}
function rectHit(id,x,y,w,h,action){
  hits.push({id,x,y,w,h,action});
}
function navShade(){
  const shade=ctx.createLinearGradient(0,0,0,navShadeBottom);
  shade.addColorStop(0,'rgba(17,30,31,1)');
  shade.addColorStop(.60,'rgba(17,30,31,1)');
  shade.addColorStop(.79,'rgba(17,30,31,.35)');
  shade.addColorStop(1,'rgba(16,29,30,0)');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,width,navShadeBottom);
}
function check(x,y,color){
  line([[x-4,y],[x-1,y+3],[x+4,y-3]],color,1.8);
}
const navY=49, keySize=37;
const backX=38, settingsX=88;
const capsuleX=width-97, capsuleW=88;
// The visible edge of the settings frame is at x=80 in the 82 px icon.
const settingsInkRight=settingsX+keySize*(80/82-.5);
const capsuleInkLeft=capsuleX-.5;
const titleCenter=(settingsInkRight+capsuleInkLeft)/2;
function stationTitle(){
  ctx.save();
  ctx.font='700 15.7px "Songti SC",serif';
  ctx.textAlign='left';
  ctx.textBaseline='alphabetic';
  const ink=ctx.measureText(stationName);
  const baseline=navY+(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2;
  const glyphs=Array.from(stationName),tracking=1.35;
  const metrics=glyphs.map(c=>ctx.measureText(c));
  const last=metrics.at(-1);
  const lastOffset=metrics.slice(0,-1).reduce((x,m)=>x+m.width+tracking,0);
  const inkCenter=(lastOffset+last.actualBoundingBoxRight-metrics[0].actualBoundingBoxLeft)/2;
  let gx=titleCenter-inkCenter;
  ctx.shadowColor='rgba(7,16,17,.69)';
  ctx.shadowBlur=2.1*dpr;
  ctx.shadowOffsetY=.75*dpr;
  ctx.fillStyle='#f2e7cc';
  ctx.strokeStyle='#e7d9b7';
  ctx.lineWidth=.42;
  ctx.lineJoin='round';
  for(let i=0;i<glyphs.length;i++){
    ctx.strokeText(glyphs[i],gx,baseline);
    ctx.fillText(glyphs[i],gx,baseline);
    gx+=metrics[i].width+tracking;
  }
  ctx.restore();
}
function nav(){
  ctx.drawImage(backIcon,backX-keySize/2,navY-keySize/2,keySize,keySize);
  ctx.drawImage(settingsIcon,settingsX-keySize/2,navY-keySize/2,keySize,keySize);
  box(capsuleX,navY-15,capsuleW,30,15,'#203943','#83938d');
  for(const x of [width-79,width-72,width-65])circle(x,navY,1,'#ecd8ad');
  line([[width-54,navY-8],[width-54,navY+8]],'#75857e');
  circle(width-32,navY,4,null,'#ecd8ad');

  stationTitle();
}
function point(n){return padding+(total-n)*pitch;}
function trackX(y){return map.x+map.w*(.50+.075*Math.cos(Math.PI*(y-point(current))/pitch));}
function frameY(y){return map.y+y-offset;}
function status(n){return n>current?'锁定':n===current?actionLabel:'已通关';}
function setOffset(y){
  const next=Math.max(0,Math.min(maxOffset,y));
  if(Math.abs(next-offset)>.02)cueSince=motionTime;
  offset=next;
  render();
}
function focus(n){
  setOffset(point(n)-focusY);
}
function showLevel(n){
  if(n>current)return;
  viewed=n; modal='level'; render();
}
function setModal(name){
  if(modal && !name)cueSince=motionTime;
  modal=name;
  render();
}
function cueProgress(){
  const y=frameY(point(current));
  if(!motionEnabled||modal||press?.drag||y<navShadeBottom+32||y>height-55)return null;
  const elapsed=Math.max(0,motionTime-cueSince)%cueCycle;
  const progress=(elapsed-cueDelay)/cueDuration;
  return progress>0&&progress<1?progress:null;
}
function drawCurrentCue(x,y){
  const t=cueProgress();
  if(t===null)return;
  const opacity=Math.sin(Math.PI*t);
  const head=-Math.PI/2+2*Math.PI*t*t*(3-2*t);
  const tail=1.24, radius=27.6;
  ctx.save();
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.arc(x,y,radius,head-tail*.57,head);
  ctx.lineWidth=4.5;
  ctx.strokeStyle='rgba(224,144,57,'+(.39*opacity)+')';
  ctx.stroke();
  for(let i=0;i<12;i++){
    const ratio=(i+1)/12;
    ctx.beginPath();
    ctx.arc(x,y,radius,head-tail+tail*i/12,head-tail+tail*ratio+.015);
    ctx.lineWidth=2.2;
    ctx.strokeStyle='rgba(255,231,169,'+(.94*opacity*ratio*ratio)+')';
    ctx.stroke();
  }
  ctx.restore();
}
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
  ctx.font=size+'px "Packing Storybook"';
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

function continueTag(x,y){
  const bronze=finishGradient(x,y+37,14,['#e3c18b','#b98c56','#775034']);
  box(x-28,y+32,56,18,3.5,bronze,'#6a4932',.9);
  box(x-22.5,y+34,45,13.5,2.4,'#ead3a4','#a67b4d',.7);
  fastener(x-24.5,y+40.2,false);
  fastener(x+24.5,y+40.2,false);
  text(actionLabel,x,y+40.4,11.8,'#4d3526',650,true);
}

function node(n){
  const on=n===current, locked=n>current;
  const x=trackX(point(n)),y=frameY(point(n));
  const section=locked&&n===sectionNode;
  const colors=hatch[on?'current':section?'section':locked?'locked':'done'];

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
    drawCurrentCue(x,y);
    continueTag(x,y);
  }else if(locked){
    hangingLock(x+23,y+22);
  }else{
    statusLatch(x+22.7,y+20.1);
  }
  numberOnHatch(String(n),x,y,n>=100?21:on?26:24,colors);

  if(!locked && y-26>=navShadeBottom && y+26<=height){
    rectHit('level-'+n,x-26,y-26,52,52,()=>showLevel(n));
  }
}

function assemblyGuide(n){
  const top=point(n),bottom=point(n-1);
  const y0=frameY(top),y1=frameY(bottom);
  const x0=trackX(top),x1=trackX(bottom);
  const reached=n<=current,powered=n===current;
  p2.drawRail(x0,y0,x1,y1,reached);
  const slope=1.5*(x1-x0)/(.765*(y1-y0));
  p2.drawJoint((x0+x1)/2,(y0+y1)/2,slope,reached,powered);
}
function visibleLayer(layer){
  if(stage==='empty'||stage==='scene')return layer.group==='scene';
  if(stage==='lights-off'&&layer.group==='light')return false;
  if(stage==='hatch-off'&&layer.key==='rocket_panel')return false;
  if(stage==='ramp-off'&&(layer.group==='ramp'||layer.key==='occluder_ramp'))return false;
  if(stage==='frame-off'&&(layer.group==='frame'||layer.key==='occluder_hatch_frame'))return false;
  return true;
}
function drawScene(){
  const paintOffset=offset+artPhase*tileHeight;
  const first=Math.floor(paintOffset/tileHeight);
  for(let i=first;i*tileHeight<paintOffset+map.h;i++){
    const tileY=map.y+i*tileHeight-paintOffset;
    const edge0=Math.round(tileY*dpr)/dpr;
    const edge1=Math.round((tileY+tileHeight)*dpr)/dpr;
    for(const layer of [...layers].sort((a,b)=>a.z_order-b.z_order)){
      if(!visibleLayer(layer))continue;
      const [x,y,w,h]=layer.recompose_rect_px;
      if(layer.key==='scene_tile')ctx.drawImage(layer.image,0,edge0,width,edge1-edge0);
      else ctx.drawImage(layer.image,x*width/1440,tileY+y*width/1440,w*width/1440,h*width/1440);
    }
  }
}
function mapBody(){
  drawScene();
  if(stage==='scene'||stage==='empty')return;
  const firstLevel=Math.min(total,Math.floor(total+(padding-offset+76)/pitch));
  const lastLevel=Math.max(1,Math.ceil(total+(padding-offset-height-76)/pitch));
  for(let n=firstLevel;n>Math.max(1,lastLevel-1);n--)assemblyGuide(n);
  for(let n=lastLevel;n<=firstLevel;n++)node(n);
  navShade();
}
function modalButton(id,label,x,y,w,h,action,primary=false){
  box(x,y,w,h,10,primary?'#854632':'#ead7b3',primary?'#643623':'#a78459');
  text(label,x+w/2,y+h/2,15,primary?'#fff1d5':'#4c3528',650);
  rectHit(id,x,y,w,h,action);
}
function modalBase(title,h){
  hits=[];
  ctx.fillStyle='rgba(16,26,25,.63)';ctx.fillRect(0,0,width,height);
  const x=(width-284)/2,y=(height-h)/2;
  box(x,y+4,284,h,15,'#222c27');
  box(x,y,284,h,15,'#f0dfbc','#ac865d');
  box(x+5,y+5,274,h-10,12,null,'#d6b88f');
  text(title,width/2,y+36,22,'#402c20',700,true);
  circle(x+255,y+34,22,'#e5d0a9');
  line([[x+251,y+30],[x+259,y+38]],'#4f3526',1.3);
  line([[x+259,y+30],[x+251,y+38]],'#4f3526',1.3);
  rectHit('close',x+233,y+12,44,44,()=>setModal(null));
  return [x,y];
}
function levelPanel(){
  const [x,y]=modalBase('第 '+viewed+' 关',206);
  text(status(viewed),width/2,y+90,15,'#5b402e',500);
  const action = viewed===current?actionLabel:'重玩';
  modalButton('confirm-level',action,x+58,y+133,168,44,()=>{
    lastAction={level:viewed,action};setModal(null);
  },true);
}
function render(){
  hits=[];
  ctx.fillStyle='#283636';ctx.fillRect(0,0,width,height);
  mapBody();if(stage!=='scene'&&stage!=='empty')nav();
  if(modal==='level')levelPanel();
}
function coords(event){
  const r=screen.getBoundingClientRect();
  return [event.clientX-r.left,event.clientY-r.top];
}
function contains(x,y,r){
  return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
}
screen.addEventListener('pointerdown',event=>{
  const [x,y]=coords(event);
  press={id:event.pointerId,y,offset,drag:false,inMap:!modal&&contains(x,y,map)};
  screen.setPointerCapture(event.pointerId);
});
screen.addEventListener('pointermove',event=>{
  if(!press?.inMap || press.id!==event.pointerId)return;
  const [,y]=coords(event);
  if(Math.abs(y-press.y)>5)press.drag=true;
  if(press.drag)setOffset(press.offset+press.y-y);
});
screen.addEventListener('pointerup',event=>{
  if(!press || press.id!==event.pointerId)return;
  const [x,y]=coords(event);
  const item=press.drag?null:hits.findLast(hit=>contains(x,y,hit));
  press=null;item?.action();
});
screen.addEventListener('pointercancel',()=>{press=null;});
screen.addEventListener('wheel',event=>{
  if(modal||!contains(...coords(event),map))return;
  event.preventDefault();
  setOffset(offset+event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?map.h:1));
},{passive:false});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&modal)setModal(null);
  if(!modal&&['ArrowDown','ArrowUp'].includes(event.key)){
    event.preventDefault();setOffset(offset+(event.key==='ArrowDown'?pitch:-pitch));
  }
});
window.render_game_to_text=()=>JSON.stringify({
  route,stationName,stage,actionLabel,sharedPlaceholder,
  productionLayers:layers.filter(visibleLayer).map(({key,export_file,recompose_rect_px,z_order,group})=>({key,export_file,recompose_rect_px,z_order,group})),
  viewport:{width,height}, total,current,offset,tileHeight,pitch,
  navigation:{
    backY:navY,settingsY:navY,capsuleY:navY,titleY:navY,titleCenter,settingsInkRight,capsuleInkLeft,capsuleX,
  },
  centerWorld:(offset+focusY)/tileHeight, focusY, scene:{...map}, maxOffset, modal, lastAction, backgroundPhase:artPhase, stageLane:{left:width*.28,right:width*.72},
  currentCue:cueProgress(),faceLoaded:storybook.status==='loaded',navShadeBottom,
  badgeExtent:34,sectionNode,
  seams:[1,2,3].map(n=>({n,y:frameY((n-artPhase)*tileHeight)})).filter(seam=>seam.y>=map.y&&seam.y<=map.y+map.h),
  visible:Array.from({length:total},(_,i)=>i+1).filter(n=>frameY(point(n))>=map.y&&frameY(point(n))<=map.y+map.h)
    .map(n=>({n,status:status(n),x:trackX(point(n)),y:frameY(point(n))})),
  hits:hits.map(({id,x,y,w,h})=>({id,x,y,w,h})),
});
window.advanceTime=()=>render();
window.preview={
  moveCenter(world){modal=null;setOffset(world*tileHeight-focusY);},
  focus(n){modal=null;focus(n);},
  setTime(ms){manualTime=true;motionTime=ms;render();},
  center(n){return point(n)/tileHeight;},
};
focus(current);
let lastPaint=0;
const readyAt=performance.now();
function animate(now){
  if(manualTime || !motionEnabled)return;
  if(now-lastPaint>=32){lastPaint=now;motionTime=now-readyAt;render();}
  requestAnimationFrame(animate);
}
if(motionEnabled)requestAnimationFrame(animate);
