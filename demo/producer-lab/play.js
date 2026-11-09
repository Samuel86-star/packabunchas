import {orient,occupied,validPlacement,cabinTurnStatus} from '../core.js';
import {level,seats,onSeat,done,fresh,act,demonstration} from './level.js';

const W=420,H=820,U=58,BX=36,BY=240,GAP=0;
const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),stage=document.querySelector('#stage');
const controls=document.querySelector('#controls'),spoken=document.querySelector('#spoken');
const sky=new Image(),paper=new Image();
sky.src=new URL('../../assets/art/journal-source/play/handmade/watercolor-sky.png',import.meta.url);
paper.src=new URL('../../assets/art/journal-native/crumpled-paper.jpg',import.meta.url);
let a=fresh(),selection=null,drag=null,motion=null,beforeTurn=null,compare=false,demo=null;
let message='先试着转动一边，看看另一边会怎样。',lastFrame=performance.now(),views=[];
const defs=[
  ['undo','撤销',30,18,106,58],['reset','重来',284,18,106,58],
  ['left','转左舱 ↻',24,430,174,60],['right','转右舱 ↻',222,430,174,60],
  ['before','按住看转动前',88,492,244,58],
  ['watch','看一遍变化',30,704,174,60],['next','下一步',216,704,174,60],
  ['exit','返回设计说明',100,756,220,60],
];
const buttons=new Map(defs.map(([id,label,x,y,w,h])=>{
  const b=document.createElement('button');b.className='control';b.id=id+'-btn';b.textContent=label;b.setAttribute('aria-label',label);
  Object.assign(b.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});controls.append(b);
  return [id,{b,label,x,y,w,h}];
}));
const bx=x=>BX+x*U+(x>=3?GAP:0);
function label(text,x,y,size=17,color='#5d3f2b',align='center'){
  c.font=`${size}px Journal, serif`;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;
  const m=c.measureText(text);c.fillText(text,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
}
function rect(x,y,w,h,r=14){c.beginPath();c.roundRect(x,y,w,h,r);}
function card(x,y,w,h,leather=false){
  c.save();rect(x,y,w,h);c.shadowColor='#25160f55';c.shadowBlur=8;c.shadowOffsetY=3;c.fillStyle=leather?'#815236':'#f3dfb6';c.fill();c.shadowColor='transparent';
  c.clip();if(!leather&&paper.complete&&paper.naturalWidth){c.globalAlpha=.45;c.drawImage(paper,x,y,w,h);c.globalAlpha=1;}
  for(let i=0;i<100;i++){c.fillStyle=leather?'#e8bb7033':'#845c1610';c.fillRect(x+(i*37.19)%w,y+(i*19.23)%h,1.4,1.4);}c.restore();
  c.save();rect(x+3,y+3,w-6,h-6,12);c.lineWidth=1.4;c.strokeStyle=leather?'#d9ad70':'#b7864a';c.stroke();
  if(leather){rect(x+7,y+7,w-14,h-14,9);c.setLineDash([3,4]);c.strokeStyle='#e3c594';c.lineWidth=.7;c.stroke();}c.restore();
}
function outline(cells,u){
  const set=new Set(cells.map(v=>v.join(','))),edges=[];
  for(const [x,y]of cells){
    if(!set.has([x,y-1].join(',')))edges.push([[x,y],[x+1,y]]);
    if(!set.has([x+1,y].join(',')))edges.push([[x+1,y],[x+1,y+1]]);
    if(!set.has([x,y+1].join(',')))edges.push([[x+1,y+1],[x,y+1]]);
    if(!set.has([x-1,y].join(',')))edges.push([[x,y+1],[x,y]]);
  }
  const route=[edges.shift()];while(edges.length){const tail=route.at(-1)[1],i=edges.findIndex(e=>e[0][0]===tail[0]&&e[0][1]===tail[1]);if(i<0)break;route.push(edges.splice(i,1)[0]);}
  const p=new Path2D(),points=route.map(e=>e[0].map(v=>v*u)),r=5;
  for(let i=0;i<points.length;i++){
    const v=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];
    const from=v.map((n,j)=>n+Math.sign(prev[j]-n)*r),to=v.map((n,j)=>n+Math.sign(next[j]-n)*r);
    if(i===0)p.moveTo(...from);else p.lineTo(...from);p.quadraticCurveTo(...v,...to);
  }p.closePath();return p;
}
function body(piece,cells,x,y,u,{ghost=false,alpha=1,chosen=false,goal=false}={}){
  c.save();c.translate(x,y);c.globalAlpha=alpha;const shape=outline(cells,u);
  const maxX=Math.max(...cells.map(v=>v[0]))+1,maxY=Math.max(...cells.map(v=>v[1]))+1;
  if(goal){c.fillStyle=piece.color[0]+'38';c.fill(shape);c.setLineDash([6,5]);c.lineWidth=2.6;c.strokeStyle=piece.color[0];c.stroke(shape);c.restore();return;}
  if(!ghost){c.shadowColor='#112c3480';c.shadowBlur=6;c.shadowOffsetY=3;}
  const g=c.createLinearGradient(0,0,maxX*u,maxY*u);g.addColorStop(0,piece.color[0]);g.addColorStop(1,piece.color[1]);c.fillStyle=g;c.fill(shape);c.shadowColor='transparent';
  c.save();c.clip(shape);for(let i=0;i<180;i++){c.strokeStyle=i%2?'#ffffff1d':'#492f3b10';c.lineWidth=.7;const xx=(i*19.3)%(maxX*u),yy=(i*37.7)%(maxY*u);c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+2,yy+1.3);c.stroke();}c.restore();
  c.lineWidth=3;c.strokeStyle=chosen?'#fff0b1':piece.color[1];c.stroke(shape);c.setLineDash([2,4]);c.lineWidth=1;c.strokeStyle='#ffefceaa';c.stroke(shape);c.setLineDash([]);
  const mid=cells.reduce((v,p)=>[v[0]+p[0]/cells.length,v[1]+p[1]/cells.length],[0,0]);
  const face=[...cells].sort((p,q)=>(p[0]-mid[0])**2+(p[1]-mid[1])**2-((q[0]-mid[0])**2+(q[1]-mid[1])**2))[0];
  const fx=(face[0]+.5)*u,fy=(face[1]+.51)*u;
  c.fillStyle='#473e3b';for(const dx of [-.085,.085]){c.beginPath();c.ellipse(fx+dx*u,fy-.04*u,.033*u,.05*u,0,0,Math.PI*2);c.fill();}
  c.strokeStyle='#644a3a';c.lineWidth=1.5;c.beginPath();c.arc(fx,fy+.018*u,.06*u,0,Math.PI);c.stroke();
  c.fillStyle='#d47c7e88';for(const dx of [-.16,.16]){c.beginPath();c.ellipse(fx+dx*u,fy+.04*u,.052*u,.027*u,0,0,Math.PI*2);c.fill();}
  const badge=cells.find(p=>p!==face)??cells[0];rect((badge[0]+.14)*u,(badge[1]+.12)*u,.31*u,.30*u,3);c.fillStyle='#f3dbad';c.fill();label('重',(badge[0]+.295)*u,(badge[1]+.27)*u,u*.19,'#715034');c.restore();
}
function poseView(pose){return {x:bx(pose.x),y:BY+pose.y*U,u:U};}
function gear(x,y,r,angle){c.save();c.translate(x,y);c.rotate(angle);c.fillStyle='#b98648';c.strokeStyle='#6d4c2c';c.lineWidth=1;for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.fillRect(-2.6,-r-3,5.2,6);}c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.stroke();c.beginPath();c.arc(0,0,3.5,0,Math.PI*2);c.fillStyle='#f4d38c';c.fill();c.restore();}
function render(){
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.clearRect(0,0,W,H);
  if(sky.complete&&sky.naturalWidth)c.drawImage(sky,0,0,W,H);else{c.fillStyle='#325e65';c.fillRect(0,0,W,H);}
  label('星际拼客 · 小小试航',210,38,14,'#f7dfb2');
  card(42,82,336,72);label('借个顺风舱',210,105,27);label('两位都要对上各自的虚线座位',210,134,15);
  card(32,168,356,39);const matches=level.pieces.filter(p=>onSeat(a,p.id)).length;
  label(motion?'看看两舱的变化…':done(a)?'都坐好了！这是你安排出来的。':`已就座 ${matches} / 2 · 两舱反向转`,210,187,17);
  const state=compare&&beforeTurn?beforeTurn:a;
  label('左舱',123,224,17,'#f9e4bc');label('右舱',297,224,17,'#f9e4bc');
  for(let i=0;i<2;i++){
    const x=BX+i*(3*U+GAP);rect(x-7,BY-7,3*U+14,3*U+14,20);c.fillStyle='#f3dfbd';c.fill();c.strokeStyle='#8d653b';c.lineWidth=3;c.stroke();
    rect(x-2,BY-2,3*U+4,3*U+4,12);c.fillStyle='#294e55';c.fill();c.strokeStyle='#cf9a53';c.lineWidth=3;c.stroke();
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){rect(x+col*U+2,BY+row*U+2,U-4,U-4,5);c.fillStyle=(row+col)%2?'#3b6266':'#365c63';c.fill();c.strokeStyle='#acc1b126';c.lineWidth=1;c.stroke();}
  }
  for(const p of level.pieces){const v=poseView(seats[p.id]);body(p,orient(p.cells,seats[p.id].r),v.x,v.y,U,{goal:true});}
  const t=motion&&!compare?Math.min(1,motion.elapsed/motion.duration):1,e=t*t*(3-2*t);
  gear(207,315,6,motion?.kind==='turn'?e*Math.PI/2:0);gear(213,331,6,motion?.kind==='turn'?-e*Math.PI/2:0);
  card(40,554,340,98,true);label('候船口袋 · 拖回来可暂存',210,571,15,'#f8dfae');views=[];
  for(const [i,p]of level.pieces.entries()){
    const pose=state.placements[p.id];const cells=orient(p.cells,pose?.r??state.rotations[p.id]);
    const view=pose?poseView(pose):{x:101+i*145-(Math.max(...cells.map(p=>p[0]))+1)*16,y:582,u:32};
    views.push({id:p.id,...view,cells,placed:!!pose});
    if(drag?.id===p.id&&!compare)continue;
    const group=motion?.kind==='turn'&&motion.groups.find(g=>g.carried.includes(p.id));
    if(group&&t<1&&!compare){
      const old=motion.before.placements[p.id],oldView=poseView(old),cb=level.cabins[group.index],cx=bx(cb.x)+1.5*U,cy=BY+1.5*U;
      c.save();c.translate(cx,cy);c.rotate((group.turns===3?-1:1)*Math.PI/2*e);c.translate(-cx,-cy);
      body(p,orient(p.cells,old.r),oldView.x,oldView.y,U,{chosen:selection===p.id});c.restore();
    }else if(motion?.kind==='move'&&motion.id===p.id&&t<1&&!compare){
      const v0=motion.from,v1=view;body(p,cells,v0.x+(v1.x-v0.x)*e,v0.y+(v1.y-v0.y)*e,v0.u+(v1.u-v0.u)*e,{chosen:selection===p.id});
    }else body(p,cells,view.x,view.y,view.u,{chosen:selection===p.id});
    if(pose&&onSeat(state,p.id)&&t===1){const v=poseView(seats[p.id]);label('✓',v.x+U*1.75,v.y+U*.2,20,'#fff3c4');}
  }
  if(drag){const p=level.pieces.find(p=>p.id===drag.id),cells=orient(p.cells,a.rotations[p.id]);
    if(drag.preview){const v=poseView(drag.preview);body(p,cells,v.x,v.y,U,{alpha:.35,ghost:true});}
    body(p,cells,drag.x-drag.grab[0]*U-U/2,drag.y-drag.grab[1]*U-U/2,U,{alpha:.92,chosen:true});
  }
  card(36,658,348,40);
  const note=compare?'转动前 · 松开回到现在':message,lines=[''];c.font='14px Journal, serif';
  for(const ch of note){if(c.measureText(lines.at(-1)+ch).width>318)lines.push(ch);else lines[lines.length-1]+=ch;}
  lines.slice(0,2).forEach((line,i)=>label(line,210,lines.length===1?678:669+i*17,14));
  for(const [id,b]of buttons){
    let caption=b.label,disabled=false;
    if(id==='watch')caption=demo?(demo.playing?'暂停演示':'继续演示'):'看一遍变化';
    if(id==='next')caption=demo?'下一步':'玩法说明';
    if(id==='reset'&&demo)caption='我来试';
    if(id==='undo')disabled=!a.history.length||!!demo||!!motion;
    if(id==='before')disabled=!beforeTurn;
    if(id==='left'||id==='right')disabled=!!motion||!!demo||compare;
    b.b.disabled=disabled;b.b.setAttribute('aria-label',caption);
    c.save();if(disabled)c.globalAlpha=.48;
    if(id==='before'||id==='exit'){label(caption,b.x+b.w/2,b.y+b.h/2,id==='exit'?14:15,'#5a4634');}
    else{card(b.x,b.y,b.w,b.h,id==='left'||id==='right'||id==='watch');label(caption,b.x+b.w/2,b.y+b.h/2,18,['left','right','watch'].includes(id)?'#fff0ca':'#65432e');}c.restore();
  }
  if(demo)label(`演示 ${demo.index} / ${demonstration.length} · 可暂停逐步看`,210,648,10,'#f8dfae');
}
function say(text){message=text;spoken.textContent=text;}
function commit(action,text){
  const old=structuredClone(a),oldView=action.id?views.find(v=>v.id===action.id):null;
  const status=action.type==='turn'?cabinTurnStatus(level,a,action.index):null;
  if(!act(a,action)){
    say(status?.blocked.length?'伙伴跨在两舱之间，先挪开再转。':'这里还放不下，原来的位置保留。');render();return false;
  }
  selection=null;compare=false;
  if(action.type==='turn'){beforeTurn=old;motion={kind:'turn',before:old,groups:status.groups,elapsed:0,duration:850};}
  else if(action.type==='move'&&oldView){motion={kind:'move',id:action.id,from:oldView,elapsed:0,duration:430};}
  else motion=null;
  say(text??(done(a)?'两位都就座了！也可以试试别的办法。':action.type==='turn'?'看，两边向相反的方向转了。':'伙伴可以跨舱，也可以回口袋。'));
  render();return true;
}
function stopDemo(){if(demo){a=demo.saved;demo=null;motion=null;beforeTurn=null;selection=null;say('轮到你了。保留了你演示前的安排。');render();}}
function stepDemo(){
  if(!demo||motion)return;
  if(demo.index>=demonstration.length){demo.playing=false;render();return;}
  const s=demonstration[demo.index++];commit(s.action,s.text);demo.elapsed=0;
  if(demo.index===demonstration.length)demo.playing=false;
}
buttons.get('left').b.onclick=()=>commit({type:'turn',index:0});
buttons.get('right').b.onclick=()=>commit({type:'turn',index:1});
buttons.get('undo').b.onclick=()=>commit({type:'undo'},'撤销了上一步，放心换个办法。');
buttons.get('reset').b.onclick=()=>{if(demo)return stopDemo();a=fresh();selection=null;motion=null;beforeTurn=null;drag=null;say('两位都要对上虚线座位。试试看。');render();};
buttons.get('watch').b.onclick=()=>{
  if(demo){demo.playing=!demo.playing;demo.elapsed=0;if(demo.index>=demonstration.length){a=fresh();demo.index=0;motion=null;}render();return;}
  demo={saved:structuredClone(a),index:0,elapsed:0,playing:true};a=fresh();selection=null;motion=null;beforeTurn=null;drag=null;say('先看直接转动会发生什么。');render();
};
buttons.get('next').b.onclick=()=>{if(demo){demo.playing=false;if(motion)motion=null;stepDemo();}else{say('拖动可跨舱；重型只能借舱转；对上虚线即完成。');render();}};
const comparison=buttons.get('before').b;
comparison.onpointerdown=e=>{if(!beforeTurn||motion)return;e.preventDefault();comparison.setPointerCapture(e.pointerId);compare=true;render();};
comparison.onpointerup=comparison.onpointercancel=()=>{compare=false;render();};
comparison.onkeydown=e=>{if([' ','Enter'].includes(e.key)&&beforeTurn&&!motion){e.preventDefault();compare=true;render();}};
comparison.onkeyup=()=>{compare=false;render();};
buttons.get('exit').b.onclick=()=>location.assign('../../docs/game-design/product/brainstorm/producer-lab.md');
function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function boardCell(pt){
  if(pt.y<BY||pt.y>=BY+3*U)return null;
  for(let i=0;i<2;i++){const x=BX+i*(3*U+GAP);if(pt.x>=x&&pt.x<x+3*U)return [Math.floor((pt.x-x)/U)+i*3,Math.floor((pt.y-BY)/U)];}return null;
}
function preview(pt){
  const cell=boardCell(pt);if(!cell)return null;
  const anchor=drag?.grab??[0,0],id=drag?.id??selection,pose={x:cell[0]-anchor[0],y:cell[1]-anchor[1],r:a.rotations[id]};
  return validPlacement(level,a.placements,id,pose)?pose:null;
}
canvas.onpointerdown=e=>{
  if(motion||compare)return;if(demo)stopDemo();const pt=point(e);
  for(const v of [...views].reverse())for(const cell of v.cells){
    if(pt.x>=v.x+cell[0]*v.u&&pt.x<v.x+(cell[0]+1)*v.u&&pt.y>=v.y+cell[1]*v.u&&pt.y<v.y+(cell[1]+1)*v.u){
      selection=v.id;drag={id:v.id,x:pt.x,y:pt.y,start:pt,grab:cell,preview:null,moved:false};canvas.setPointerCapture(e.pointerId);render();return;
    }
  }
  if(selection){const pose=preview(pt);if(pose)commit({type:'move',id:selection,pose});}
};
canvas.onpointermove=e=>{if(!drag)return;const pt=point(e);drag.x=pt.x;drag.y=pt.y;drag.moved ||= Math.hypot(pt.x-drag.start.x,pt.y-drag.start.y)>7;drag.preview=preview(pt);render();};
canvas.onpointerup=e=>{
  if(!drag)return;const pt=point(e),d=drag,pose=preview(pt);drag=null;
  if(d.moved){if(pt.y>=554&&pt.y<=652)commit({type:'move',id:d.id,pose:null});else if(pose)commit({type:'move',id:d.id,pose});else{say('落点不合适，伙伴留在原位。');render();}}
  else{say('拖动这位伙伴，或点击新的落点。');render();}
};
canvas.onpointercancel=()=>{drag=null;render();};
window.addEventListener('blur',()=>{drag=null;compare=false;if(demo)demo.playing=false;render();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){drag=null;compare=false;if(demo)demo.playing=false;render();}});
window.addEventListener('keydown',e=>{if(e.key==='f'&&!e.repeat){if(document.fullscreenElement)document.exitFullscreen?.();else stage.requestFullscreen?.();}if(e.key==='Escape'){drag=null;compare=false;if(demo)stopDemo();render();}});
function tick(ms){
  if(motion){motion.elapsed+=ms;if(motion.elapsed>=motion.duration)motion=null;}
  if(demo?.playing){demo.elapsed+=ms;if(demo.elapsed>=2200&&!motion)stepDemo();}
}
function frame(now){const dt=Math.min(100,now-lastFrame);lastFrame=now;if(motion||demo?.playing){tick(dt);render();}requestAnimationFrame(frame);}
window.advanceTime=ms=>{for(let left=ms;left>0;left-=Math.min(50,left))tick(Math.min(50,left));lastFrame=performance.now();render();};
window.render_game_to_text=()=>JSON.stringify({
  mode:demo?'demonstration':'play',coordinates:'logical 420×820, origin top-left; board x right/y down; zero-based cells',
  placements:a.placements,rotations:a.rotations,cabinTurns:a.cabinTurns,seats,
  matched:level.pieces.filter(p=>onSeat(a,p.id)).map(p=>p.id),complete:done(a),history:a.history.length,
  moving:!!motion,comparison:compare,selected:selection,message,demo:demo?{step:demo.index,playing:demo.playing}:null,
  pieces:views.map(v=>({...v,rotation:a.rotations[v.id]})),board:{x:BX,y:BY,u:U,gap:GAP},
  buttons:[...buttons].map(([id,b])=>({id,x:b.x,y:b.y,w:b.w,h:b.h,disabled:b.b.disabled})),
  assets:{sky:sky.complete&&sky.naturalWidth>0,paper:paper.complete&&paper.naturalWidth>0},
});
sky.onload=paper.onload=()=>render();document.fonts.ready.then(render);render();requestAnimationFrame(frame);
