import {journalSkyFrame} from '../../journal-atmosphere.js';

export const LAYOUTS = Object.freeze({
  320: {width: 320, height: 568, top: 0, artHeight: 568, rise: 0, navY: 32},
  390: {width: 390, height: 844, top: 63, artHeight: 693, rise: 22, navY: 42},
  430: {width: 430, height: 932, top: 71, artHeight: 764, rise: 28, navY: 42},
});

export const MIXER = Object.freeze({
  floatPixels: {label: '主岛幅度', min: 0, max: 2.5, step: .25, value: 1.25, unit: ' px'},
  floatPeriod: {label: '主岛周期', min: 16, max: 60, step: 2, value: 32, unit: ' 秒'},
  residentMotion: {label: '伙伴弹性', min: 0, max: 1.5, step: .05, value: .95},
  peek: {label: '舱口探头', min: 0, max: 1.5, step: .05, value: 1},
  residentPeriod: {label: '招手间隔', min: 8, max: 32, step: 1, value: 18, unit: ' 秒'},
  flame: {label: '灯火明暗', min: 0, max: 1.5, step: .05, value: .7},
  wind: {label: '灯笼与草叶摆幅', min: 0, max: 1.5, step: .05, value: .85},
  steam: {label: '蒸汽浓淡', min: 0, max: 1.5, step: .05, value: .8},
  sky: {label: '星光与底云', min: 0, max: 1.5, step: .05, value: .8},
  orbitPeriod: {label: '星弧往返周期', min: 8, max: 40, step: 1, value: 24, unit: ' 秒'},
  focus: {label: '焦点光泽与挂牌弹性', min: 0, max: 1.5, step: .05, value: .95},
  focusPeriod: {label: '焦点提示间隔', min: 8, max: 40, step: 1, value: 18, unit: ' 秒'},
});

export const DEFAULT_MIX = Object.freeze(Object.fromEntries(
  Object.entries(MIXER).map(([key, setting]) => [key, setting.value])
));

const TAU = Math.PI * 2;
const PACE = .5;
const STRENGTH = .5;
const sine = (time, period, offset = 0) => Math.sin(TAU * (time / period + offset));
const unit = value => Math.min(1, Math.max(0, value));
const ease = value => (1 - Math.cos(Math.PI * unit(value))) / 2;

function beat(time, start, period, duration) {
  if (time < start) return 0;
  const position = (time - start) % period / duration;
  return position < 1 ? Math.sin(Math.PI * position) ** 2 : 0;
}

export function idleFrame(time, state, mix = DEFAULT_MIX, enabled = true) {
  // Share the slowed clock across scripted beats and scenery. Mixer periods
  // are expressed in screen time so the seconds shown match the preview.
  const t = enabled ? Math.max(0, time) * PACE : 0;
  const motion = enabled ? 1 : 0;
  const strength = motion * STRENGTH;
  const hover = (speed, phase, amount) => motion
    ? mix.floatPixels * amount * sine(t, mix.floatPeriod * PACE * speed, phase)
    : 0;
  const resident = strength * mix.residentMotion;
  const wavePeriod = mix.residentPeriod * PACE;
  const wave = beat(t, 1.3, wavePeriod, 2.35);
  const shipWave = resident * wave;
  const yellow = resident * beat(t, 3.9, wavePeriod, 1.7);
  const purple = resident * beat(t, 3.9 + wavePeriod / 2, wavePeriod, 1.7);
  const focusStart = state === 'first' ? .9 : 3.75;
  const focusPeriod = mix.focusPeriod * PACE;
  const phase = t >= focusStart ? (t - focusStart) % focusPeriod : Infinity;
  const orbit = ease((1 - Math.cos(TAU * t / (mix.orbitPeriod * PACE))) / 2);
  // Depth reads through tempo: the far rubble drifts slowest, the main island
  // owns the longest breath. Neighbouring islands never share a period.
  const offsets = {far: hover(.48, .12, .52), distantLeft: hover(.58, .43, .38), signal: hover(.68, .16, 1.02),
    chart: hover(.86, .59, 1.14), main: hover(1, .9, 1)};
  return {
    focus: state === 'return' ? 'convoy' : 'packing',
    offsets,
    orbit: .5 + strength * (orbit - .5),
    shipWave,
    shipPeek: {rise: motion ? wave * mix.peek : 0},
    shipBreath: resident * sine(t, 4.8, .07),
    workshop: resident * sine(t, 3.75, .31),
    loaded: resident * (.65 + .35 * sine(t, 3.75, .31)),
    yellow, purple,
    leftCart: resident * sine(t, 5.25, .2),
    rightCart: resident * sine(t, 6.4, .77),
    sky: strength * mix.sky,
    wind: strength * mix.wind,
    flame: strength * mix.flame,
    steam: strength * mix.steam,
    shimmer: strength,
    steamPhase: t < 5 ? 0 : ((t - 5) % 11.5) / 2.7,
    notice: strength * mix.focus * beat(t, focusStart, focusPeriod, 1.9),
    tag: strength * mix.focus * beat(t, focusStart + .38, focusPeriod, 1.05) * sine(phase === Infinity ? 0 : phase-.38, 1.38),
    sweep: unit(phase / 1.9),
    t,
  };
}

const SCENE_OUTLINES = {
  far: [[432,120],[467,112],[522,117],[556,140],[553,185],[518,223],[477,231],[438,201]],
  distantLeft: [[0,615],[46,597],[87,616],[88,654],[57,676],[18,671]],
  signal: [[14,255],[80,195],[181,183],[215,194],[294,194],[385,214],[429,306],[451,412],
    [402,481],[344,527],[265,565],[168,554],[96,531],[38,467],[11,413]],
  chart: [[517,376],[538,288],[601,227],[666,198],[721,191],[785,200],[848,215],[898,257],[928,388],
    [915,472],[856,530],[794,567],[743,591],[667,581],[608,537],[552,488],[525,426]],
  main: [[55,730],[118,608],[190,518],[251,505],[370,485],[488,484],[590,502],[637,541],
    [711,630],[809,671],[902,711],[928,806],[945,927],[941,1129],[916,1249],[855,1386],[788,1452],
    [679,1560],[574,1630],[462,1653],[333,1629],[225,1574],[130,1492],[48,1418],[13,1319],[2,1210],
    [0,1005],[23,909],[37,833]],
};

const STATIONS = [
  {id: 'signal', label: '星讯编织', group: 'signal', plate: [178,405,188,47], text: [231,412,104,33],
    mount: [[157,382],[221,365],[353,369],[394,389],[396,464],[342,486],[178,481],[150,446]]},
  {id: 'chart', label: '拼合星图', group: 'chart', plate: [617,405,184,47], text: [655,412,120,33],
    mount: [[591,387],[639,367],[790,367],[827,390],[835,460],[799,482],[620,482],[590,455]]},
  {id: 'bridge', label: '陨石立交', group: 'main', plate: [625,879,187,53], text: [680,887,105,36],
    mount: [[595,856],[680,829],[810,843],[851,876],[865,929],[830,961],[618,961],[591,920]]},
  {id: 'packing', label: '船舱拼装', group: 'main', plate: [223,1191,216,50], text: [280,1198,130,36],
    mount: [[199,1161],[328,1166],[444,1155],[460,1178],[471,1247],[434,1270],[219,1265],[192,1222]]},
  {id: 'convoy', label: '星港编队', group: 'main', plate: [360,1482,216,50], text: [413,1490,131,36],
    mount: [[338,1464],[411,1446],[553,1444],[598,1470],[607,1525],[579,1566],[355,1566],[327,1520]]},
];

const DECK = {
  ship: [[405,818,73,107],[438,916]],
  workshopGreen: [[191,1055,79,89],[226,1130]],
  workshopRed: [[202,1117,85,61],[240,1170]],
  leftCart: [[254,1241,149,137],[348,1373]],
  rightCart: [[548,1213,176,148],[646,1350]],
  yellow: [[284,1235,77,111],[321,1334]],
  purple: [[567,1190,111,145],[623,1322]],
};

// The cabin resident is keyed out of the painted art so it can lean out of
// the hatch on its own. Only the mint cube survives the key; the warm door
// light, the cream frame and the ramp stay behind.
const CREW_BOX = [408,812,88,100];
const CREW_ANCHOR = [450,898];
const CREW_HAND = [469,886];

const LAMPS = [
  ['signal',189,302,13], ['chart',833,303,12], ['main',293,625,15], ['main',582,615,15],
  ['main',665,786,14], ['main',365,1079,20], ['main',479,1345,17], ['main',518,893,14],
];
const PLANTS = [
  ['signal',[27,324,61,98],[56,405]],
  ['chart',[850,358,66,81],[880,423]],
  ['main',[109,535,99,96],[147,621]],
  ['main',[815,1082,87,100],[851,1170]],
  ['main',[720,1357,112,95],[756,1435]],
  ['main',[154,1382,98,99],[192,1470]],
];

// One gust crosses an island and every leaf, lamp and vine inside it answers
// as the front arrives. The front position comes from real x coordinates, so
// the ripple travels across the island instead of each plant ticking alone.
const GUST_PERIOD = 9.3;
const GUST_TRAVEL = 3.4;
const GUST_DURATION = 2.9;
const GROUP_SPAN = {};
for (const [group, box] of PLANTS) {
  const span = GROUP_SPAN[group] ??= {min: Infinity, max: -Infinity};
  span.min = Math.min(span.min, box[0]);
  span.max = Math.max(span.max, box[0] + box[2]);
}
for (const [group, x] of LAMPS) {
  const span = GROUP_SPAN[group] ??= {min: Infinity, max: -Infinity};
  span.min = Math.min(span.min, x - 17);
  span.max = Math.max(span.max, x + 17);
}
function gustDelay(group, x) {
  const span = GROUP_SPAN[group];
  if (!span || span.max <= span.min) return 0;
  return (x - span.min) / (span.max - span.min) * GUST_TRAVEL;
}
// Envelope of the gust at one spot on an island, on the slowed clock.
export function gustAt(t, group, x) {
  return beat(t, 2.2 + gustDelay(group, x), GUST_PERIOD, GUST_DURATION);
}


function makeCanvas(width, height) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  return surface;
}

export function createLobbyIdleView(canvas, art, layout) {
  const context = canvas.getContext('2d');
  const unitX = layout.width / 941;
  const unitY = layout.artHeight / 1671;
  const origin = name => layout.top - (name === 'signal' || name === 'chart' ? layout.rise : 0);
  const point = (name, x, y) => [x * unitX, origin(name) + y * unitY];
  const rect = (name, [x,y,w,h]) => [...point(name,x,y), w * unitX, h * unitY];

  function sprite(points, feather = 3, fixedArea) {
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const x = Math.max(0, Math.floor(Math.min(...xs) - 3 * feather));
    const y = Math.max(0, Math.floor(Math.min(...ys) - 3 * feather));
    const w = Math.min(layout.width-x, Math.ceil(Math.max(...xs) + 3 * feather) - x);
    const h = Math.min(layout.height-y, Math.ceil(Math.max(...ys) + 3 * feather) - y);
    const surface = makeCanvas(w,h);
    const draw = surface.getContext('2d');
    draw.drawImage(art,x,y,w,h,0,0,w,h);
    const mask = makeCanvas(w,h);
    const ink = mask.getContext('2d');
    ink.filter = `blur(${feather}px)`;
    ink.beginPath();
    points.forEach(([px,py],index) => index === 0 ? ink.moveTo(px-x,py-y) : ink.lineTo(px-x,py-y));
    ink.closePath();
    if (fixedArea) {
      const [left,top,width,height] = fixedArea;
      ink.roundRect(left-x-8,top-y-8,width+16,height+16,4);
      ink.fill();
      // Keep the whole plaque, including its rim, opaque at every viewport.
      ink.filter = 'none';
      ink.fillRect(left-x-3,top-y-3,width+6,height+6);
    } else {
      ink.fill();
    }
    draw.globalCompositeOperation = 'destination-in';
    draw.drawImage(mask,0,0);
    return {surface,x,y};
  }

  function region(group, box, feather) {
    const [x,y,w,h] = rect(group,box);
    return sprite([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],feather);
  }

  // Key the mint resident out of the hatch painting. The mask is dilated a
  // touch and kept slightly soft, so the cube keeps its felt sticker edge
  // instead of a cut out one. The same pass rebuilds the doorway behind the
  // cube from the glow above and the ramp below, so the resident can leave the
  // hatch without opening a hole in the door.
  function crewLayers() {
    const box = rect('main',CREW_BOX);
    const x = Math.round(box[0]), y = Math.round(box[1]);
    const w = Math.round(box[2]), h = Math.round(box[3]);
    const surface = makeCanvas(w,h);
    const draw = surface.getContext('2d');
    draw.drawImage(art,x,y,w,h,0,0,w,h);
    const pixels = draw.getImageData(0,0,w,h);
    const mint = new Uint8Array(w*h);
    for(let i=0;i<w*h;i++){
      const r=pixels.data[i*4],g=pixels.data[i*4+1],b=pixels.data[i*4+2];
      mint[i]=(r>90&&g>150&&g-r>10&&g-b>25&&b<175)?1:0;
    }
    // The eyes and the smile are darker than the felt, so colour alone cuts
    // holes in the face. Anything the mint cannot reach from the crop border
    // is part of the resident, as long as the mint surrounds it.
    const outside = new Uint8Array(w*h);
    const queue = [];
    const push = i => { if(!outside[i]&&!mint[i]){outside[i]=1;queue.push(i);} };
    for(let px=0;px<w;px++){push(px);push((h-1)*w+px);}
    for(let py=0;py<h;py++){push(py*w);push(py*w+w-1);}
    while(queue.length){
      const i=queue.pop(), px=i%w, py=(i/w)|0;
      if(px>0)push(i-1);
      if(px<w-1)push(i+1);
      if(py>0)push(i-w);
      if(py<h-1)push(i+w);
    }
    const near = new Uint8Array(w*h);
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      if(!mint[py*w+px])continue;
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const y=py+dy,x=px+dx;
        if(y>=0&&y<h&&x>=0&&x<w)near[y*w+x]=1;
      }
    }
    const resident = i => mint[i]||(!outside[i]&&near[i]);
    const backdrop = makeCanvas(w,h);
    const bctx = backdrop.getContext('2d');
    bctx.drawImage(surface,0,0);
    const bp = bctx.getImageData(0,0,w,h);
    // Rebuild the doorway with a nearest neighbour fill from every pixel the
    // resident does not own, so the rebuilt area meets the painted surround
    // without a seam.
    const source = new Int32Array(w*h).fill(-1);
    const spread = [];
    for(let i=0;i<w*h;i++){
      // The dark fringe that outlines the felt belongs to the resident too.
      // Keeping it out of the colour sources leaves no ghost in the doorway.
      if(resident(i)||near[i])continue;
      source[i]=i;
      spread.push(i);
    }
    for(let head=0;head<spread.length;head++){
      const i=spread[head], px=i%w, py=(i/w)|0;
      const neighbours=[[px-1,py],[px+1,py],[px,py-1],[px,py+1]];
      for(const [nx,ny] of neighbours){
        if(nx<0||ny<0||nx>=w||ny>=h)continue;
        const j=ny*w+nx;
        if(source[j]!==-1)continue;
        source[j]=source[i];
        spread.push(j);
      }
    }
    for(let i=0;i<w*h;i++){
      const o=source[i];
      if(o<0)continue;
      bp.data[i*4]=pixels.data[o*4];
      bp.data[i*4+1]=pixels.data[o*4+1];
      bp.data[i*4+2]=pixels.data[o*4+2];
      bp.data[i*4+3]=255;
    }
    bctx.putImageData(bp,0,0);
    const mask = makeCanvas(w,h);
    const mctx = mask.getContext('2d');
    const keyed = mctx.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      keyed.data[i*4]=255;keyed.data[i*4+1]=255;keyed.data[i*4+2]=255;
      keyed.data[i*4+3]=resident(i)?255:0;
    }
    mctx.putImageData(keyed,0,0);
    const soft = makeCanvas(w,h);
    const sctx = soft.getContext('2d');
    sctx.filter='blur(1px)';
    sctx.drawImage(mask,0,0);
    const blurred = sctx.getImageData(0,0,w,h);
    for(let i=0;i<w*h;i++){
      const a=blurred.data[i*4+3]/255;
      blurred.data[i*4+3]=Math.round(Math.max(0,Math.min(1,(a-.30)/.45))*255);
    }
    sctx.putImageData(blurred,0,0);
    draw.globalCompositeOperation='destination-in';
    draw.drawImage(soft,0,0);
    return {backdrop:{surface:backdrop,x,y},sprite:{surface,x,y}};
  }
  const scenery = Object.fromEntries(Object.entries(SCENE_OUTLINES).map(([name, outline]) =>
    [name,sprite(outline.map(([x,y]) => point(name,x,y)),4)]
  ));
  // The source raster includes the plaque frames and the wood and stone that
  // hold them. Restore those surfaces in the fixed layer before drawing ink.
  const fixedMounts = STATIONS.map(({group,mount,plate}) => ({
    group,
    sprite: sprite(mount.map(([x,y]) => point(group,x,y)),2.5,rect(group,plate)),
  }));
  const bodies = Object.fromEntries(Object.entries(DECK).map(([name, [bounds,base]]) =>
    [name,{sprite:region('main',bounds,1.55),base:point('main',...base)}]
  ));
  const crew = {
    ...crewLayers(),
    base: point('main',...CREW_ANCHOR),
    shipBase: point('main',438,916),
  };
  const leaves = PLANTS.map(([group,box,base]) => ({group,x:box[0],sprite:region(group,box,1.4),base:point(group,...base)}));
  const lamps = LAMPS.map(([group,x,y,r]) => ({
    group,x,base:point(group,x,y-13),light:point(group,x,y),radius:r*unitX,
    sprite:region(group,[x-17,y-22,34,46],1.35),
  }));
  const clouds = [
    sprite([[0,layout.height-139],[55,layout.height-122],[102,layout.height-63],[133,layout.height],[0,layout.height]],12),
    sprite([[layout.width,layout.height-135],[layout.width-58,layout.height-115],[layout.width-107,layout.height-54],
      [layout.width-144,layout.height],[layout.width,layout.height]],12),
  ];
  const skyCache = {stars: [], meteor: null};

  function place(piece, dx = 0, dy = 0) {
    context.drawImage(piece.surface,piece.x+dx,piece.y+dy);
  }
  function move(piece,[x,y],dx,dy,angle = 0,sx = 1,sy = 1) {
    context.save();
    context.translate(x+dx,y+dy);
    context.rotate(angle);
    context.scale(sx,sy);
    place(piece,-x,-y);
    context.restore();
  }
  function body(id,dx,dy,angle,sx,sy) {
    const part = bodies[id];
    move(part.sprite,part.base,dx,dy,angle,sx,sy);
  }
  function tint(x,y,radius,color,alpha) {
    if (alpha <= 0) return;
    const gradient = context.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'#ffdcab00');
    context.save();
    context.globalAlpha = alpha;
    context.globalCompositeOperation = 'screen';
    context.fillStyle = gradient;
    context.fillRect(x-radius,y-radius,radius*2,radius*2);
    context.restore();
  }
  function outlineBox([x,y,w,h], radius) {
    context.beginPath();
    context.roundRect(x,y,w,h,radius);
  }
  function lettering(copy,[x,y,w,h],size,strong = false) {
    context.font = `${strong?'650':'500'} ${size}px "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`;
    const metrics = context.measureText(copy);
    const visibleHeight = (metrics.actualBoundingBoxAscent || size*.8) - (metrics.actualBoundingBoxDescent || 0);
    context.fillStyle = '#382413';
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillText(copy,x+w/2,y+(h+visibleHeight)/2,w);
  }

  function sky(frame) {
    const {sky,t} = frame;
    if (sky <= 0) return;
    clouds.forEach((cloud,index) => place(cloud,sky * 1.75 * sine(t, 24 + index*3, index*.41),0));
    const {stars} = journalSkyFrame(t*1000,layout.width,layout.height,false,skyCache);
    context.save();
    context.fillStyle = '#f6db9b';
    for (const star of stars) {
      if (star.y > layout.top + 123) continue;
      context.globalAlpha = star.alpha * .48 * sky;
      context.beginPath();
      context.arc(star.x,star.y,star.r*.76,0,TAU);
      context.fill();
    }
    context.restore();
  }

  function arc(frame) {
    const [ax,ay] = point('signal',415,445);
    const [bx,by] = point('chart',532,444);
    const cy = (ay+by+frame.offsets.signal+frame.offsets.chart)/2 + 15*unitY;
    const leftY = ay + frame.offsets.signal, rightY = by + frame.offsets.chart;
    context.save();
    context.strokeStyle = '#cda86a';
    context.globalAlpha = .66;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(ax,leftY);
    context.quadraticCurveTo((ax+bx)/2,cy,bx,rightY);
    context.stroke();
    const u = .12 + frame.orbit*.76, v = 1-u;
    const x = ax*v + bx*u;
    const y = v*v*leftY + 2*u*v*cy + u*u*rightY;
    context.globalAlpha = .73 + .20*frame.shimmer*sine(frame.t,4.1,.7);
    context.fillStyle = '#ffe6a7';
    context.beginPath();
    context.moveTo(x,y-3.8);
    context.lineTo(x+1.2,y-1.15);
    context.lineTo(x+3.6,y);
    context.lineTo(x+1.15,y+1.2);
    context.lineTo(x,y+3.9);
    context.lineTo(x-1.2,y+1.2);
    context.lineTo(x-3.6,y);
    context.lineTo(x-1.2,y-1.2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function steam(frame) {
    if (frame.steamPhase <= 0 || frame.steamPhase >= 1.38 || !frame.steam) return;
    const [x,y] = point('main',167,861);
    for(let i=0;i<3;i++) {
      const age = frame.steamPhase-i*.19;
      if(age<=0 || age>=1)continue;
      const radius = (2.3+2*age)*unitX/.414;
      tint(x-9*age,y+frame.offsets.main-6*age,radius,'#fff0d8',
        .27*frame.steam*Math.sin(Math.PI*age)**1.2);
    }
  }

  // The painted residents already carry an arm. The greeting adds a longer
  // wave on top of it, so the two read as one arm that lifts and swings.
  function hand(frame, anchor, dx, dy, strength, fill, edge, frequency, direction = 1) {
    if(strength<=.002)return;
    const [px,py] = anchor;
    const anchoredX = px+dx, anchoredY = py+dy;
    const span = direction*(6.2+2.6*sine(frame.t,frequency));
    context.save();
    context.globalAlpha = unit(strength * 4);
    context.strokeStyle = edge;
    context.lineCap = 'round';
    context.lineWidth = 4.4 * unitX/.414;
    context.beginPath();
    context.moveTo(anchoredX,anchoredY);
    context.quadraticCurveTo(anchoredX+span*.5,anchoredY-span*.34,anchoredX+span,anchoredY-span*.76);
    context.stroke();
    context.strokeStyle = fill;
    context.lineWidth *= .68;
    context.stroke();
    context.restore();
  }

  function residents(frame) {
    const {main} = frame.offsets;
    const sway = frame.workshop;
    body('workshopRed',0,main,0,1+.036*frame.loaded,1-.074*frame.loaded);
    body('workshopGreen',sway*1.75,main+1.3*frame.loaded,sway*.053,1-.029*sway,1+.046*sway);
    const shipAngle = .012*frame.shipBreath;
    const shipSX = 1+.025*frame.shipBreath, shipSY = 1+.041*frame.shipBreath+.085*frame.shipWave;
    body('ship',0,main,shipAngle,shipSX,shipSY);
    // The resident keeps the ship's motion, then leans further out of the
    // hatch while it greets the player. It grows from its own feet, so the
    // painted cube underneath stays covered and no seam opens in the door.
    const [sbx,sby] = crew.shipBase, [cbx,cby] = crew.base;
    const [hx,hy] = point('main',...CREW_HAND);
    const rise = frame.shipPeek.rise * 11 * unitY;
    context.save();
    context.translate(sbx,sby+main);
    context.rotate(shipAngle);
    context.scale(shipSX,shipSY);
    context.translate(-sbx,-sby);
    // The rebuilt doorway stays put; only the resident leaves the hatch.
    place(crew.backdrop,0,0);
    context.translate(0,-rise);
    place(crew.sprite,0,0);
    hand(frame,[hx,hy],0,0,frame.shipWave,'#b6db8c','#769f60',.65);
    context.restore();
    const left = frame.leftCart*2.3, right = frame.rightCart*2.3;
    body('leftCart',left,main+left*.4,0,1,1);
    body('rightCart',right,main-right*.38,0,1,1);
    body('yellow',left,main+left*.4,.036*frame.yellow,1-.044*frame.yellow,1+.24*frame.yellow);
    body('purple',right,main-right*.38,-.036*frame.purple,1-.042*frame.purple,1+.23*frame.purple);
    hand(frame,point('main',350,1286),left,main+left*.4,frame.yellow,'#ffd982','#c49245',.62);
    hand(frame,point('main',594,1253),right,main-right*.38,frame.purple,'#bd8def','#8653bb',.7,-1);
  }

  function weather(frame) {
    for (const [index, leaf] of leaves.entries()) {
      const breeze = gustAt(frame.t,leaf.group,leaf.x);
      if(frame.wind*breeze>.002)move(leaf.sprite,leaf.base,0,frame.offsets[leaf.group],
        breeze*frame.wind*.051*sine(frame.t,1.8,index*.17));
    }
    for(const [index,lamp] of lamps.entries()) {
      const dy = frame.offsets[lamp.group];
      const gust = gustAt(frame.t,lamp.group,lamp.x);
      if(frame.wind)move(lamp.sprite,lamp.base,0,dy,
        frame.wind*(.061*sine(frame.t,5.1+index*.49,index*.21)+.042*gust*sine(frame.t,1.6,index*.21)));
      const [x,y] = lamp.light;
      const breath = .47+.53*(.5+.5*sine(frame.t,3.25+index*.37,index*.17));
      tint(x,y+dy,lamp.radius*2.35,'#ffbd66',frame.flame*breath*.32);
    }
  }

  // A plaque and its island share one offset, so the wood beam never slides
  // against the rock it hangs on. The letters are drawn as type, not as a
  // bitmap, so they stay sharp while the frame travels with the scene.
  const plateOffset = (frame, group) => frame.offsets[group];

  function stationSigns(frame, level) {
    for(const [i,station] of STATIONS.entries()) {
      // A plaque belongs to its island: it rides the same float so the wood
      // beam and the stone wall never open a seam under it.
      context.save();
      context.translate(0,plateOffset(frame,station.group));
      const area = rect(station.group,station.plate);
      const [x,y,w,h] = area;
      const isFocus = station.id === frame.focus;
      context.save();
      outlineBox(area,4);
      context.clip();
      if(isFocus) {
        context.globalCompositeOperation = 'multiply';
        context.fillStyle = '#ffd07a';
        context.fillRect(...area);
        context.globalCompositeOperation = 'screen';
        const center = x-w*.32+w*1.64*frame.sweep;
        const wash = context.createLinearGradient(center-11,y,center+11,y);
        wash.addColorStop(0,'#ffe2a300');
        wash.addColorStop(.5,'#fff0c4');
        wash.addColorStop(1,'#ffe2a300');
        context.globalAlpha = frame.notice*.9;
        context.fillStyle = wash;
        context.fillRect(...area);
        context.globalAlpha = frame.notice*.55;
        context.strokeStyle = wash;
        context.lineWidth = 1.25;
        outlineBox([x+1,y+1,w-2,h-2],3);
        context.stroke();
      } else {
        const gleam = frame.sky * beat(frame.t,18+i*2.2,37,1.25);
        context.globalAlpha = gleam*.28;
        context.strokeStyle = '#f9d89d';
        context.lineWidth = 1.4;
        context.beginPath();
        context.moveTo(x+w*.21,y+1);
        context.quadraticCurveTo(x+w*.44,y-1,x+w*.71,y+1);
        context.stroke();
      }
      context.restore();
      const labelSize = layout.width === 320 ? 9.7 : 11.5 * layout.width/390;
      lettering(station.label,rect(station.group,station.text),labelSize,isFocus);

      if(isFocus){
        const recommended = station.id === 'packing';
        const tagWidth = recommended ? 36 : w;
        const tagHeight = recommended ? 20 : 19*layout.width/390+2;
        const tagX = recommended ? x+w+4 : x;
        const tagY = recommended ? y+(h-tagHeight)/2 : y+h+2;
        context.save();
        context.translate(tagX+tagWidth/2,tagY+tagHeight/2);
        context.scale(1+.071*frame.tag,1+.10*frame.tag);
        const tag = [-tagWidth/2,-tagHeight/2,tagWidth,tagHeight];
        outlineBox(tag,4);
        context.fillStyle = recommended ? '#e7b66e' : '#f1deb0';
        context.fill();
        context.strokeStyle = '#ac733c';
        context.lineWidth = 1;
        context.stroke();
        lettering(recommended?'推荐':`续玩第 ${level} 关`,tag,layout.width===320?11:12,true);
        context.restore();
        if(recommended){
          context.strokeStyle='#c99456';
          context.lineWidth=2;
          context.beginPath();
          context.moveTo(x+w-1,y+h/2);
          context.lineTo(tagX+1,y+h/2);
          context.stroke();
        }
      }
      context.restore();
    }
  }

  function header() {
    const y = layout.navY;
    outlineBox([13,y-12,25,24],6);
    context.fillStyle='#15383f';
    context.fill();
    context.lineWidth=1.35;
    context.strokeStyle='#d3a659';
    context.stroke();
    context.strokeStyle='#f4deb0';
    context.lineWidth=1.7;
    context.lineCap='round';
    for(const offset of [-4,0,4]){
      context.beginPath();
      context.moveTo(20,y+offset);
      context.lineTo(31,y+offset);
      context.stroke();
    }
    const right = layout.width - 92;
    outlineBox([right,y-11.5,76,23],11);
    context.fillStyle='#0d3846';
    context.fill();
    context.strokeStyle='#7eafa4';
    context.lineWidth=1.2;
    context.stroke();
    context.fillStyle='#f8e0ac';
    for(const x of [right+13,right+20,right+27]){
      context.beginPath();
      context.arc(x,y,2,0,TAU);
      context.fill();
    }
    context.strokeStyle='#f8e0ac';
    context.beginPath();
    context.moveTo(right+40,y-6);
    context.lineTo(right+40,y+6);
    context.stroke();
    context.beginPath();
    context.arc(right+58,y,5,0,TAU);
    context.stroke();
  }

  function draw(frame,level = 2) {
    context.drawImage(art,0,0);
    sky(frame);
    for(const [name,piece] of Object.entries(scenery))place(piece,0,frame.offsets[name]);
    arc(frame);
    steam(frame);
    residents(frame);
    weather(frame);
    for (const mount of fixedMounts) place(mount.sprite,0,plateOffset(frame,mount.group));
    stationSigns(frame,level);
    header();
  }
  return {draw};
}
