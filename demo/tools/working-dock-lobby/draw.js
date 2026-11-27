import {ART_WIDTH as W, ART_HEIGHT as H} from './motion.js';

const asset = name => new URL(`../../../assets/art/journal-source/home/handmade/working-dock/${name}`, import.meta.url);
const polygon = points => {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
};
const PLATES = {
  signal: polygon([[108,321],[128,299],[348,297],[373,317],[375,454],[359,476],[128,476],[108,456]]),
  chart: polygon([[579,348],[614,322],[840,318],[866,340],[874,467],[853,496],[613,501],[582,479]]),
  bridge: polygon([[639,625],[658,605],[896,602],[920,623],[924,762],[908,786],[660,791],[640,777]]),
  packing: polygon([[87,1094],[112,1074],[453,1062],[483,1077],[500,1106],[497,1235],[474,1266],[114,1276],[86,1257],[79,1225]]),
  convoy: polygon([[546,1221],[565,1207],[872,1200],[895,1217],[901,1359],[881,1384],[566,1390],[544,1376],[539,1352]]),
};
const BOUNDS = {
  signal:[104,295,273,181], chart:[574,318,300,185], bridge:[637,602,289,192],
  packing:[77,1060,424,217], convoy:[536,1200,367,192],
};

// Only the exposed copper collar and its steel socket can redraw during a turn.
// The service hatch, hull and the visible gap between them are part of the still.
const WRIST = polygon([[395,857],[405,851],[412,847],[416,842],[429,834],
  [446,828],[460,822],[468,818],[472,827],[461,835],[447,842],
  [429,849],[422,854],[415,856],[406,861],[399,864],[395,864]]);
const WRIST_PIVOT = [469,822];

function turnWrist(ctx, source, amount) {
  if (!amount) return;
  ctx.save();
  ctx.clip(WRIST);
  const [x,y]=WRIST_PIVOT;
  ctx.translate(x,y);
  ctx.rotate(.081*amount);
  ctx.translate(-x,-y);
  ctx.drawImage(source,384,807,102,72,384,807,102,72);
  ctx.restore();
}

function surface(width, height) {
  return Object.assign(document.createElement('canvas'), {width, height});
}

async function loadImage(name) {
  const image = new Image();
  image.src = asset(name).href;
  await image.decode();
  return image;
}

// Sampling a tapered source patch keeps the pivot and the surrounding painting fixed.
function patchRig(source, [x,y,w,h], displacement) {
  const patch = surface(w,h);
  const ctx = patch.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
  const pixels = ctx.getImageData(0,0,w,h).data;
  const offsets = [];
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
    const edge = Math.min(1, i/8, j/8, (w-1-i)/8, (h-1-j)/8);
    const [dx,dy] = displacement(x+i,y+j);
    offsets.push(dx*edge,dy*edge);
  }
  const frames = new Map();
  return (draw, amount) => {
    const key = Math.round(amount*30);
    if (!key) return;
    if (!frames.has(key)) {
      const frame = surface(w,h);
      const brush = frame.getContext('2d');
      const out = brush.createImageData(w,h);
      for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
        const n = j*w+i;
        const u = Math.max(0,Math.min(w-1.01,i-offsets[n*2]*key/30));
        const v = Math.max(0,Math.min(h-1.01,j-offsets[n*2+1]*key/30));
        const a = Math.floor(u), b = Math.floor(v), fx = u-a, fy = v-b;
        for (let channel=0;channel<4;channel++) {
          const p = (b*w+a)*4+channel;
          out.data[n*4+channel] = (pixels[p]*(1-fx)+pixels[p+4]*fx)*(1-fy) +
            (pixels[p+w*4]*(1-fx)+pixels[p+w*4+4]*fx)*fy;
        }
      }
      brush.putImageData(out,0,0);
      frames.set(key,frame);
    }
    draw.drawImage(frames.get(key),x,y);
  };
}

function color(ctx, points, fill, outline) {
  const path = polygon(points);
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.7;
    ctx.stroke(path);
  }
}

function ellipse(ctx,x,y,rx,ry,fill) {
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);
  ctx.fillStyle=fill;
  ctx.fill();
}

const SKY = polygon([[399,0],[788,0],[735,45],[688,100],[657,154],
  [663,192],[680,237],[694,270],[623,279],[554,292],[490,288],
  [421,284],[353,285],[378,224],[417,158],[436,108],[423,58]]);
SKY.addPath(polygon([[241,0],[338,0],[377,43],[396,93],[386,128],[344,205],
  [325,238],[258,234],[246,197],[214,164],[159,155],[174,107],[196,58]]));

const random = n => ((Math.sin(n*78.233+4.93)*43758.5453)%1+1)%1;
const travellingStars = Array.from({length:65},(_,i)=>({
  dx:(random(i*4)*2-1)*440,
  dy:(random(i*4+1)*2-1)*245,
  phase:random(i*4+2),
  near:random(i*4+3)>.72,
}));

function drawNearPass(ctx, idle) {
  if(idle===null||idle<.42)return;
  const seconds=(idle-.42)%10.8;
  if(seconds>=2.15)return;
  const p=seconds/2.15;
  const distance=p*(.73+.27*p);
  const x=500+258*distance, y=151-93*distance;
  const length=18+24*p;
  const opacity=.88*Math.min(1,p*5,(1-p)*5);
  const trail=ctx.createLinearGradient(x-length,y+length*.36,x,y);
  trail.addColorStop(0,'#adbad800');
  trail.addColorStop(.7,`rgba(208,222,250,${opacity*.48})`);
  trail.addColorStop(1,`rgba(246,236,217,${opacity})`);
  ctx.strokeStyle=trail;
  ctx.lineCap='round';
  ctx.lineWidth=3.1;
  ctx.beginPath();
  ctx.moveTo(x-length,y+length*.36);
  ctx.lineTo(x,y);
  ctx.stroke();
  ellipse(ctx,x,y,2.7,2.15,`rgba(255,245,222,${opacity})`);
}

function drawExterior(ctx, time, idle) {
  if(time===null)return;
  ctx.save();
  ctx.clip(SKY);
  // The painted starfield is the far layer. Faster nearby points diverge
  // around a shared heading, while the dock and hull use the same geometry.
  const drift=(time*.037)%1;
  const haze=ctx.createRadialGradient(353+291*drift,129,0,353+291*drift,129,171);
  haze.addColorStop(0,`rgba(124,142,192,${.11*Math.sin(Math.PI*drift)})`);
  haze.addColorStop(1,'#6d96bd00');
  ctx.fillStyle=haze;
  ctx.fillRect(145,0,605,298);
  const centerX=488, centerY=130;
  for(const star of travellingStars){
    const z=(star.phase+time*(star.near?.092:.035))%1;
    const depth=.24+1.22*z*z;
    const x=centerX+star.dx*depth;
    const y=centerY+star.dy*depth;
    const fade=Math.min(1,z*5,(1-z)*6);
    if(star.near) {
      const length=.012+.025*z;
      const blue=ctx.createLinearGradient(x-star.dx*length,y-star.dy*length,x,y);
      blue.addColorStop(0,'#97b7e500');
      blue.addColorStop(1,`rgba(209,219,249,${fade*(.48+.32*z)})`);
      ctx.strokeStyle=blue;
      ctx.lineWidth=1+1.6*z;
      ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(x-star.dx*length,y-star.dy*length);
      ctx.lineTo(x,y);
      ctx.stroke();
    }
    ellipse(ctx,x,y,(star.near?1.35:.72)+z*.55,(star.near?1.35:.72)+z*.55,
      `rgba(240,235,219,${fade*(star.near?.82:.53)})`);
  }
  drawNearPass(ctx,idle);
  ctx.restore();
}

const WATER = polygon([[729,941],[788,953],[833,975],[858,1003],[849,1047],
  [828,1082],[802,1112],[766,1139],[741,1158],[710,1168],[699,1182],
  [624,1193],[551,1197],[515,1205],[514,1194],[551,1182],[597,1169],
  [670,1149],[716,1128],[747,1101],[767,1070],[782,1037],[785,1009],
  [772,987],[754,974],[728,963]]);
const REFLECTIONS = [
  [785,973,38],[815,990,35],[826,1009,37],[820,1034,34],[807,1055,44],
  [796,1076,43],[783,1097,41],[765,1119,56],[740,1140,43],[718,1158,37],
  [659,1174,70],[608,1184,73],[554,1192,50],
];
const POOL_SHORE = new Path2D();
POOL_SHORE.moveTo(0,1602);
POOL_SHORE.bezierCurveTo(122,1517,265,1453,446,1408);
POOL_SHORE.bezierCurveTo(449,1451,454,1477,486,1497);
POOL_SHORE.bezierCurveTo(553,1540,681,1576,799,1592);
POOL_SHORE.bezierCurveTo(799,1610,806,1623,831,1628);
POOL_SHORE.bezierCurveTo(864,1636,910,1641,925,1624);
POOL_SHORE.lineTo(941,1623);
const POOL = new Path2D(POOL_SHORE);
POOL.lineTo(941,H);
POOL.lineTo(0,H);
POOL.closePath();

const POOL_RIPPLES = [
  [432,1435,34],[404,1455,58],[466,1471,39],[371,1478,61],
  [307,1505,71],[435,1510,82],[534,1529,54],[230,1540,84],
  [370,1542,104],[485,1558,124],[632,1571,107],[170,1581,117],
  [287,1591,115],[421,1602,97],[569,1612,144],[741,1619,112],
  [93,1622,133],[202,1641,144],[376,1642,158],[704,1645,154],[851,1654,127],
];
const CULVERT = new Path2D();
CULVERT.moveTo(384,1431);
CULVERT.lineTo(388,1411);
CULVERT.bezierCurveTo(396,1392,422,1381,441,1383);
CULVERT.quadraticCurveTo(452,1385,455,1409);
CULVERT.lineTo(447,1428);
CULVERT.closePath();

const BANKS = [
  [[0,1602],[85,1547],[170,1502],[251,1468],[329,1439],[389,1421],[446,1408]],
  [[450,1444],[470,1484],[508,1510],[571,1540],[642,1564],[724,1581],
    [790,1592],[826,1627],[884,1634],[925,1624],[941,1623]],
];
const MIRROR_TOP=1398;

function makeBankReflection(source) {
  const height=H-MIRROR_TOP;
  const layer=surface(W,height);
  const brush=layer.getContext('2d',{willReadFrequently:true});
  const paint=surface(W,H);
  const reader=paint.getContext('2d',{willReadFrequently:true});
  reader.drawImage(source,0,0);
  const pixels=reader.getImageData(0,0,W,H).data;
  const reflection=brush.createImageData(W,height);
  for(const bank of BANKS){
    for(let i=1;i<bank.length;i++){
      const [left,y]=bank[i-1], [right,next]=bank[i];
      for(let x=left;x<right;x++){
        const shore=Math.round(y+(next-y)*(x-left)/(right-left));
        const depth=x<450?116:95;
        for(let d=1;d<depth && shore+d<H;d++){
          const sourceX=Math.min(W-1,Math.max(0,Math.round(x+3.4*Math.sin(d*.19+x*.027))));
          const sourceY=shore-Math.round(d*.8);
          const from=(sourceY*W+sourceX)*4;
          const to=((shore+d-MIRROR_TOP)*W+x)*4;
          const broken=.78+.19*Math.sin(d*.32+x*.091)+.11*Math.sin(d*.85+x*.013);
          reflection.data[to]=pixels[from]*.62+7;
          reflection.data[to+1]=pixels[from+1]*.69+19;
          reflection.data[to+2]=pixels[from+2]*.73+29;
          reflection.data[to+3]=155*Math.pow(1-d/depth,1.55)*broken;
        }
      }
    }
  }
  brush.putImageData(reflection,0,0);
  return layer;
}

function reflectBank(ctx, image, time) {
  const t=time??0;
  for(let y=0;y<image.height;y+=3){
    const height=Math.min(3,image.height-y);
    const offset=(1+Math.min(3,y/85)) *
      (Math.sin(y*.123+t*.85)+.41*Math.sin(y*.294-t*.61));
    ctx.drawImage(image,0,y,W,height,offset,MIRROR_TOP+y,W,height);
  }
}

function drawCulvert(ctx,time) {
  ctx.save();
  ctx.clip(CULVERT);
  const opening=ctx.createLinearGradient(0,1383,9,1434);
  opening.addColorStop(0,'#131e27');
  opening.addColorStop(.59,'#121e29');
  opening.addColorStop(1,'#305866');
  ctx.fillStyle=opening;
  ctx.fillRect(381,1381,78,56);
  drawRipples(ctx,time,[[425,1417,34],[430,1427,43]],1);
  ctx.restore();
}

function drawRipples(ctx, time, marks, strength, scale=1) {
  ctx.lineCap='round';
  for(const [i,[x,y,width]] of marks.entries()){
    // The same wave phase travels from the upper channel into the basin.
    const phase=(time??0)*1.14-y*.035+(i%3)*.42;
    const cx=x+scale*3.5*Math.sin(phase), cy=y+scale*2.3*Math.sin(phase*.86);
    const length=width*(.9+.13*Math.cos(phase));
    const opacity=strength*(.16+.1*Math.sin(phase+.4));
    const highlight=ctx.createLinearGradient(cx-length/2,0,cx+length/2,0);
    highlight.addColorStop(0,'#91bcc700');
    highlight.addColorStop(.5,i%5===2?`rgba(223,178,117,${opacity})`:`rgba(125,184,199,${opacity})`);
    highlight.addColorStop(1,'#91bcc700');
    ctx.strokeStyle=highlight;
    ctx.lineWidth=scale*(2.4+(i%3)*.55);
    ctx.beginPath();
    ctx.moveTo(cx-length/2,cy+2);
    ctx.quadraticCurveTo(cx,cy-scale*4.3,cx+length/2,cy+1);
    ctx.stroke();
  }
}

function drawBasinCurrent(ctx, idle) {
  if(idle===null)return;
  const appear=Math.min(1,idle/.65);
  for(const [offset,shift] of [[.22,-41],[.63,63]]){
    const p=(idle/5.6+offset)%1;
    const y=1431+222*p;
    const center=432+shift*p;
    const spread=66+326*p;
    const opacity=.66*appear*Math.pow(Math.sin(Math.PI*p),.9);
    // A broad reflected light band travels with each crest, softening the
    // broken ripples and giving them a readable footprint on small screens.
    ctx.save();
    ctx.translate(center,y+7);
    ctx.scale(1,.12+.026*p);
    const reflected=ctx.createRadialGradient(0,0,0,0,0,spread);
    reflected.addColorStop(0,`rgba(144,190,192,${opacity*.78})`);
    reflected.addColorStop(.45,`rgba(122,168,177,${opacity*.51})`);
    reflected.addColorStop(1,'#74a0ac00');
    ctx.fillStyle=reflected;
    ctx.fillRect(-spread,-spread,spread*2,spread*2);
    ctx.restore();
    for(const [position,span,weight] of [[-.65,.37,.74],[-.15,.46,1],[.47,.48,.68]]){
      const x=center+spread*position, width=spread*span;
      const crestY=y+9*position*position;
      const gradient=ctx.createLinearGradient(x-width,0,x+width,0);
      gradient.addColorStop(0,'#9ec6cb00');
      gradient.addColorStop(.47,`rgba(174,210,208,${opacity*weight})`);
      gradient.addColorStop(1,'#9ec6cb00');
      ctx.fillStyle=gradient;
      ctx.beginPath();
      ctx.moveTo(x-width,crestY+3);
      ctx.quadraticCurveTo(x,crestY-6,x+width,crestY+2);
      ctx.quadraticCurveTo(x,crestY+6+8*p,x-width,crestY+4);
      ctx.fill();
    }
  }
}

function drawWater(ctx, time, bankReflection, idle) {
  ctx.save();
  ctx.clip(WATER);
  const basin=ctx.createLinearGradient(690,944,751,1176);
  basin.addColorStop(0,'#11334118');
  basin.addColorStop(.55,'#26526338');
  basin.addColorStop(1,'#3b6c772b');
  ctx.fillStyle=basin;
  ctx.fillRect(489,930,385,290);
  drawRipples(ctx,time,REFLECTIONS,1);
  ctx.restore();
  drawCulvert(ctx,time);
  ctx.save();
  ctx.clip(POOL);
  const depth=ctx.createLinearGradient(0,1403,0,H);
  depth.addColorStop(0,'#244655ed');
  depth.addColorStop(.29,'#244752ed');
  depth.addColorStop(.63,'#1b3948ed');
  depth.addColorStop(1,'#132735');
  ctx.fillStyle=depth;
  ctx.fillRect(0,1399,W,H-1399);
  const lamplight=ctx.createRadialGradient(404,1461,0,404,1461,135);
  lamplight.addColorStop(0,'#af8e5934');
  lamplight.addColorStop(.48,'#8e82742a');
  lamplight.addColorStop(1,'#8e827400');
  ctx.fillStyle=lamplight;
  ctx.fillRect(0,1400,W,H-1400);
  const current=ctx.createRadialGradient(383,1482,4,383,1482,267);
  current.addColorStop(0,'#6d98a33e');
  current.addColorStop(.44,'#61909e26');
  current.addColorStop(1,'#669caf00');
  ctx.fillStyle=current;
  ctx.fillRect(0,1400,W,H-1400);
  reflectBank(ctx,bankReflection,time);
  ctx.lineJoin='round';
  ctx.lineWidth=17;
  ctx.strokeStyle='#0b1c285f';
  ctx.stroke(POOL_SHORE);
  drawRipples(ctx,time,POOL_RIPPLES,1.18,1.35);
  drawBasinCurrent(ctx,idle);
  ctx.restore();
}

export function createDockWaterLayer(source) {
  const reflection=makeBankReflection(source);
  return (ctx,time=null,idle=null)=>drawWater(ctx,time,reflection,idle);
}

function drawPlateLight(ctx, focus, time, motion, pressed, amount) {
  const id=pressed&&Object.hasOwn(PLATES,pressed)?pressed:focus;
  const [x,y,w,h]=BOUNDS[id];
  const phase=.34+motion*(.09+.35*Math.sin((time??0)*.72));
  const strength=.54+motion*.15*Math.cos((time??0)*.76)+.27*amount;
  const edge=ctx.createLinearGradient(x-w*.05,y,x+w*.94,y+h*.86);
  edge.addColorStop(0,'#be6f370d');
  edge.addColorStop(Math.max(.03,phase-.24),`rgba(237,176,102,${strength*.17})`);
  edge.addColorStop(phase,`rgba(255,216,156,${strength*.9})`);
  edge.addColorStop(Math.min(.97,phase+.24),`rgba(222,155,88,${strength*.17})`);
  edge.addColorStop(1,'#b8784209');
  ctx.save();
  ctx.clip(PLATES[id]);
  ctx.strokeStyle=edge;
  ctx.lineJoin='round';
  ctx.lineWidth=17;
  ctx.globalAlpha=.46;
  ctx.stroke(PLATES[id]);
  ctx.lineWidth=7;
  ctx.globalAlpha=.91;
  ctx.stroke(PLATES[id]);
  ctx.restore();
}

function box(ctx,x,y,w,h,r,fill,edge) {
  const p=new Path2D();
  p.roundRect(x,y,w,h,r);
  ctx.fillStyle=fill;
  ctx.fill(p);
  if (edge) {
    ctx.strokeStyle=edge;
    ctx.lineWidth=1.7;
    ctx.stroke(p);
  }
  return p;
}

const TRACK = [
  [654,894],[699,904],[746,908],[791,916],[836,932],[874,954],
  [901,981],[915,1015],[919,1049],[910,1083],[891,1120],[871,1153],
  [844,1186],[814,1220],[785,1250],
];
function makeTrack(points) {
  const distances=[0];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i], [previousX,previousY]=points[i-1];
    distances.push(distances[i-1]+Math.hypot(x-previousX,y-previousY));
  }
  return progress=>{
    const distance=progress*distances.at(-1);
    const index=distances.findIndex(value=>value>distance);
    if(index<1)return points.at(-1);
    const [x,y]=points[index-1], [nextX,nextY]=points[index];
    const between=(distance-distances[index-1])/(distances[index]-distances[index-1]);
    return [x+(nextX-x)*between,y+(nextY-y)*between];
  };
}
const arrivalTrack=makeTrack(TRACK);
const distantTrack=makeTrack([[967,996],[941,987],[922,981],...TRACK.slice(0,7).reverse()]);

const OCCLUSION = new Path2D();
OCCLUSION.rect(0,0,W,H);
// The wagon enters behind the near bridge jamb, then disappears behind the board.
OCCLUSION.addPath(polygon([[0,778],[722,778],[717,866],[705,905],[705,936],[0,936]]));
OCCLUSION.addPath(polygon([[528,1236],[542,1224],[550,1217],[571,1208],[864,1201],[893,1213],
  [907,1231],[920,1392],[522,1392]]));
OCCLUSION.addPath(polygon([[934,927],[941,922],[941,1050],[933,1042]]));

function wagon(ctx, phase, distant=false) {
  const track=distant?distantTrack:arrivalTrack;
  const [x,y]=track(phase);
  const before=track(Math.max(0,phase-.012));
  const after=track(Math.min(1,phase+.012));
  const heading=(after[0]-before[0])/Math.max(1,Math.hypot(after[0]-before[0],after[1]-before[1]));
  const scale=distant?.73-.24*phase:.47+.39*phase;
  const bump=distant?0:Math.exp(-Math.pow((phase-.82)/.07,2))*Math.sin((phase-.82)*31);
  ctx.save();
  ctx.clip(OCCLUSION,'evenodd');
  if(distant)ctx.globalAlpha=.94;
  ctx.translate(x,y-1.8+1.2*bump);
  ctx.scale(scale,scale);
  ctx.transform(.76+.24*Math.abs(heading), -.14*Math.abs(heading)+.11*heading, Math.max(-.38,Math.min(.38,heading*.38)),1,0,0);
  ellipse(ctx,0,1,29,7,'#17191779');
  box(ctx,-24,-11,50,9,3,'#433731','#312925');
  for(const hub of [-15,16]) {
    ellipse(ctx,hub,-1,6.2,5.9,'#292922');
    ellipse(ctx,hub,-1,3.6,3.3,'#8c7358');
    ellipse(ctx,hub,-1,1.5,1.5,'#c19970');
  }
  color(ctx,[[-23,-32],[-12,-39],[21,-40],[31,-32],[24,-29],[-22,-29]],'#bc9165','#59412e');
  box(ctx,-24,-33,49,23,3,'#a36845','#49372c');
  color(ctx,[[25,-33],[31,-36],[31,-15],[25,-10]],'#7e5038','#49372c');
  for(const left of [-19,-5,9]) {
    box(ctx,left,-29,11,9,1.6,'#354343','#c69362');
    ctx.fillStyle='#92a2a466';
    ctx.fillRect(left+1,-28,3,6);
  }
  ctx.fillStyle='#62452e';
  ctx.fillRect(-23,-17,47,2);
  ellipse(ctx,27,-15,2.2,2,'#f3c88b');
  const shadow=distant?Math.max(0,(phase-.74)/.26):(1-phase/.35);
  if(shadow>0) {
    ctx.globalAlpha=shadow*.37;
    box(ctx,-30,-41,62,47,8,'#1f303d');
  }
  ctx.restore();
}

function edgeExtensions(base, top, bottom) {
  const sky=surface(W,Math.max(1,Math.ceil(top)));
  const ceiling=sky.getContext('2d');
  const height=sky.height;
  ceiling.fillStyle='#19243b';
  ceiling.fillRect(0,0,W,height);
  // Continue the canopy slopes from the very top row. Sampling just this row
  // prevents reflected stars, a duplicate settings button or a folded arch.
  const slopes=[[0,0],[172,.41],[242,.67],[347,-.52],[387,-.61],
    [790,.66],[862,.46],[920,-.3],[W,0]];
  const ribBands=new Set([2,4,6,7]);
  const depth=Math.min(height,111);
  for(let d=0;d<depth;d++){
    for(let i=1;i<slopes.length;i++){
      const extent=ribBands.has(i)?depth:Math.min(42,depth);
      if(d>=extent)continue;
      ceiling.globalAlpha=Math.pow(1-d/extent,1.7);
      const [x,dx]=slopes[i-1], [end,delta]=slopes[i];
      const left=x+dx*d, right=end+delta*d;
      ceiling.drawImage(base,x,0,end-x,1,left,height-d-1,Math.max(.6,right-left+.7),1);
    }
  }
  ceiling.globalAlpha=1;
  for (const [x,p,r,alpha] of [[78,.24,1.5,.4],[173,.48,1,.42],[312,.37,1.3,.31],[468,.23,1.7,.37],
    [533,.57,2,.47],[660,.32,1.5,.41],[723,.53,1.1,.25],[881,.24,1.35,.44]]) {
    ellipse(ceiling,x,height*p,r,r,`rgba(211,216,237,${alpha})`);
  }
  const floor=surface(W,Math.max(1,Math.ceil(bottom)));
  const paving=floor.getContext('2d');
  const wash=paving.createLinearGradient(0,0,0,floor.height);
  wash.addColorStop(0,'#132735');
  wash.addColorStop(1,'#0e1e2a');
  paving.fillStyle=wash;
  paving.fillRect(0,0,W,floor.height);
  return {sky,floor};
}

function drawTag(ctx, returning, press, level) {
  const pivot=returning?[716,1394]:[403,1050];
  const width=returning?229:132, height=returning?51:51;
  const left=returning?-width/2:-12;
  const label=returning?`续玩第 ${level} 关`:'推荐';
  ctx.save();
  ctx.translate(pivot[0],pivot[1]+press*3);
  ctx.rotate(returning?0:(.24+.048*press));
  ctx.shadowColor='#27190dc5';
  ctx.shadowBlur=7;
  ctx.shadowOffsetY=4;
  const fill=ctx.createLinearGradient(0,0,0,height);
  fill.addColorStop(0,returning?'#edcf9a':'#c77d3c');
  fill.addColorStop(.67,returning?'#f0d4a0':'#a6582d');
  fill.addColorStop(1,returning?'#d8b884':'#8f4828');
  box(ctx,left,returning?-8:0,width,height,10,fill,returning?'#7e5432':'#6a3b25');
  ctx.shadowColor='transparent';
  ctx.lineWidth=1.5;
  ctx.setLineDash([6,4]);
  box(ctx,left+5,returning?-3:5,width-10,height-10,7,'#b18b4433',returning?'#a96d43':'#e8af71');
  ctx.setLineDash([]);
  if(returning) {
    for(const x of [-84,84])box(ctx,x,-18,13,17,3,'#ad774c','#583c2b');
  } else {
    ellipse(ctx,1,9,5.1,5.1,'#d6a55f');
    ellipse(ctx,1,9,2.2,2.2,'#4c3021');
  }
  ctx.font=`650 ${returning?26:32}px "PingFang SC","Hiragino Sans GB",sans-serif`;
  ctx.fillStyle=returning?'#302319':'#fff0d8';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(label,left+width/2+(returning?0:3),(returning?-8:0)+height/2+1);
  ctx.restore();
}

const PACKING_PATCH=polygon([[357,1033],[535,1033],[543,1104],[509,1130],[359,1130]]);

function makeBackdrop(base, patch, returning) {
  const layer=surface(W,H);
  const ctx=layer.getContext('2d');
  ctx.drawImage(base,0,0,W,H);
  // A small sample from the returning reference replaces the baked recommendation.
  ctx.save();
  ctx.clip(PACKING_PATCH);
  ctx.drawImage(patch,0,1032);
  ctx.restore();
  if (returning) {
    ctx.save();
    ctx.clip(PLATES.convoy);
    ctx.drawImage(patch,0,1032);
    ctx.restore();
    ctx.save();
    ctx.clip(PLATES.packing);
    ctx.fillStyle='#1532201a';
    ctx.fillRect(...BOUNDS.packing);
    ctx.restore();
  }
  return layer;
}

function pressPlate(ctx, base, id, amount) {
  const [x,y,w,h]=BOUNDS[id];
  ctx.save();
  ctx.clip(PLATES[id]);
  ctx.fillStyle=`rgba(31,20,13,${amount*.27})`;
  ctx.fillRect(x,y,w,h);
  ctx.translate(x+w/2,y+h/2+amount*3.8);
  ctx.scale(1-amount*.018,1-amount*.018);
  ctx.translate(-x-w/2,-y-h/2);
  ctx.clip(PLATES[id]);
  ctx.drawImage(base,x,y,w,h,x,y,w,h);
  ctx.fillStyle=`rgba(33,22,15,${amount*.14})`;
  ctx.fillRect(x,y,w,h);
  ctx.restore();
}

export async function createDockView(canvas) {
  const [paint,patch]=await Promise.all([loadImage('dock.webp'),loadImage('return-plates.webp')]);
  const still = {first:makeBackdrop(paint,patch,false),return:makeBackdrop(paint,patch,true)};
  const water=createDockWaterLayer(paint);
  const crew=patchRig(paint,[312,963,90,90],(x,y)=>{
    const weight=Math.exp(-Math.pow((x-361)/31,4)-Math.pow((y-993)/24,2));
    return [5.6*weight,-6.1*weight];
  });
  const ctx = canvas.getContext('2d',{alpha:false});
  let extension, extensionKey;
  return function paintFrame(layout,visit,frame,pressed,amount,level,{ambient,idle}) {
    const base=still[visit];
    const ratio=canvas.width/layout.width;
    ctx.setTransform(ratio*layout.scale,0,0,ratio*layout.scale,0,ratio*layout.top);
    const top=layout.top/layout.scale;
    const bottom=(layout.height-layout.top)/layout.scale-H;
    const key=layout.width+'x'+layout.height;
    if(key!==extensionKey){
      extension=edgeExtensions(paint,top,bottom);
      extensionKey=key;
    }
    if(top>0)ctx.drawImage(extension.sky,0,-top,W,top+1);
    if(bottom>0)ctx.drawImage(extension.floor,0,H-1,W,bottom+1);
    ctx.drawImage(base,0,0);
    drawExterior(ctx,ambient,idle);
    water(ctx,ambient,idle);
    turnWrist(ctx,paint,frame.arm);
    crew(ctx,frame.crew);
    if(frame.blink>0) {
      const a=frame.blink;
      ellipse(ctx,337,998,3.6,4.8,'#83a78b');
      ellipse(ctx,377,998,3.6,4.8,'#8cb095');
      ellipse(ctx,337,998,2.6,4*(1-a)+.6,'#18322c');
      ellipse(ctx,377,998,2.6,4*(1-a)+.6,'#18322c');
    }
    if(frame.cart!==null)wagon(ctx,frame.cart);
    if(frame.distantCart!==null)wagon(ctx,frame.distantCart,true);
    if(pressed && Object.hasOwn(PLATES,pressed) && amount)pressPlate(ctx,base,pressed,amount);
    drawPlateLight(ctx,frame.focus,ambient,frame.lightMotion,pressed,amount);
    const focusPressed=pressed===frame.focus ? amount : 0;
    drawTag(ctx,visit==='return',focusPressed,level);
  };
}
