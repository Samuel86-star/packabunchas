import * as B from '../fusion-lab/bridge.js';
import {LEVEL} from './level.js';
import {candidate} from './model.js';
import {project,rotateXY,rot2,contains,clamp,dragPose,matApply,rotAxis,aroundGrip} from './gestures.js';
const art={},sources={sky:'assets/art/journal-source/play/handmade/watercolor-sky.png',paper:'assets/art/journal-native/crumpled-paper.jpg',play:'assets/art/journal-source/play/handmade/single-ui.png'};
export async function loadArt(){await Promise.all(Object.entries(sources).map(async([id,path])=>{const im=new Image();im.src=new URL('../../'+path,import.meta.url);await im.decode();art[id]=im;}));await document.fonts.load('16px Journal');}
const colors=LEVEL.colors;
const faces=[{axis:'X',sign:1,n:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},{axis:'Y',sign:1,n:[0,1,0],v:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]},{axis:'X',sign:-1,n:[-1,0,0],v:[[0,0,0],[0,1,0],[0,1,1],[0,0,1]]},{axis:'Y',sign:-1,n:[0,-1,0],v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},{axis:'Z',sign:1,n:[0,0,1],v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]}];
let c,regions=[],surfaces=[],textIssues=[],W,H;
function rounded(x,y,w,h,r=9){c.beginPath();c.roundRect(x,y,w,h,r);}
function label(t,x,y,size=14,color='#58402c',max=Infinity){c.save();c.font=`${size}px Journal,serif`;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;const m=c.measureText(t);if(m.width>max)textIssues.push(t);c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);c.restore();}
function crop(id,src,x,y,w,h){const im=art[id];c.drawImage(im,src[0]*im.width/941,src[1]*im.height/1672,src[2]*im.width/941,src[3]*im.height/1672,x,y,w,h);}
function nine(xs,ys,x,y,w,h,e=13){const dx=[x,x+e,x+w-e,x+w],dy=[y,y+e,y+h-e,y+h];for(let a=0;a<3;a++)for(let b=0;b<3;b++)crop('play',[xs[a],ys[b],xs[a+1]-xs[a],ys[b+1]-ys[b]],dx[a],dy[b],dx[a+1]-dx[a]+.2,dy[b+1]-dy[b]+.2);}
function paper(x,y,w,h){c.save();rounded(x,y,w,h);c.fillStyle='#efdfbe';c.fill();c.clip();c.globalAlpha=.75;c.drawImage(art.paper,x,y,w,h);c.restore();rounded(x,y,w,h);c.strokeStyle='#ad8859';c.lineWidth=1;c.stroke();}
function leather(x,y,w,h){nine([25,65,278,318],[1456,1496,1562,1602],x,y,w,h);}
function button(id,t,x,y,w,h=44,enabled=true){c.save();if(!enabled)c.globalAlpha=.4;leather(x,y,w,h);label(t,x+w/2,y+h/2,14,'#fff0d2',w-10);c.restore();if(enabled)regions.push({id,x,y,w,h});}
function shade(hex,f){return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');}
function poly(ps,fill,stroke='#73563c',dash=false){c.beginPath();ps.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=dash?1.7:.9;c.setLineDash(dash?[4,3]:[]);c.stroke();c.setLineDash([]);}
function layerAlpha(z,cut){return cut<=1?(z===0?1-cut*.85:1):(z===0?.15+.85*(cut-1):2-cut);}
// The six faces of a cube, with their outward normal and corner order.
const CUBE_FACES=[
 {n:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},
 {n:[-1,0,0],v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]},
 {n:[0,1,0],v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]},
 {n:[0,-1,0],v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},
 {n:[0,0,1],v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]},
 {n:[0,0,-1],v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]}];
// A body mid-turn is drawn as real rotated cubes, not snapped voxels.
function bodySpun(cells,rot,pose,g,view,{tint=null,stroke='#eef3ef',alpha=.6,grip=[0,0,0]}={}){
 const filled=tint??'#b8c4bf',occupied=new Set(cells.map(c=>c.join(',')));
 const at=v=>aroundGrip(v,rot,grip).map((n,i)=>n+pose[i]);
 const r=rot2(1,1,-view),towards=[r[0],r[1],2*(g.v/g.u)];
 const order=cells.map(c=>{const q=rotateXY(at(c.map(n=>n+.5)),view);return {c,depth:q[0]+q[1]};}).sort((a,b)=>a.depth-b.depth);
 for(const item of order)for(const f of CUBE_FACES){
  if(occupied.has([item.c[0]+f.n[0],item.c[1]+f.n[1],item.c[2]+f.n[2]].join(',')))continue;
  const n=matApply(rot,f.n);
  if(n[0]*towards[0]+n[1]*towards[1]+n[2]*towards[2]<=0)continue;
  const ps=f.v.map(v=>project(at(item.c.map((q,i)=>q+v[i])),g,view));
  c.save();c.globalAlpha=alpha;poly(ps,filled,stroke,false);c.restore();}}
function body(items,g,view=0,{ghost=false,hit=false,location='world',cut=0,tint=null}={}){
 const shown=items.filter(o=>layerAlpha(o.c[2],cut)>.02),used=new Set(shown.filter(o=>layerAlpha(o.c[2],cut)>.9).map(o=>o.c.join(',')));
 const order=shown.map(o=>({...o,depth:rotateXY([o.c[0]+.5,o.c[1]+.5,o.c[2]],view)})).sort((a,b)=>a.depth[0]+a.depth[1]-b.depth[0]-b.depth[1]||a.c[2]-b.c[2]);
 for(const o of order)for(const f of faces){const [nx,ny]=rot2(f.n[0],f.n[1],view);if(f.axis!=='Z'&&nx+ny<=0)continue;if(used.has(o.c.map((n,i)=>n+f.n[i]).join(',')))continue;
  const ps=f.v.map(v=>project(v.map((n,i)=>n+o.c[i]),g,view)),alpha=layerAlpha(o.c[2],cut);c.save();c.globalAlpha=alpha*(ghost?.6:1);poly(ps,ghost?(tint||'#b8c4bf'):shade(colors[o.id],f.axis==='Z'?1:nx>0?.72:.87),ghost?'#eef3ef':'#755a41',ghost);c.restore();
  if(hit&&alpha>.5)surfaces.push({id:o.id,axis:f.axis,direction:f.sign,cell:o.c,points:ps,location,grid:g,view});
 }
}
function fitted(id,s,cx,cy,w,h,{hit=false,ghost=false}={},view=0,k=0.48){const cs=B.ORIENTATIONS[id][s.turns[id]],ps=cs.flatMap(q=>faces.flatMap(f=>f.v.map(v=>{const a=rotateXY(v.map((n,i)=>n+q[i]),view);return [a[0]-a[1],(a[0]+a[1])*k-a[2]];}))),min=i=>Math.min(...ps.map(p=>p[i])),max=i=>Math.max(...ps.map(p=>p[i]));const u=Math.min(24,w/(max(0)-min(0)),h/(max(1)-min(1))),g={ox:cx-(min(0)+max(0))*u/2,oy:cy-(min(1)+max(1))*u/2,u,v:u*k,h:u};body(cs.map(c=>({id,c})),g,view,{hit,ghost,location:'drawer'});}
function speakerIcon(x,y,on){
 c.save();c.translate(x,y);c.fillStyle=on?'#f2e2c0':'#8f8069';c.strokeStyle=c.fillStyle;c.lineWidth=1.5;
 c.beginPath();c.moveTo(-7,-3);c.lineTo(-4,-3);c.lineTo(0,-7.5);c.lineTo(0,7.5);c.lineTo(-4,3);c.lineTo(-7,3);c.closePath();c.fill();
 if(on){c.beginPath();c.arc(1,0,5,-.9,.9);c.stroke();c.beginPath();c.arc(1,0,8.5,-.75,.75);c.stroke();}
 else{c.strokeStyle='#e2a08a';c.beginPath();c.moveTo(2,-4.5);c.lineTo(8.5,4.5);c.moveTo(8.5,-4.5);c.lineTo(2,4.5);c.stroke();}
 c.restore();}
function handAt(x,y,color){
 c.save();c.translate(x,y);c.shadowColor='rgba(20,30,25,.35)';c.shadowBlur=6;c.shadowOffsetY=2;
 c.fillStyle=color;c.strokeStyle='rgba(72,48,24,.55)';c.lineWidth=1.3;
 c.beginPath();c.roundRect(-13,-48,26,22,10);c.fill();c.stroke();      // back of the hand
 c.beginPath();c.roundRect(4,-44,9,15,4.5);c.fill();c.stroke();        // folded fingers
 c.shadowBlur=0;c.beginPath();c.roundRect(-5.5,-30,11,28,5.5);c.fill();c.stroke();  // index finger, tip at the target
 c.beginPath();c.roundRect(-13,-30,7,16,3.5);c.fill();c.stroke();       // thumb
 c.restore();}
function wrapText(t,maxW,size){c.save();c.font=`${size}px Journal,serif`;const out=[];let line='';for(const ch of t){if(line&&c.measureText(line+ch).width>maxW){out.push(line);line=ch;}else line+=ch;}if(line)out.push(line);c.restore();return out;}
export function hitSurface(p,diag){return [...diag.surfaces].reverse().find(s=>contains(p,s.points));}
// The drawer narrows once a piece is placed, but keeps its height: the board
// grid never depends on the drawer, so shrinking it only made the remaining
// thumbnails collapse to specks (24px instead of 68px) with nothing gained.
// `elev` tilts the view between a low side-on look and a high near-plan one;
// the board keeps its centre on screen while the projection changes shape.
export function layout(width,height,k=0.48){
 const margin=width<350?18:24,compact=height<568,drawerH=compact?88:104;
 const drawerY=height-130-drawerH,stageY=compact?72:height<700?90:116;
 const stage={x:margin,y:stageY,w:width-margin*2,h:drawerY-16-stageY};
 const sliderH=compact?88:Math.max(96,Math.min(144,stage.h-132));
 const slider={id:'cut',x:width-margin-46,y:stage.y+(compact?10:24),w:44,h:sliderH,spacing:(sliderH-44)/2};
 const baseHeight=height-250-stage.y,u=Math.max(10,Math.min(height<700&&!compact?32:40,(stage.w-(compact?116:66))/6,(baseHeight-48)/5));
 const g={ox:stage.x+(stage.w-(compact?100:48))/2,oy:stage.y+baseHeight*.46+u*(1.44-3*k)-(height<700&&!compact?10:0),u,v:u*k,h:u};
 const layers=[1,0].map(i=>({id:i?'place-up':'place-down',value:i,
  x:compact?slider.x-(1-i)*52:slider.x,y:compact?slider.y+slider.h+8:slider.y+slider.h+8+i*46,w:44,h:44}));
 return {margin,stage,slider,g,layers,compact,titleY:compact?12:height<700?24:44,drawer:{x:margin,y:drawerY,w:width-margin*2,h:drawerH},actions:height-112,exit:height-56};
}
function vehicle(p,probe=false){c.save();c.translate(p.x,p.y);rounded(-9,-6,18,11,3);c.fillStyle='#f9e8c0';c.fill();c.strokeStyle='#674c31';c.stroke();c.fillStyle='#557d75';c.fillRect(-4,-4,7,4);for(const x of [-5,5]){c.beginPath();c.arc(x,6,2.4,0,Math.PI*2);c.fillStyle='#6a5036';c.fill();}if(probe){c.beginPath();c.moveTo(0,-6);c.lineTo(0,-12);c.stroke();}c.restore();}
function pathDraw(s,g,cut,ms,onlyZ,view=0){if(!s.report)return;for(const [z,key]of [[0,'lower'],[1,'upper']]){if(z!==onlyZ)continue;const r=s.report[key];if(layerAlpha(z,cut)<.5)continue;const points=(r.ok?r.route:r.visited).map(([x,y])=>project([x+.5,y+.5,z+(z?1.04:.04)],g,view));c.save();c.strokeStyle=r.ok?'#ffefb6':'#dc947c';c.lineWidth=3;c.setLineDash(r.ok?[]:[4,4]);c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(r.ok)c.stroke();else{const p=points.at(-1)??project(z?[.5,1.5,2.04]:[1.5,.5,.04],g,view);label('×',p.x,p.y,26,'#e89c82');}if(r.ok&&points.length){const t=Math.min(1,ms/2000)*(points.length-1),i=Math.floor(t),j=Math.min(i+1,points.length-1);vehicle({x:points[i].x+(points[j].x-points[i].x)*(t-i),y:points[i].y+(points[j].y-points[i].y)*(t-i)},!z);}c.restore();}}
// The goal is a rule, not a hint: the lower layer keeps a north-south channel
// clear and the upper layer needs a west-east deck. Both are drawn from the
// start, so the player can see what the structure is for and work it out.
function arrowTo(from,to,color,width=2.4){
 const ang=Math.atan2(to.y-from.y,to.x-from.x),len=Math.hypot(to.x-from.x,to.y-from.y);
 if(len<16)return;const head=Math.min(10,len*.32),ex=to.x-Math.cos(ang)*head,ey=to.y-Math.sin(ang)*head;
 c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(from.x,from.y);c.lineTo(ex,ey);c.stroke();
 c.beginPath();c.moveTo(to.x,to.y);c.lineTo(ex-Math.sin(ang)*head*.45,ey+Math.cos(ang)*head*.45);c.lineTo(ex+Math.sin(ang)*head*.45,ey-Math.cos(ang)*head*.45);c.closePath();c.fill();c.restore();}
function goalDraw(g,cut,s,view){
 const used=new Set(B.IDS.flatMap(id=>B.cells(s,id).map(c=>c.join(','))));
 const quad=(x,y,z)=>[[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]].map(p=>project(p,g,view));
 // The goal is a rule, not a hint: solid bands want to be filled, hollow
 // bands want to stay clear. Both come from the level definition, so a new
 // level draws its own goals without touching the renderer.
 for(const goal of LEVEL.goals){
  const alpha=Math.max(.5,layerAlpha(goal.z,cut));
  c.save();c.globalAlpha=alpha;
  for(const [x,y] of goal.cells){
   const occupied=used.has([x,y,goal.z].join(','));
   if(goal.solid)poly(quad(x,y,goal.z),occupied?goal.fill:goal.hollowFill,occupied?goal.fillStroke:goal.stroke,!occupied);
   else poly(quad(x,y,goal.z),occupied?goal.blockedFill:'rgba(0,0,0,0)',occupied?goal.blockedStroke:goal.stroke,true);
  }
  const at=([x,y])=>project([x+.5,y+.5,goal.z],g,view);
  arrowTo(at(goal.cells[0]),at(goal.cells[goal.cells.length-1]),goal.arrow);
  c.restore();
 }
}
let ctxCache=null,chromeA=null,chromeAKey='',chromeB=null,chromeBKey='';
export function render(canvas,m,ui,width,height){W=width;H=height;
 if(ctxCache?.canvas!==canvas)ctxCache=canvas.getContext('2d');c=ctxCache;
 // Match the real pixel ratio: 2x wastes fill rate on 1x screens and blurs on
 // 3x phones. Reallocating the backing store throws the drawing buffer away,
 // so only resize when the dimensions actually change.
 const dpr=Math.min(3,globalThis.devicePixelRatio||1),pw=Math.round(W*dpr),ph=Math.round(H*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 c.setTransform(dpr,0,0,dpr,0,0);
 regions.length=0;surfaces.length=0;textIssues.length=0;
 const s=m.session.state,L=layout(W,H,ui.elev),a=L.stage;
 // The sky and the stage panel only change with size or pixel ratio. Cache
 // them offscreen; the per-frame cost becomes a single blit.
 const aKey=`${W}x${H}x${dpr}`;
 if(chromeAKey!==aKey){
  chromeAKey=aKey;
  if(!chromeA)chromeA=document.createElement('canvas');
  chromeA.width=pw;chromeA.height=ph;
  const dc=c;c=chromeA.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
  const im=art.sky,q=Math.max(W/im.width,H/im.height);c.drawImage(im,(W-im.width*q)/2,(H-im.height*q)/2,im.width*q,im.height*q);
  c.save();c.shadowColor='#243d3866';c.shadowBlur=12;c.shadowOffsetY=4;rounded(a.x,a.y,a.w,a.h,23);c.fillStyle='#f2dfb9';c.fill();c.shadowColor='transparent';c.strokeStyle='#a57b42';c.lineWidth=2;c.stroke();rounded(a.x+8,a.y+10,a.w-16,a.h-20,16);c.fillStyle='#345d58';c.fill();c.clip();crop('play',[160,435,620,370],a.x+8,a.y+10,a.w-16,a.h-20);c.restore();for(const x of [a.x+5,a.x+a.w-5])for(const y of [a.y+22,a.y+a.h-22]){c.fillStyle='#b38a4d';c.beginPath();c.arc(x,y,2.7,0,Math.PI*2);c.fill();}
  c=dc;}
 c.drawImage(chromeA,0,0,W,H);
 paper(L.margin+8,L.titleY,W-2*L.margin-16,48);label('陨石立交工坊',W/2,L.titleY+16,21);label('上层中间一横铺桥面 · 下层中间一列留通道',W/2,L.titleY+36,11);
 const z=m.mode==='upper'?1:m.mode==='lower'?0:s.layer,cut=clamp(ui.cut,0,2),gridZ=cut<=1?cut:2-cut;
 for(let x=0;x<3;x++)for(let y=0;y<3;y++)poly([[x,y,gridZ],[x+1,y,gridZ],[x+1,y+1,gridZ],[x,y+1,gridZ]].map(p=>project(p,L.g,ui.view)),'#d7c7a5');
 goalDraw(L.g,cut,s,ui.view);
 const settle=ui.settle;
 const items=B.IDS.filter(id=>id!==m.drag?.id&&id!==ui.bounce?.id&&!(settle&&settle.id===id)).flatMap(id=>B.cells(s,id).map(c=>({id,c})));pathDraw(s,L.g,cut,ui.animation,0,ui.view);body(items,L.g,ui.view,{hit:!m.drag,cut});pathDraw(s,L.g,cut,ui.animation,1,ui.view);
 // A hint shows the target: a ghost of the piece in the right shape at the right
 // cell, plus a hand pointing at it. The piece itself is only placed on a second press.
 const h=m.hint;
 if(h&&h.stage==='guide'&&h.id&&h.cell){
  const cs=B.ORIENTATIONS[h.id][h.turn].map(c=>({id:h.id,c:c.map((n,i)=>n+[h.cell.x,h.cell.y,h.cell.z][i])}));
  body(cs,L.g,ui.view,{ghost:true,tint:'#93c46d'});
  for(const p of cs.map(o=>o.c))poly([[p[0],p[1],h.cell.z],[p[0]+1,p[1],h.cell.z],[p[0]+1,p[1]+1,h.cell.z],[p[0],p[1]+1,h.cell.z]].map(q=>project(q,L.g,ui.view)),'#a5c38640','#def2b5',true);
  const hat=project([h.cell.x+.5,h.cell.y+.5,h.cell.z],L.g,ui.view);label('✓',hat.x,hat.y,22,'#def2b5');
  handAt(hat.x,hat.y-18,'#f7e6c4');}
 const cp=candidate(m);if(cp){const floor=cp.pose.z,tint=cp.valid?'#a5c38626':'#d4857026',stroke=cp.valid?'#def2b5':'#ffb5a1';
  // The landing footprint stays on the grid; the body itself follows the finger.
  for(const p of cp.cells)poly([[p[0],p[1],floor],[p[0]+1,p[1],floor],[p[0]+1,p[1]+1,floor],[p[0],p[1]+1,floor]].map(q=>project(q,L.g,ui.view)),tint,stroke,true);
  const local=B.ORIENTATIONS[m.drag.id][s.turns[m.drag.id]],spin=ui.spin;
  if(spin&&Math.abs(spin.deg)>.001){
   bodySpun(local,rotAxis(spin.axis,spin.deg),[cp.pose.x,cp.pose.y,cp.pose.z],L.g,ui.view,{grip:ui.grip});
  }
  else body(local.map(c=>({id:m.drag.id,c:c.map((n,i)=>n+[cp.pose.x,cp.pose.y,cp.pose.z][i])})),L.g,ui.view,{ghost:true});
  const at=project([cp.cell.x+.5,cp.cell.y+.5,floor],L.g,ui.view);label(cp.valid?'✓':'×',at.x,at.y,22,stroke);
  // One line on the empty top of the stage, so the reason never covers the ghost.
  if(cp.reason)label(cp.reason.text,a.x+a.w/2,a.y+26,12,'#ffe9c0',a.w-28);}
 label(`${Object.keys(s.poses).length}/3`,a.x+30,a.y+24,12,'#f8e6bd');
 const snd={id:'sound',x:a.x+52,y:a.y+2,w:44,h:44};speakerIcon(snd.x+snd.w/2,snd.y+snd.h/2,m.sound!==false);regions.push(snd);const n=project([0,-1,0],L.g,ui.view),o=project([0,0,0],L.g,ui.view),len=Math.hypot(n.x-o.x,n.y-o.y),vx=(n.x-o.x)/len,vy=(n.y-o.y)/len,cx=a.x+30,cy=a.y+65;c.strokeStyle='#d8bd8d';c.lineWidth=1.5;c.beginPath();c.moveTo(cx-vx*7,cy-vy*7);c.lineTo(cx+vx*8,cy+vy*8);c.stroke();label('北',clamp(cx+vx*19,a.x+16,a.x+a.w-16),clamp(cy+vy*19,a.y+16,a.y+a.h-16),10,'#f6e4c1');label(ui.elev>=0.62?'俯视':ui.elev<=0.40?'侧视':'平视',cx,cy+26,9,'#cbb894');
 // Holding a piece: say that it can be turned at all, which is otherwise invisible.
 if(m.drag)label('两指上下翻面 · 轻点转90°',a.x+a.w/2,a.y+a.h-26,11,'#f2e2c0',a.w-28);
 // A hint says what to place and why, and names the rule the move obeys.
 else if(m.hint&&m.hint.text){const lines=wrapText(m.hint.text,a.w-28,12),lh=16;lines.slice(0,3).forEach((t,i)=>label(t,a.x+a.w/2,a.y+a.h-20-(lines.length-1-i)*lh,12,'#ffe9c0',a.w-28));}
 // The hint sits beside the section slider: an aid, not a construction action.
 const sl=L.slider;button('hint',m.hint&&m.hint.stage==='guide'?'放到这里':'提示',sl.x-78,sl.y-6,70,44,!m.drag&&!ui.modal);
 // Which layer the next piece will land on. Kept apart from the section
 // slider, so looking at one layer never traps you on it.
 const layer=m.session.state.layer;
 for(const b of L.layers){
  const i=b.value,tag=i?'上':'下',on=layer===i;
  c.save();c.globalAlpha=on?1:.45;paper(b.x,b.y,b.w,b.h);c.restore();
  label(tag,b.x+b.w/2,b.y+b.h/2,15,on?'#3c2a1c':'#f7e8c4');
  if(on){c.strokeStyle='#8a6338';c.lineWidth=2;c.beginPath();c.roundRect(b.x+1,b.y+1,b.w-2,b.h-2,8);c.stroke();}
  regions.push(b);}paper(sl.x+10,sl.y,24,sl.h);c.strokeStyle='#967245';c.lineWidth=3;c.beginPath();c.moveTo(sl.x+22,sl.y+22);c.lineTo(sl.x+22,sl.y+22+2*sl.spacing);c.stroke();['全','上','下'].forEach((t,i)=>{label(t,sl.x+2,sl.y+22+i*sl.spacing,10,'#f7e8c4');});c.fillStyle='#d4b475';c.strokeStyle='#775130';c.beginPath();c.arc(sl.x+22,sl.y+22+cut*sl.spacing,10,0,Math.PI*2);c.fill();c.stroke();regions.push(sl);
 // Drawer contains only unplaced materials. Its width shrinks after a drop;
 // every remaining item remains directly draggable, with no expand/select step.
 const ids=B.IDS.filter(id=>!s.poses[id]||id===m.drag?.id),dw=Math.min(L.drawer.w,m.collapsed?Math.max(170,ids.length*72):L.drawer.w),dx=(W-dw)/2,dr={...L.drawer,x:dx,w:dw};
 // The drawer leather is a nine-slice bitmap; it only changes when the drawer
 // geometry does (a placement narrows it), so cache it like the stage chrome.
 const bKey=`${dr.x}x${dr.y}x${dr.w}x${dr.h}x${dpr}`;
 if(chromeBKey!==bKey){chromeBKey=bKey;if(!chromeB)chromeB=document.createElement('canvas');chromeB.width=Math.max(1,Math.round(dr.w*dpr));chromeB.height=Math.max(1,Math.round(dr.h*dpr));const dc=c;c=chromeB.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);nine([0,90,851,941],[988,1070,1320,1405],0,0,dr.w,dr.h,14);c=dc;}
 c.drawImage(chromeB,dr.x,dr.y,dr.w,dr.h);
 label('构件',W/2,dr.y+7,10);const rw=(dw-20)/Math.max(1,ids.length);
 ids.forEach((id,i)=>{const x=dx+10+i*rw,r={id:'piece-'+id,x,y:dr.y+12,w:rw,h:dr.h-16};if(m.drag?.id!==id&&ui.bounce?.id!==id)fitted(id,s,x+rw/2,dr.y+dr.h*.47,rw-10,dr.h-36,{hit:true},0,0.48);label(id,x+rw/2,dr.y+dr.h-14,10);regions.push(r);});if(!ids.length)label('✓',W/2,dr.y+dr.h/2,20);
 const w=(W-2*L.margin-16)/3;[['undo','撤销'],['reset','重置'],['trial','试跑']].forEach(([id,t],i)=>button(id,t,L.margin+i*(w+8),L.actions,w,44,!m.drag&&(id!=='undo'||m.session.history.length>0)));button('exit','保存并返回',W/2-107,L.exit,214,44,!m.drag);
 if(m.drag&&!cp&&ui.pointer&&ui.grip){
 const t=ui.pickup?clamp((ui.pickup.y-ui.pointer.y)/Math.max(1,ui.pickup.y-a.y-a.h),0,1):1,
 u=ui.pickup?ui.pickup.u+(L.g.u-ui.pickup.u)*t:L.g.u,v=u*ui.elev,h=u;
 // The anchor comes from the board grid and the board's angle, so the piece keeps
 // the orientation it had in the drawer; the smaller grid is then shifted to keep
 // the grabbed point under the finger while it grows.
 const p=dragPose(ui.pointer,ui.grip,ui.dragZ,L.g,ui.view,false),
 gx=p.x+ui.grip[0],gy=p.y+ui.grip[1],gz=p.z+ui.grip[2],
 g={...L.g,u,v,h},
 cs=B.ORIENTATIONS[m.drag.id][s.turns[m.drag.id]].map(c=>({id:m.drag.id,c:c.map((n,i)=>n+[p.x,p.y,p.z][i])}));
 const anchor=project([gx,gy,gz],g,ui.view);g.ox+=ui.pointer.x-anchor.x;g.oy+=ui.pointer.y-anchor.y;
 if(ui.spin)bodySpun(B.ORIENTATIONS[m.drag.id][s.turns[m.drag.id]],rotAxis(ui.spin.axis,ui.spin.deg),[p.x,p.y,p.z],g,ui.view,{grip:ui.grip});else body(cs,g,ui.view,{ghost:true});}
 if(m.drag&&ui.pointer){c.strokeStyle='#f3d69c';c.lineWidth=2;c.beginPath();c.arc(ui.pointer.x,ui.pointer.y,21,-Math.PI*.8,Math.PI*.5);c.stroke();}
 if(ui.bounce){const b=ui.bounce,t=1-Math.pow(1-clamp(b.elapsed/260,0,1),3),to=b.origin?project([b.origin.x+.5,b.origin.y+.5,b.origin.z+.6],L.g,ui.view):{x:(regions.find(r=>r.id==='piece-'+b.id)?.x??(W/2-22))+(regions.find(r=>r.id==='piece-'+b.id)?.w??44)/2,y:dr.y+dr.h/2};fitted(b.id,b.state,b.from.x+(to.x-b.from.x)*t,b.from.y+(to.y-b.from.y)*t,100,80,{ghost:true},ui.view*(1-t),0.48+(ui.elev-0.48)*(1-t));}
 // A piece that has just landed eases the last of its turn away and drops the
 // last few pixels into the cell, so a placement has weight.
 if(settle&&settle.id&&s.poses[settle.id]&&!m.drag){
  const k=1-Math.pow(1-Math.min(1,settle.age/220),3),sp=settle.spin,pose=s.poses[settle.id];
  const rm=rotAxis(sp.axis,sp.deg*(1-k));
  bodySpun(B.ORIENTATIONS[settle.id][s.turns[settle.id]],rm,[pose.x,pose.y,pose.z+0.35*(1-k)],L.g,ui.view,{tint:shade(colors[settle.id],.85),alpha:1,grip:settle.grip});}
 if(ui.flash){const p=ui.flash.point;label('×',p.x,p.y,30,'#e39a82');}
 if(ui.saveError){paper(L.margin+8,a.y+20,W-2*L.margin-16,58);label(ui.saveError,W/2,a.y+49,11,'#934b36',W-2*L.margin-30);}
 if(ui.screen==='route'){surfaces=[];regions=[];c.fillStyle='#244d4bc9';c.fillRect(0,0,W,H);paper(24,H/2-112,W-48,224);label('B01 · 陨石立交工坊',W/2,H/2-72,18);label(B.complete(s)?'上下两路已通行':`${B.inspect(s).count}/3 件已放 · 可继续`,W/2,H/2-26,14);button('enter','继续搭建',W/2-107,H/2+8,214);button('lab','返回任务册',W/2-107,H/2+64,214);}
 if(ui.modal==='reset'){regions=[];surfaces=[];c.fillStyle='#183c3ca0';c.fillRect(0,0,W,H);paper(24,H/2-102,W-48,204);label('重新开始这道立交？',W/2,H/2-65,19);label('当前摆放与撤销记录将清空',W/2,H/2-29,12);button('reset-yes','重置',W/2-112,H/2+20,104);button('close','继续搭建',W/2+8,H/2+20,104);}
 return {regions,surfaces,textIssues,width:W,height:H,layout:L,drawer:dr,grid:L.g,layer:z,view:ui.view,elev:ui.elev,cachePixels:{stage:chromeA.width*chromeA.height,drawer:chromeB.width*chromeB.height}};
}
