import {orient} from '../core.js';
import {pieces,fresh,waiting,editable,canDepart,canPlace,act,cellsFor,fittingPoses} from './model.js';
const W=420,H=820,U=60,BX=90,BY=224;
const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),stage=document.querySelector('#stage');
const sky=new Image(),paper=new Image();
sky.src=new URL('../../assets/art/journal-source/play/handmade/watercolor-sky.png',import.meta.url);
paper.src=new URL('../../assets/art/journal-native/crumpled-paper.jpg',import.meta.url);
let s=fresh(),selection=null,drag=null,motion=null,demo=null,views=[],last=performance.now();
let message='拖两位长条上船；先想想谁会在下站下船。';
const defs=[['rotate','旋转伙伴',30,620,112,64],['undo','撤销',154,620,112,64],['watch','看一遍',278,620,112,64],['back','回上一站',30,688,174,64],['depart','出发去下一站',216,688,174,64],['exit','返回设计对照',100,756,220,64]];
const buttons=new Map(defs.map(([id,label,x,y,w,h])=>{
 const b=document.createElement('button');b.className='control';b.id=id+'-btn';b.textContent=label;b.setAttribute('aria-label',label);
 Object.assign(b.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});
 document.querySelector('#controls').append(b);return [id,{b,label,x,y,w,h}];
}));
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
  const badge=cells.find(p=>p!==face)??cells[0];rect((badge[0]+.14)*u,(badge[1]+.12)*u,.31*u,.30*u,3);c.fillStyle='#f3dbad';c.fill();label(piece.id,(badge[0]+.295)*u,(badge[1]+.27)*u,u*.19,'#715034');c.restore();
}
function say(t){message=t;document.querySelector('#spoken').textContent=t;}
const poseView=pose=>({x:BX+pose.x*U,y:BY+pose.y*U,u:U});
function drawBoard(){
  card(BX-12,BY-12,4*U+24,4*U+24);
  rect(BX-4,BY-4,4*U+8,4*U+8,12);c.fillStyle='#294e55';c.fill();
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
    rect(BX+x*U+2,BY+y*U+2,U-4,U-4,5);c.fillStyle=(x+y)%2?'#3b6266':'#365c63';c.fill();c.strokeStyle='#acc1b138';c.lineWidth=1;c.stroke();
  }
}
function render(){
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.clearRect(0,0,W,H);
  if(sky.naturalWidth)c.drawImage(sky,0,0,W,H);else{c.fillStyle='#325e65';c.fillRect(0,0,W,H);}
  label('顺路接送',210,27,29,'#fff0ca');
  const shownStop=motion?motion.before.stop:s.stop;
  c.strokeStyle='#ecd5ae';c.lineWidth=2;c.beginPath();c.moveTo(77,61);c.lineTo(343,61);c.stroke();
  ['本站','下一站','终点'].forEach((v,i)=>{c.beginPath();c.arc(77+i*133,61,8,0,Math.PI*2);c.fillStyle=i===shownStop?'#f8d48e':'#4d7474';c.fill();label(v,77+i*133,78,12,'#fff0ca');});
  card(30,92,360,102);label('行程提前告诉你',210,106,16);
  label('下站：C、Y下船；接 U、V',48,130,15,'#5d3f2b','left');
  label('终点：P、D、U、V下船',48,152,15,'#5d3f2b','left');
  for(const [i,id]of ['U','V'].entries()){
    const p=pieces.find(p=>p.id===id);body(p,orient(p.cells,i),315+i*34,119,10,{ghost:true});
  }
  label('留船伙伴坐原位 · 可免费回上一站',210,178,14);
  label(motion?'出发啦，看看谁留下…':s.stop===0?'第1站 · P、Y可以自由安排':s.stop===1?'第2站 · P、D留原位，接上U、V':'终点 · 六位伙伴都送到了！',210,206,15,'#fff0ca');
  const t=motion?Math.min(1,motion.elapsed/motion.duration):1;
  c.save();if(motion)c.translate(Math.sin(t*Math.PI*2)*7,Math.sin(t*Math.PI)*-5);drawBoard();
  card(30,488,360,88,true);label(s.stop===2?'这趟旅程完成了':'候船口袋 · 可拖回这里重新安排',210,501,14,'#ffe7b7');
  views=[];
  const state=motion?motion.before:s;
  for(const p of pieces){
    const pose=state.placements[p.id],inPocket=waiting(s).includes(p.id)&&!s.placements[p.id];
    if(!pose&&!inPocket)continue;
    const cells=orient(p.cells,pose?.r??s.rotations[p.id]);
    const maxX=Math.max(...cells.map(v=>v[0]))+1,maxY=Math.max(...cells.map(v=>v[1]))+1;
    const unit=pose?U:Math.min(28,42/maxY),slot=waiting(s).indexOf(p.id);
    const view=pose?poseView(pose):{x:119+slot*182-maxX*unit/2,y:515,u:unit};
    if(!motion)views.push({id:p.id,...view,cells,placed:!!pose,editable:editable(s,p.id)});
    if(drag?.id===p.id)continue;
    const leaving=motion&&p.to===s.stop;
    body(p,cells,view.x+(leaving?t*140:0),view.y-(leaving?t*70:0),unit,{chosen:selection===p.id,alpha:leaving?1-t:1});
    if(!pose)label(`${p.id} · ${p.to===1?'下一站下':'终点下'}`,119+slot*182,562,13,'#fff0ca');
    else if(!leaving){const color=p.to===1?'#6e4f28':'#493f56';label(p.to===1?'下站下':'终点下',view.x+unit*.5,view.y+unit*.79,10,color);}
  }
  if(s.stop===2&&!motion){label('谢谢你，船长！',210,347,27,'#fff0ca');label('回看安排，或再试另一种坐法',210,542,15,'#fff0ca');}
  c.restore();
  if(drag){const p=pieces.find(p=>p.id===drag.id),cells=cellsFor(s,p.id);
    if(drag.preview){const v=poseView(drag.preview);body(p,cells,v.x,v.y,U,{ghost:true,alpha:.35});}
    body(p,cells,drag.x-(drag.grab[0]+.5)*U,drag.y-(drag.grab[1]+.5)*U,U,{chosen:true,alpha:.92});
  }
  card(30,580,360,36);c.font='13px Journal, serif';const lines=[''];
  for(const ch of message){if(c.measureText(lines.at(-1)+ch).width>330)lines.push(ch);else lines[lines.length-1]+=ch;}
  lines.slice(0,2).forEach((v,i)=>label(v,210,lines.length===1?598:590+i*15,13));
  for(const [id,b]of buttons){
    let caption=b.label,disabled=false;
    if(id==='rotate'){caption=demo?'我来试':selection?`旋转 ${selection} ↻`:'旋转伙伴';disabled=!demo&&(!selection||!!motion);}
    if(id==='undo'){caption=demo?'下一幕':'撤销';disabled=!demo&&(!s.history.length||!!motion);}
    if(id==='back')disabled=!!demo||!s.departures.length||!!motion;
    if(id==='depart'){caption=s.stop===2?'再玩一次':'出发去'+(s.stop===0?'下一站':'终点');disabled=!!demo||!!motion||s.stop<2&&!canDepart(s);}
    if(id==='watch')caption=demo?(demo.playing?'暂停演示':demo.index>=story.length?'重看演示':'继续演示'):'看一遍';
    b.b.disabled=disabled;b.b.setAttribute('aria-label',caption);
    c.save();if(disabled)c.globalAlpha=.45;
    if(id==='exit'){card(b.x+12,b.y+10,b.w-24,b.h-20);label(caption,b.x+b.w/2,b.y+b.h/2,16,'#68492f');}
    else{card(b.x,b.y,b.w,b.h,id==='depart'||id==='watch');label(caption,b.x+b.w/2,b.y+b.h/2,17,id==='depart'||id==='watch'?'#fff0ca':'#68492f');}c.restore();
  }
}
function commit(action,text){
  const before=structuredClone(s);
  if(!act(s,action)){say('这里放不下，伙伴仍留在原位。');render();return false;}
  drag=null;selection=action.type==='rotate'?action.id:null;
  if(action.type==='depart')motion={before,elapsed:0,duration:1300};
  say(text??(action.type==='back'?'已完整回到出发前；先把长条拖回口袋，再换排。':action.type==='undo'?'已撤销，放心换个安排。':s.stop===2?'六位都已送达！关键是给下一站留下连通空位。':s.stop===1?'P、D坐原位；拖U、V试试能否上船。':'两位都能坐下，还要想一想下一站。'));
  render();return true;
}
const move=(id,x,y,r=0)=>({type:'move',id,pose:{x,y,r}});
const story=[
  [null,'先看一种安排：两位都坐得下。',2200],
  [move('Y',0,0),'Y下一站下船，先坐最上排。',1900],
  [move('P',0,1),'P去终点，坐第二排。本站恰好装满。',2500],
  [{type:'depart'},'到下一站，Y和C下船，P和D留在原位。',3100],
  [null,'空位被P隔成一条和一块；两位L都放不进去。',3500],
  [{type:'back'},'免费回上一站，完整恢复出发前的安排。',2300],
  [{type:'move',id:'Y',pose:null},'把Y暂时请回候船口袋。',1800],
  [move('P',0,0),'让去终点的P坐最上排。',2100],
  [move('Y',0,1),'让下一站下船的Y坐第二排。还是一样满。',2400],
  [{type:'depart'},'Y和C下船；这次留下的是连通空位。',3100],
  [move('U',0,1),'U坐左侧，底部转一个弯。',2200],
  [move('V',1,1,1),'V嵌进剩下的位置，两位都接上了。',2400],
  [{type:'depart'},'全员送达。同样是装满，先后安排决定能否接客。',3000],
];
function step(){
  if(!demo||demo.index>=story.length){if(demo)demo.playing=false;return;}
  motion=null;const [action,text]=story[demo.index++];if(action)commit(action,text);else say(text);
  demo.elapsed=0;if(demo.index===story.length)demo.playing=false;render();
}
function leaveDemo(){if(!demo)return;s=demo.saved;demo=null;selection=null;drag=null;motion=null;say('轮到你了，已恢复你看演示前的安排。');render();}
buttons.get('watch').b.onclick=()=>{
  if(demo){if(demo.index>=story.length){s=fresh();demo.index=0;demo.playing=true;step();}else demo.playing=!demo.playing;}
  else{demo={saved:structuredClone(s),index:0,elapsed:0,playing:true};s=fresh();selection=null;drag=null;motion=null;step();}render();
};
buttons.get('rotate').b.onclick=()=>{if(demo)return leaveDemo();if(selection&&!motion)commit({type:'rotate',id:selection},'已旋转；再拖动或点击空格落座。');};
buttons.get('undo').b.onclick=()=>{if(demo){demo.playing=false;step();}else if(!motion)commit({type:'undo'});};
buttons.get('back').b.onclick=()=>{if(!demo&&!motion)commit({type:'back'});};
buttons.get('depart').b.onclick=()=>{if(demo||motion)return;if(s.stop===2){s=fresh();say('再试一次：这次你会怎样安排？');render();}else commit({type:'depart'});};
buttons.get('exit').b.onclick=()=>location.assign('../../docs/game-design/research/competitors/competitor-comparison.html');
function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function preview(pt){
  if(pt.x<BX||pt.x>=BX+U*4||pt.y<BY||pt.y>=BY+U*4)return null;
  const id=drag?.id??selection;if(!id)return null;const grab=drag?.grab??[0,0];
  const pose={x:Math.floor((pt.x-BX)/U)-grab[0],y:Math.floor((pt.y-BY)/U)-grab[1],r:s.rotations[id]};
  return canPlace(s,id,pose)?pose:null;
}
canvas.onpointerdown=e=>{
  if(demo||motion||s.stop===2)return;const pt=point(e);
  for(const v of [...views].reverse())for(const cell of v.cells){
    if(pt.x>=v.x+cell[0]*v.u&&pt.x<v.x+(cell[0]+1)*v.u&&pt.y>=v.y+cell[1]*v.u&&pt.y<v.y+(cell[1]+1)*v.u){
      if(!v.editable){say(`${v.id}还没到站，坐在原位；可以免费回上一站改安排。`);render();return;}
      selection=v.id;drag={id:v.id,x:pt.x,y:pt.y,start:pt,grab:cell,moved:false,preview:null};canvas.setPointerCapture(e.pointerId);render();return;
    }
  }
  if(selection){const pose=preview(pt);if(pose)commit({type:'move',id:selection,pose});else{say('这个落点放不下；试试其他位置或回上一站。');render();}}
};
canvas.onpointermove=e=>{if(!drag)return;const p=point(e);Object.assign(drag,p);drag.moved ||= Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>6;drag.preview=preview(p);render();};
canvas.onpointerup=e=>{
  if(!drag)return;const p=point(e),d=drag,pose=preview(p);drag=null;
  if(d.moved){if(p.y>=488&&p.y<=576)commit({type:'move',id:d.id,pose:null});else if(pose)commit({type:'move',id:d.id,pose});else{say('放不下，已保留原位置。可以旋转，或回上一站改安排。');render();}}
  else{say(`已选${d.id}：可拖动、旋转，或点击空格落座。`);render();}
};
canvas.onpointercancel=()=>{drag=null;render();};
function pause(){drag=null;if(demo)demo.playing=false;render();}
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('keydown',e=>{if(e.key==='Escape')leaveDemo();if(e.key==='f'&&!e.repeat){if(document.fullscreenElement)document.exitFullscreen?.();else stage.requestFullscreen?.();}});
function tick(ms){
  if(motion){motion.elapsed+=ms;if(motion.elapsed>=motion.duration)motion=null;}
  if(demo?.playing){demo.elapsed+=ms;if(demo.elapsed>=story[Math.max(0,demo.index-1)][2]&&!motion)step();}
}
function frame(now){const dt=Math.min(100,now-last);last=now;if(motion||demo?.playing){tick(dt);render();}requestAnimationFrame(frame);}
window.advanceTime=ms=>{for(let left=ms;left>0;){const dt=Math.min(50,left);tick(dt);left-=dt;}last=performance.now();render();};
window.render_game_to_text=()=>JSON.stringify({stop:s.stop,placements:s.placements,rotations:s.rotations,selected:selection,history:s.history.length,canDepart:canDepart(s),message,moving:!!motion,mode:demo?'demonstration':'play',demo:demo?{step:demo.index,playing:demo.playing}:null,coordinates:'420x820; top-left origin; zero-based board cells',board:{x:BX,y:BY,u:U},pieces:views,buttons:[...buttons].map(([id,b])=>({id,x:b.x,y:b.y,w:b.w,h:b.h,disabled:b.b.disabled})),fits:s.stop===1?{U:fittingPoses(s,'U').length,V:fittingPoses(s,'V').length}:null,assets:{sky:!!sky.naturalWidth,paper:!!paper.naturalWidth}});
sky.onload=paper.onload=()=>render();document.fonts.ready.then(render);render();requestAnimationFrame(frame);
