import {orient,occupied,validPlacement,cabinsFor} from '../core.js';
import {experiments,make,act,done,stepsFor,levelFor,groups} from './model.js';
import {makePainter} from './paint.js';
const order=['UB','UK','PO','JS','IB','FR','CN','HX','TK','RR'];
const params=new URLSearchParams(location.search),id=experiments[params.get('id')]?params.get('id'):'UB',e=experiments[id];
const $=x=>document.getElementById(x),canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),body=makePainter(c),W=360;
let variant=false,plain=false,l=levelFor(id),a=make(id),selected=null,grab=[0,0],drag=null,views=[],demoIndex=-1,saved=null,caption=e.goal;
const photo=new Image();photo.src='../../assets/art/journal-source/album/handmade/mint-postcard.png';photo.onload=render;
$('kind').textContent=`${String(order.indexOf(id)+1).padStart(2,'0')} / 10 · ${e.kind}`;$('title').textContent=e.title;$('goal').textContent=e.goal;
$('chooser').innerHTML=order.map(k=>`<option value="${k}" ${k===id?'selected':''}>${String(order.indexOf(k)+1).padStart(2,'0')} · ${experiments[k].title}</option>`).join('');$('chooser').onchange=()=>location.assign(`?id=${$('chooser').value}`);
$('exit').href=`../../docs/game-design/research/competitors/competitor-deep-dive.html#${id}`;$('continue').href=`?id=${order[(order.indexOf(id)+1)%10]}`;
function text(s,x,y,size=14,color='#f5e0ba'){c.font=`${size}px Journal,serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);}
function box(x,y,w,h,color,r=10){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();}
function geometry(){const u=id==='JS'?58:Math.min(l.cabin?54:60,288/l.width);return {x:(W-(id==='JS'?5:l.width)*u)/2,y:44,u};}
function trayY(){return l.height===3?250:300;}
function render(){
 const H=id==='JS'?430:trayY()+130;if(canvas.height!==H*2)canvas.height=H*2;
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);views=[];const b=geometry();
 if(id==='JS'){
  box(20,12,320,318,'#ead7b2');text('拼对相邻碎片，会变成同一组',180,29,14,'#674b31');
  for(let y=0;y<4;y++)for(let x=0;x<5;x++)box(b.x+x*b.u+1,b.y+y*b.u+1,b.u-2,b.u-2,'#8b65452a',5);
  const gs=groups(a);for(const [key,pos] of Object.entries(a.tiles)){const n=Number(key),x=b.x+pos[0]*b.u,y=b.y+pos[1]*b.u,chosen=selected!==null&&gs.find(g=>g.includes(Number(selected)))?.includes(n);c.save();c.shadowColor='#39251155';c.shadowBlur=4;box(x+1,y+1,b.u-2,b.u-2,'#f7eccf',4);c.shadowBlur=0;if(photo.naturalWidth){const sw=photo.width/3,sh=photo.height/2;c.drawImage(photo,n%3*sw,Math.floor(n/3)*sh,sw,sh,x+2,y+2,b.u-4,b.u-4);}if(chosen){c.strokeStyle='#9c5b2a';c.lineWidth=3;c.strokeRect(x+1,y+1,b.u-2,b.u-2);}c.restore();views.push({id:n,x,y,u:b.u,cells:[[0,0]]});}
  text(`目前 ${gs.length} 组 · 整组可以搬家`,180,302,15,'#674b31');
  box(52,347,256,72,'#f1dfbd');if(photo.naturalWidth)c.drawImage(photo,63,355,93,55);text('这趟旅途的原照片',238,370,13,'#674b31');text('可直接返回，不扣奖励',238,393,11,'#674b31');
 }else{
  const cabins=cabinsFor(l);text(l.gears?'两舱反向联动':cabins.length?'借船舱转身':'把伙伴都安顿进来',180,19,16);
  for(const [x,y]of l.board){box(b.x+x*b.u,b.y+y*b.u,b.u,b.u,'#d7b484',5);box(b.x+x*b.u+2,b.y+y*b.u+2,b.u-4,b.u-4,'#426369',4);}
  for(const [i,cb]of cabins.entries()){c.strokeStyle=a.heldCabin===i?'#f7cf6e':'#e0b77f';c.lineWidth=a.heldCabin===i?4:2;c.setLineDash([5,4]);c.strokeRect(b.x+cb.x*b.u-3,b.y+cb.y*b.u-3,cb.size*b.u+6,cb.size*b.u+6);c.setLineDash([]);const cx=b.x+(cb.x+cb.size/2)*b.u,cy=b.y+cb.size*b.u+20;box(cx-46,cy-12,92,24,'#f0d9af');text((cabins.length>1?(i===0?'左舱':'右舱'):'转身舱')+(a.heldCabin===i?' · 固定':''),cx,cy,13,'#5d422e');}
  if(l.seats)for(const p of l.pieces){const pose=l.seats[p.id];body(p,orient(p.cells,pose.r),b.x+pose.x*b.u,b.y+pose.y*b.u,b.u,{goal:true});}
  const ty=trayY();box(15,ty,330,126,'#80563e',15);c.setLineDash([3,4]);c.strokeStyle='#d5b083';c.strokeRect(22,ty+7,316,111);c.setLineDash([]);text('候船口袋 · 可以暂时放回来',180,ty+19,14);
  for(const [i,p]of l.pieces.entries()){const pose=a.placements[p.id],cells=orient(p.cells,pose?.r??a.rotations[p.id]);const u=pose?b.u:Math.min(22,70/(Math.max(...cells.map(v=>v[0]))+1),64/(Math.max(...cells.map(v=>v[1]))+1));const cols=l.pieces.length<=2?2:4;const center=15+330/cols*(i+.5),x=pose?b.x+pose.x*b.u:center-(Math.max(...cells.map(v=>v[0]))+1)*u/2,y=pose?b.y+pose.y*b.u:ty+40;const v={id:p.id,x,y,u,cells,placed:!!pose};views.push(v);body(p,cells,x,y,u,{chosen:selected===p.id,plain:id==='CN'&&plain});if(!pose)text(plain?p.id:p.name,center,ty+110,10);}
  if(l.ports){const arrows=['↑','→','↓','←'];for(let i=0;i<2;i++){box(30+i*160,217,140,28,'#efdbb5');text(`舱印 ${arrows[a.cabinTurns[i]]}  目标 →`,100+i*160,231,14,'#5d422e');}}
  if(drag?.moved){const p=l.pieces.find(p=>p.id===drag.id),pose=preview(drag.point);if(pose)body(p,orient(p.cells,pose.r),b.x+pose.x*b.u,b.y+pose.y*b.u,b.u,{alpha:.45,chosen:true,plain});}
 }
 $('message').textContent=caption;$('undo').disabled=!a.history.length;$('rotate').disabled=!selected||id==='JS'||l.pieces?.find(p=>p.id===selected)?.heavy||l.pieces?.find(p=>p.id===selected)?.locked;
 $('bag').disabled=id==='JS'||!a.placements?.[selected]||l.pieces?.find(p=>p.id===selected)?.locked;
 $('selection').textContent=id==='JS'?'拖动任一碎片；已拼对的小组会一起移动':selected?`${plain?selected:l.pieces.find(p=>p.id===selected).name}已选中 · 可拖动或点落点`:'拖动伙伴，或选中后点格子';
 $('finish').classList.toggle('show',done(id,a,variant));$('finish-text').textContent=id==='CN'&&plain?'全部拼块已填入。':id==='JS'?'这张照片，重新完整了。':id==='RR'?'两枚舱印都对齐了。':'都坐好了，是你安排出来的。';
 $('watch').textContent=demoIndex<0?'逐步看参考解':demoIndex>=stepsFor(id,variant).length?'回到我的安排':`下一帧 ${demoIndex+1}/${stepsFor(id,variant).length}`;
 $('reset').textContent=demoIndex>=0?'结束演示，回到我的安排':'重新试';
 for(let i=0;i<(l.cabins?.length??(l.cabin?1:0));i++){const h=$('hold'+i);if(h)h.textContent=a.heldCabin===i?`松开${i===0?'左':'右'}舱`:`固定${i===0?'左':'右'}舱`;}
}
function restore(){if(saved){a=saved;saved=null;}demoIndex=-1;selected=null;drag=null;caption='回到你刚才的安排，继续试试看。';}
function commit(action,note){if(demoIndex>=0)restore();const ok=act(id,a,action,variant);caption=ok?(note??(done(id,a,variant)?'完成了！愿意再试一题吗？':'这一步已生效，可以免费撤销。')):action.type==='turn'?'这次不能转：检查是否有伙伴跨在舱边，或该舱已固定。':'这里放不下，原来的安排保留。';render();return ok;}
function point(event){const r=canvas.getBoundingClientRect();return {x:(event.clientX-r.left)*W/r.width,y:(event.clientY-r.top)*(canvas.height/2)/r.height};}
function cell(pt){const b=geometry();return [Math.floor((pt.x-b.x)/b.u),Math.floor((pt.y-b.y)/b.u)];}
function preview(pt){if(!selected)return null;const xy=cell(pt),pose={x:xy[0]-grab[0],y:xy[1]-grab[1],r:a.rotations[selected]};return validPlacement(l,a.placements,selected,pose)?pose:null;}
canvas.onpointerdown=event=>{event.preventDefault();if(demoIndex>=0){restore();render();}const pt=point(event);for(const v of [...views].reverse())for(const xy of v.cells)if(pt.x>=v.x+xy[0]*v.u&&pt.x<v.x+(xy[0]+1)*v.u&&pt.y>=v.y+xy[1]*v.u&&pt.y<v.y+(xy[1]+1)*v.u){selected=v.id;grab=xy;drag={id:v.id,start:pt,point:pt,moved:false};canvas.setPointerCapture(event.pointerId);render();return;}
 if(selected!==null){if(id==='JS'){const xy=cell(pt);commit({type:'photo',id:selected,x:xy[0],y:xy[1]});}else{const pose=preview(pt);if(pose)commit({type:'move',id:selected,pose});else{caption='这个落点放不下。可以转身或换个位置。';render();}}}};
canvas.onpointermove=event=>{if(!drag)return;const pt=point(event);drag.point=pt;drag.moved||=Math.hypot(pt.x-drag.start.x,pt.y-drag.start.y)>6;render();};
canvas.onpointerup=event=>{if(!drag)return;const d=drag,pt=point(event);drag=null;if(d.moved){if(id==='JS'){const xy=cell(pt);commit({type:'photo',id:d.id,x:xy[0],y:xy[1]});}else if(pt.y>=trayY())commit({type:'move',id:d.id,pose:null});else{const pose=preview(pt);if(pose)commit({type:'move',id:d.id,pose});else{caption='落点不合适，伙伴留在原位。';render();}}}else render();};
canvas.onpointercancel=()=>{drag=null;render();};window.addEventListener('blur',()=>{drag=null;render();});
$('rotate').onclick=()=>commit({type:'rotate',id:selected});$('bag').onclick=()=>commit({type:'move',id:selected,pose:null});$('undo').onclick=()=>commit({type:'undo'});
$('reset').onclick=()=>{if(demoIndex>=0)restore();else{a=make(id,variant);selected=null;drag=null;caption=e.goal;}render();};$('hint').onclick=()=>{caption=e.hint;render();};
$('watch').onclick=()=>{if(demoIndex<0){saved=structuredClone(a);a=make(id,variant);selected=null;demoIndex=0;caption='参考解开始。继续点按钮看变化；结束后恢复你的安排。';}else if(demoIndex>=stepsFor(id,variant).length)restore();else{const s=stepsFor(id,variant)[demoIndex++];const ok=act(id,a,s,variant);caption=ok?s.text:'参考解异常，请重新开始。';}render();};
if(e.trap){$('trap').hidden=false;$('trap').onclick=()=>{if(demoIndex>=0)restore();a=make(id,variant);selected=null;commit(e.trap,e.trap.text);};}
if(['CN','TK'].includes(id)){$('variant').hidden=false;$('variant').textContent=id==='CN'?'切换到素色拼块':'换到第二艘船（重新开始）';$('variant').onclick=()=>{if(demoIndex>=0)restore();if(id==='CN'){plain=!plain;$('variant').textContent=plain?'切回伙伴形象':'切换到素色拼块';caption='只换外观，保留同一局的全部安排。';}else{variant=!variant;l=levelFor(id,variant);a=make(id,variant);selected=null;$('variant').textContent=variant?'回第一艘船（重新开始）':'换到第二艘船（重新开始）';caption='还是这四位伙伴，换个轮廓重新想。';}render();};}
if(id==='JS'){$('rotate').hidden=true;$('bag').hidden=true;$('exit').textContent='跳过拼照，返回研究卡';}
if(l.cabin)cabinsFor(l).forEach((_,i)=>{const b=document.createElement('button');b.id='turn'+i;b.className='primary';b.textContent=`转${cabinsFor(l).length===1?'船':i===0?'左':'右'}舱 ↻`;b.onclick=()=>commit({type:'turn',index:i});$('mechanics').append(b);if(l.clutch){const h=document.createElement('button');h.id='hold'+i;h.onclick=()=>commit({type:'hold',index:i});$('mechanics').append(h);}});
window.render_game_to_text=()=>JSON.stringify({id,variant,plain,complete:done(id,a,variant),selected,message:caption,demonstration:demoIndex,state:a,board:geometry(),views,photoReady:photo.naturalWidth>0});window.advanceTime=()=>render();
document.fonts.ready.then(render);render();
