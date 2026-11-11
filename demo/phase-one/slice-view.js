// A small functional view for the five-station development slice. Rules and
// ownership stay in games/journey; all hit regions come from the painted layout.
export const WIDTH=360,HEIGHT=390;
// Introductory slice uses the same exported shell aperture as formal packing.
// The view test checks this small metadata projection against production specs.
export const OPENING_HULL_SPEC=Object.freeze({width:768,height:676,aperture:{x:.181818,y:.326761,width:.632231,height:.502347}});
const ink='#59432e',cream='#f2e0bc',colors=['#aec99d','#e5c077','#bcb1cc','#d4a48e'];
const within=(p,r)=>{
 if(p.x<r.x||p.x>r.x+r.w||p.y<r.y||p.y>r.y+r.h)return false;
 if(!r.polygon)return true;
 let sign=0;for(let i=0;i<r.polygon.length;i++){const a=r.polygon[i],b=r.polygon[(i+1)%r.polygon.length],cross=(b[0]-a[0])*(p.y-a[1])-(b[1]-a[1])*(p.x-a[0]);if(Math.abs(cross)<1e-7)continue;if(sign&&Math.sign(cross)!==sign)return false;sign=Math.sign(cross);}return true;
};
export function boardHeight(game){
 if(game.kind==='signal')return 340;
 if(game.kind==='packing'||game.kind==='bridge')return 430;
 if(game.kind==='convoy')return Math.max(HEIGHT,32+Math.min(54,280/game.level.w)*game.level.h+32+42+game.level.order.length*22);
 return HEIGHT;
}
export const hitAt=(diagram,p)=>[...diagram.hits].reverse().find(r=>within(p,r))??null;
function text(c,t,x,y,size=14,color=ink){c.font=`${size}px "Songti SC",serif`;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;const m=c.measureText(t);const offset=m.actualBoundingBoxAscent-m.actualBoundingBoxDescent;c.fillText(t,x,y+(Number.isFinite(offset)?offset/2:size*.33));}
function panel(c,x,y,w,h,paper,dark=false){c.save();c.beginPath();c.roundRect(x,y,w,h,12);c.fillStyle=dark?'#76523a':cream;c.fill();c.clip();if(paper){c.globalAlpha=dark?.15:.48;c.drawImage(paper,x,y,w,h);}c.restore();c.strokeStyle=dark?'#bd9460':'#a98b5d';c.lineWidth=1.5;c.stroke();}
function line(c,x1,y1,x2,y2,color,width=2){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();}
function crew(c,cells,x,y,u,color,selected){
 c.save();c.fillStyle=color;c.shadowColor='#49382d44';c.shadowBlur=4;c.shadowOffsetY=2;
 c.beginPath();for(const [a,b]of cells)c.rect(x+a*u,y+b*u,u+.4,u+.4);c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 const occupied=new Set(cells.map(p=>p.join(',')));
 c.strokeStyle=selected?'#f8e2a6':'#76866d';c.lineWidth=selected?3:1.4;
 for(const [a,b]of cells)for(const [dx,dy,edge]of [[0,-1,[0,0,1,0]],[1,0,[1,0,1,1]],[0,1,[1,1,0,1]],[-1,0,[0,1,0,0]]])if(!occupied.has([a+dx,b+dy].join(','))){c.beginPath();c.moveTo(x+(a+edge[0])*u,y+(b+edge[1])*u);c.lineTo(x+(a+edge[2])*u,y+(b+edge[3])*u);c.stroke();}
 const mx=cells.reduce((s,p)=>s+p[0],0)/cells.length,my=cells.reduce((s,p)=>s+p[1],0)/cells.length;
 const face=cells.reduce((a,b)=>Math.hypot(b[0]-mx,b[1]-my)<Math.hypot(a[0]-mx,a[1]-my)?b:a);
 const fx=x+(face[0]+.5)*u,fy=y+(face[1]+.5)*u;
 c.fillStyle='#4b5844';for(const dx of [-u*.11,u*.11]){c.beginPath();c.ellipse(fx+dx,fy-u*.04,u*.035,u*.055,0,0,Math.PI*2);c.fill();}
 c.beginPath();c.arc(fx,fy+u*.03,u*.09,.15,Math.PI-.15);c.strokeStyle='#56634c';c.lineWidth=1.2;c.stroke();c.fillStyle='#d59c88';for(const dx of [-u*.20,u*.20]){c.beginPath();c.ellipse(fx+dx,fy+u*.10,u*.06,u*.035,0,0,Math.PI*2);c.fill();}c.restore();
}
function packing(c,g,s,a,ui,d){
 const l=g.level,smallHull=l.width===2&&l.height===2;
 let u=Math.min(58,280/l.width,232/l.height),grid={x:(WIDTH-l.width*u)/2,y:34,u,cols:l.width,rows:l.height};
 const hull=smallHull?a.get('hull'):null;
 if(smallHull){
  const spec=OPENING_HULL_SPEC,w=320,h=w*spec.height/spec.width,ship={x:(WIDTH-w)/2,y:(304-h)/2,w,h},ap=spec.aperture;
  const aperture={x:ship.x+ap.x*w,y:ship.y+ap.y*h,w:ap.width*w,h:ap.height*h};
  u=Math.min(aperture.w/l.width,aperture.h/l.height);grid={x:aperture.x+(aperture.w-l.width*u)/2,y:aperture.y+(aperture.h-l.height*u)/2,u,cols:l.width,rows:l.height};
  d.ship=ship;d.aperture=aperture;
  if(hull)c.drawImage(hull,ship.x,ship.y,w,h);
 }
 d.grid=grid;
 if(!hull)panel(c,grid.x-14,grid.y-26,l.width*u+28,l.height*u+40,a.get('paper'));
 for(const [x,y]of l.board){c.fillStyle='#406363';c.fillRect(grid.x+x*u,grid.y+y*u,u,u);c.strokeStyle='#84958b';c.strokeRect(grid.x+x*u,grid.y+y*u,u,u);d.cells.push({x,y,cx:grid.x+(x+.5)*u,cy:grid.y+(y+.5)*u});}
 d.hits.push({type:'grid',...grid,w:l.width*u,h:l.height*u});
 d.cabins=g.rules.cabinsFor(l).map((cab,index)=>{const status=g.rules.cabinTurnStatus(l,s,index);return {index,id:cab.id??String(index),x:grid.x+cab.x*u,y:grid.y+cab.y*u,w:cab.size*u,h:cab.size*u,cx:grid.x+(cab.x+cab.size/2)*u,cy:grid.y+(cab.y+cab.size/2)*u,turns:s.cabinTurns[index],held:s.heldCabin===index,...status};});
 function paintPieces(state,ghost=false){l.pieces.forEach((p,i)=>{const pose=state.placements[p.id];if(!pose)return;const cells=g.rules.orient(p.cells,pose.r);c.save();if(ghost)c.globalAlpha=.48;crew(c,cells,grid.x+pose.x*u,grid.y+pose.y*u,u,colors[i%4],ui.selected===p.id);c.restore();
  if(ghost)return;
  for(const [x,y]of cells)d.hits.push({type:p.locked?'fixed-piece':'piece',id:p.id,placed:true,locked:!!p.locked,heavy:!!p.heavy,x:grid.x+(pose.x+x)*u,y:grid.y+(pose.y+y)*u,w:u,h:u});
  if(p.locked||p.heavy){const [x,y]=cells[0],cx=grid.x+(pose.x+x+.5)*u,cy=grid.y+(pose.y+y)*u+9;c.fillStyle='#f7e4bc';c.fillRect(cx-15,cy-7,30,14);text(c,p.locked?'固定':'重型',cx,cy,10);}
 });}
 paintPieces(s);
 for(const cab of d.cabins){c.save();c.strokeStyle=cab.held?'#795d49':'#dfbb73';c.lineWidth=3;c.setLineDash([7,4]);c.strokeRect(cab.x+2,cab.y+2,cab.w-4,cab.h-4);c.restore();text(c,`舱${cab.index+1} · ${cab.turns*90}°`,cab.cx,cab.y-10,11);}
 if(ui.cabinPreview){const preview=ui.cabinPreview;d.preview={index:preview.index,valid:!!preview.state,reason:preview.reason??null};if(preview.state)paintPieces(preview.state,true);const cab=d.cabins[preview.index];if(cab){c.strokeStyle=preview.state?'#f4d783':'#b36d55';c.lineWidth=4;c.strokeRect(cab.x+4,cab.y+4,cab.w-8,cab.h-8);}text(c,preview.state?'转后预览 · 确认后才改变局面':'当前无法转舱',180,292,13);}
 const tray={x:22,y:318,w:316,h:100};d.tray=tray;panel(c,tray.x,tray.y,tray.w,tray.h,a.get('paper'),true);text(c,'候船口袋',180,tray.y+13,14,'#fae6bd');
 const loose=l.pieces.filter(p=>!s.placements[p.id]),pageCount=Math.max(1,Math.ceil(loose.length/3)),page=Math.max(0,Math.min(ui.packingPage??0,pageCount-1)),visible=loose.slice(page*3,page*3+3);d.page={page,pageCount,ids:visible.map(p=>p.id)};
 visible.forEach((p,i)=>{const cells=g.rules.orient(p.cells,s.rotations[p.id]),cw=Math.max(...cells.map(q=>q[0]))+1,ch=Math.max(...cells.map(q=>q[1]))+1,unit=Math.min(28,76/cw,48/ch),w=cw*unit,h=ch*unit,cx=180+(i-(visible.length-1)/2)*100,cy=365;crew(c,cells,cx-w/2,cy-h/2,unit,colors[l.pieces.indexOf(p)%4],ui.selected===p.id);d.hits.push({type:'piece',id:p.id,heavy:!!p.heavy,x:cx-44,y:338,w:88,h:56,cx,cy});text(c,`${p.id}${p.heavy?' · 重型':''}`,cx,397,12,'#fae6bd');});
 if(pageCount>1)text(c,`${page+1} / ${pageCount}`,180,410,10,'#fae6bd');
 d.note=l.cabin?'固定伙伴随舱转动；重型伙伴可移动，不能单独转向。':'选中伙伴，再拖入或点选船舱落点；填满即可出发。';
}
function jigsaw(c,g,s,a,ui,d){
 const l=g.level,picture=a.get('picture'),aspect=(picture?.naturalWidth??picture?.width??4)/(picture?.naturalHeight??picture?.height??5),height=Math.min(230,240/aspect),width=height*aspect,frame={x:(WIDTH-width)/2,y:14,width,height};d.frame=frame;
 panel(c,frame.x-10,frame.y-7,frame.width+20,frame.height+14,a.get('paper'));
 const sx=frame.width/l.cols,sy=frame.height/l.rows;
 function piece(p,cx,cy,ux,uy,turn){c.save();c.translate(cx,cy);c.rotate(turn*Math.PI/2);c.scale(ux,uy);c.translate(-p.col-.5,-p.row-.5);c.beginPath();for(const [method,...args]of g.rules.piecePath(l,p.id))c[method](...args);c.save();c.clip();if(picture)c.drawImage(picture,0,0,l.cols,l.rows);c.restore();c.strokeStyle='#99784d';c.lineWidth=1.1/Math.min(ux,uy);c.stroke();c.restore();}
 for(const p of l.pieces){const cx=frame.x+(p.col+.5)*sx,cy=frame.y+(p.row+.5)*sy;d.cells.push({row:p.row,col:p.col,cx,cy});
  c.save();c.translate(frame.x,frame.y);c.scale(sx,sy);c.beginPath();for(const [method,...args]of g.rules.piecePath(l,p.id))c[method](...args);c.strokeStyle='#ad9366';c.lineWidth=1/sx;c.stroke();c.restore();
  if(s.pieces[p.id].placed)piece(p,cx,cy,sx,sy,0);
 }
 if(ui.reference&&picture){c.drawImage(picture,frame.x,frame.y,frame.width,frame.height);text(c,'完整参考图',180,257,13);}
 d.hits.push({type:'grid',x:frame.x,y:frame.y,w:frame.width,h:frame.height});
 const tray={x:22,y:278,w:316,h:104};d.tray=tray;panel(c,tray.x,tray.y,tray.w,tray.h,a.get('paper'),true);text(c,'待拼碎片',180,291,14,'#fae6bd');
 const page=g.rules.candidatePage(l,s);d.page=page;const slot=(tray.w-16)/Math.max(1,l.pageSize);
 page.ids.forEach((id,i)=>{const p=l.pieces.find(p=>p.id===id),cx=180+(i-(page.ids.length-1)/2)*slot,cy=335,ratio=sy/sx,unit=Math.min(42,(slot-14)/(1.46*Math.max(1,ratio)),52/(1.46*Math.max(1,ratio)));piece(p,cx,cy,unit,unit*ratio,s.pieces[id].turn);if(ui.selected===id){c.strokeStyle='#f6d991';c.lineWidth=2;c.strokeRect(cx-slot/2+5,307,slot-10,57);}d.hits.push({type:'piece',id,x:cx-slot/2+7,y:306,w:slot-14,h:60,cx,cy});});
 if(page.pageCount>1)text(c,`${page.page+1} / ${page.pageCount}`,180,373,11,'#fae6bd');
 d.note=ui.reference?'参考图可免费随时查看；收起后继续原局面。':'按图像和边缘归位；已拼片固定，撤销可取回刚放的片。';
}
function convoy(c,g,s,a,ui,d){
 const l=g.level,u=Math.min(54,280/l.w),grid={x:(360-l.w*u)/2,y:32,u,cols:l.w,rows:l.h};d.grid=grid;
 panel(c,grid.x-10,grid.y-12,l.w*u+20,l.h*u+24,a.get('paper'));
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const cx=grid.x+(x+.5)*u,cy=grid.y+(y+.5)*u;d.cells.push({x,y,cx,cy});c.strokeStyle='#bca682';c.lineWidth=.7;c.strokeRect(cx-u/2,cy-u/2,u,u);const mask=l.fixed[`${x},${y}`]??s.tracks[`${x},${y}`]??0;for(const [bit,dx,dy]of [[1,0,-1],[2,1,0],[4,0,1],[8,-1,0]])if(mask&bit){line(c,cx,cy,cx+dx*u/2,cy+dy*u/2,'#6f5238',12);line(c,cx,cy,cx+dx*u/2,cy+dy*u/2,'#d7ad66',7);}}
 for(const [x,y]of l.blocks){const crate=a.get('crate');if(crate)c.drawImage(crate,grid.x+x*u+5,grid.y+y*u+4,u-10,u-8);else {c.fillStyle='#9d7c4d';c.fillRect(grid.x+x*u+8,grid.y+y*u+8,u-16,u-16);}}
 const result=s.report,frame=result?.frames?.[Math.min(ui.runFrame??0,result.frames.length-1)];
 d.ships=[];
 for(const b of frame?.boats??l.ships){
  if(b.arrived)continue;
  const cx=grid.x+(b.x+.5)*u,cy=grid.y+(b.y+.5)*u,boat=a.get('boat'),w=u*.86,h=w*(boat?.naturalHeight??boat?.height??151)/(boat?.naturalWidth??boat?.width??256),letter=b.id.toUpperCase(),badge={x:cx-9,y:cy-u*.29-9,w:18,h:18};
  d.ships.push({id:b.id,letter,cx,cy,x:cx-w/2,y:cy-h/2,w,h,badge});
  if(boat)c.drawImage(boat,cx-w/2,cy-h/2,w,h);else text(c,'◆',cx,cy,24,'#6c8d72');
  c.beginPath();c.arc(cx,cy-u*.29,9,0,Math.PI*2);c.fillStyle='#fff0cd';c.fill();c.strokeStyle='#795b38';c.lineWidth=1;c.stroke();text(c,letter,cx,cy-u*.29,14);
 }
 text(c,'归队',grid.x+(l.exit.x+.5)*u,grid.y+(l.exit.y+.5)*u,13,'#65462c');
 d.hits.push({type:'grid',...grid,w:l.w*u,h:l.h*u});
 if(ui.stroke?.length>1)for(let i=1;i<ui.stroke.length;i++){const [x,y]=ui.stroke[i-1],[xx,yy]=ui.stroke[i];line(c,grid.x+(x+.5)*u,grid.y+(y+.5)*u,grid.x+(xx+.5)*u,grid.y+(yy+.5)*u,'#b57e44aa',7);}
 const orderY=grid.y+l.h*u+28,orderHeight=42+l.order.length*22;d.order={x:35,y:orderY,w:290,h:orderHeight};panel(c,35,orderY,290,orderHeight,a.get('paper'));text(c,'归队次序',180,orderY+17,13);l.order.forEach((id,i)=>{const ship=l.ships.find(b=>b.id===id);text(c,`${i+1} · ${id.toUpperCase()} ${ship.name}`,180,orderY+42+i*22,14);});
 d.note=result?.error?.message??'沿相邻格铺轨，绕开货箱；点「试运行」检查能否归队。';
}
function polygon(c,points,fill,stroke='#886d49'){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
function bridge(c,g,s,a,ui,d){
 const r=g.rules,yaw=Number.isFinite(ui.bridgeYaw)?ui.bridgeYaw:0,co=Math.cos(yaw),si=Math.sin(yaw),u=33;
 const project=(x,y,z)=>{const xx=(x-1.5)*co-(y-1.5)*si,yy=(x-1.5)*si+(y-1.5)*co;return [180+(xx-yy)*u,131+(xx+yy)*u*.5-z*31];};
 d.camera={yaw};d.observation={x:22,y:8,w:316,h:208};d.project={x:180,y:131,u,v:u*.5,z:31,yaw};panel(c,22,8,316,208,a.get('paper'));
 const inspected=r.inspect(s),route=new Set(inspected.lower.route.map(cell=>cell.join(',')));
 for(let x=0;x<3;x++)for(let y=0;y<3;y++){polygon(c,[project(x,y,0),project(x+1,y,0),project(x+1,y+1,0),project(x,y+1,0)],ui.bridgeLower&&route.has(`${x},${y}`)?'#c1d2c5':'#e8cfa6');const [cx,cy]=project(x+.5,y+.5,0);d.cells.push({x,y,cx,cy});}
 const items=[];for(const id of r.IDS)for(const cell of r.cells(s,id))items.push({id,cell});
 function drawVoxels(list,at,{hits=false,angle=0,lowerOnly=false}={}){
  const cos=Math.cos(angle),sin=Math.sin(angle),depth=([x,y,z])=>(x*(cos+sin)+y*(cos-sin))+z*.04,visible=list.filter(item=>!lowerOnly||item.cell[2]===0),occupied=new Set(visible.map(item=>item.cell.join(',')));
  visible.sort((a,b)=>depth(a.cell)-depth(b.cell));
  function face(id,points,fill){polygon(c,points,fill,ui.selected===id?'#795233':'#886d49');if(hits){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);d.hits.push({type:'piece',id,placed:true,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),cx:xs.reduce((a,b)=>a+b)/4,cy:ys.reduce((a,b)=>a+b)/4,polygon:points});}}
  for(const {id,cell:[x,y,z]}of visible){const tint=colors[r.IDS.indexOf(id)%4],xs=cos+sin>=0?1:0,ys=cos-sin>=0?1:0;c.save();if(ui.selected&&ui.selected!==id)c.globalAlpha=.83;
   if(!occupied.has([x+(xs?1:-1),y,z].join(',')))face(id,[at(x+xs,y,z),at(x+xs,y+1,z),at(x+xs,y+1,z+1),at(x+xs,y,z+1)],'#ab925e');
   if(!occupied.has([x,y+(ys?1:-1),z].join(',')))face(id,[at(x,y+ys,z),at(x+1,y+ys,z),at(x+1,y+ys,z+1),at(x,y+ys,z+1)],'#c1ad7b');
   if(!occupied.has([x,y,z+1].join(',')))face(id,[at(x,y,z+1),at(x+1,y,z+1),at(x+1,y+1,z+1),at(x,y+1,z+1)],tint);
   c.restore();
  }
 }
 drawVoxels(items,project,{hits:true,angle:yaw,lowerOnly:ui.bridgeLower});
 for(const rt of g.level.routes)for(const [index,[x,y]]of [rt.start,rt.end].entries()){const [cx,cy]=project(x+.5,y+.5,rt.z);text(c,`${rt.key==='lower'?'下':'上'}${index?'终':'起'}`,cx,cy+(rt.key==='lower'?12:-13),10);}
 text(c,ui.bridgeLower?`下层空路 · ${inspected.lower.ok?'已连通':'未连通'}`:'拖动空白转动视角 · 点已放构件转向',180,203,12);
 const mini={x:22,y:244,u:56};d.anchorGrid=mini;text(c,'放置锚点',106,231,12);text(c,'构件',270,231,12);
 for(let y=0;y<3;y++)for(let x=0;x<3;x++){const cx=mini.x+(x+.5)*mini.u,cy=mini.y+(y+.5)*mini.u,used=items.find(item=>item.cell[0]===x&&item.cell[1]===y&&item.cell[2]===0);c.fillStyle=used?colors[r.IDS.indexOf(used.id)%4]:route.has(`${x},${y}`)?'#d7e0ce':'#f2dfb9';c.fillRect(cx-26,cy-26,52,52);c.strokeStyle='#987b55';c.strokeRect(cx-26,cy-26,52,52);if(used)text(c,used.id,cx,cy,14);d.hits.push({type:'bridge-cell',gx:x,gy:y,x:cx-28,y:cy-28,w:56,h:56});d.cells.push({x,y,cx,cy,anchor:true});}
 const tray={x:202,y:241,w:136,h:176};d.tray=tray;panel(c,tray.x,tray.y,tray.w,tray.h,a.get('paper'),true);
 r.IDS.forEach((id,i)=>{const cx=248,cy=271+i*56,body=r.ORIENTATIONS[id][s.turns[id]],raw=(x,y,z)=>[(x-y)*12,(x+y)*6-z*12],corners=body.flatMap(([x,y,z])=>[[x,y,z],[x+1,y,z],[x,y+1,z],[x+1,y+1,z+1]].map(p=>raw(...p))),midX=(Math.min(...corners.map(p=>p[0]))+Math.max(...corners.map(p=>p[0])))/2,midY=(Math.min(...corners.map(p=>p[1]))+Math.max(...corners.map(p=>p[1])))/2,at=(x,y,z)=>{const [px,py]=raw(x,y,z);return[cx+px-midX,cy+py-midY];};drawVoxels(body.map(cell=>({id,cell})),at);text(c,id,310,cy-6,13,'#ffe4bc');if(s.poses[id])text(c,'已放',310,cy+9,10,'#ffe4bc');if(ui.selected===id){c.strokeStyle='#efcd89';c.lineWidth=2;c.strokeRect(207,cy-26,126,52);}d.hits.push({type:'piece',id,x:207,y:cy-28,w:126,h:56,cx,cy});});
 d.note=s.report?`上层${s.report.upper.ok?'已通':'未通'} · 下层${s.report.lower.ok?'已通':'未通'} · 使用全部构件后试跑`:'上层连接东西桥头，下层连接南北入口；空路可以绕行。';
}
const symbols=['☾','☀','★','≈','♧','◇'];
function signal(c,g,s,a,ui,d,trayPage,layout){
 const r=g.rules,u=layout?.unit??28,paper=layout?.paper??{x:26,y:12,w:308,h:196};
 const cols=paper.w/u,rows=paper.h/u;d.grid={...paper,u,cols,rows,camera:s.camera};
 const feedback=s.report&&!s.report.ok&&r.readFeedback(s.report);
 const frame=layout?.paper??{x:16,y:3,w:328,h:214};
 panel(c,frame.x,frame.y,frame.w,frame.h,a.get('paper'));
 c.save();c.beginPath();c.rect(paper.x,paper.y,paper.w,paper.h);c.clip();c.fillStyle='#e9d7b3';c.fillRect(paper.x,paper.y,paper.w,paper.h);
 if(layout&&a.get('paper')){c.save();c.globalAlpha=.48;c.drawImage(a.get('paper'),paper.x,paper.y,paper.w,paper.h);c.restore();}
 for(let x=0;x<=cols;x++)for(let y=0;y<=rows;y++){c.fillStyle='#b99e73';c.beginPath();c.arc(paper.x+x*u,paper.y+y*u,layout?.dots??1,0,Math.PI*2);c.fill();}
 const glyphColors=layout?['#76537d','#8d5b27','#57683e','#8a4437','#416a6b','#795a29']:['#8b6b92','#af7f46','#7b8864','#a56a57','#628386','#977841'];
 function card(id,turn,x,y,unit,ghost=false){
  const cs=r.shape(id,turn),w=(2+turn%2)*unit,h=(3-turn%2)*unit;
  c.fillStyle='#faedcc';c.fillRect(x+1,y+1,w-2,h-2);
  const hinted=ui.signalStep?.id===id||ui.guide?.id===id;
  c.strokeStyle=hinted?'#356b61':ui.selected===id?'#7b4b28':'#a4855a';
  c.lineWidth=hinted||ui.selected===id?2.5:1;
  if(!ghost)c.strokeRect(x+1,y+1,w-2,h-2);
  for(const q of cs)text(c,symbols[q.v],x+(q.x+.5)*unit,y+(q.y+.5)*unit,unit*(layout?.glyphScale??.72),glyphColors[q.v]);
  if(layout&&y<trayTop){
   c.fillStyle='#e7d4aa';c.fillRect(x+w-8,y+h-8,7,7);
   text(c,id,x+w-4.5,y+h-4.5,6,'#65472c');
  }
  return {w,h};
 }
 const trayTop=layout?.tray.y??220;
 d.hits.push({type:'grid',...paper});
 for(const [id,p]of Object.entries(s.poses)){const x=paper.x+(p.x-s.camera.x)*u,y=paper.y+(p.y-s.camera.y)*u,{w,h}=card(id,p.r,x,y,u);const left=Math.max(paper.x,x),top=Math.max(paper.y,y),right=Math.min(paper.x+paper.w,x+w),bottom=Math.min(paper.y+paper.h,y+h);if(right>left&&bottom>top)d.hits.push({type:'piece',id,placed:true,x:left,y:top,w:right-left,h:bottom-top});}
 if(feedback)for(const {a,b} of feedback.contacts){
  const x=paper.x+((a.x+b.x)/2+.5-s.camera.x)*u,y=paper.y+((a.y+b.y)/2+.5-s.camera.y)*u;
  c.fillStyle='#ac604e';c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();
 }
 if(layout){
  const contacts=ui.guideContacts??[];
  for(const {a,b,match} of contacts){
   const x=paper.x+((a.x+b.x)/2+.5-s.camera.x)*u,y=paper.y+((a.y+b.y)/2+.5-s.camera.y)*u;
   c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fillStyle=match?'#356b61':'#ac604e';c.fill();
  }
  const colors=['#5e5542','#985032','#386e70','#76547d'];
  ui.groups?.forEach((group,i)=>group.forEach(id=>{
   const p=s.poses[id],x=paper.x+(p.x-s.camera.x)*u,y=paper.y+(p.y-s.camera.y)*u;
   c.save();c.strokeStyle=colors[i%colors.length];c.lineWidth=i===ui.focusGroup?2.5:1.5;
   c.setLineDash(i===0?[]:[3,2]);c.strokeRect(x+2,y+2,(2+p.r%2)*u-4,(3-p.r%2)*u-4);c.restore();
   if(id===group[0]){c.fillStyle='#f8ebd0';c.fillRect(x+2,y+2,11,11);text(c,String(i+1),x+7.5,y+7.5,9,colors[i%colors.length]);}
  }));
 }
 const target=ui.signalStep?.preview??ui.guide?.preview;
 if(target){
  const x=paper.x+(target.x-s.camera.x)*u,y=paper.y+(target.y-s.camera.y)*u;
  const w=(2+target.r%2)*u,h=(3-target.r%2)*u;
  d.hintDirection=x+w<=paper.x?'左':x>=paper.x+paper.w?'右':y+h<=paper.y?'上':y>=paper.y+paper.h?'下':null;
  c.save();c.setLineDash([5,4]);c.strokeStyle='#356b61';c.lineWidth=2;
  c.strokeRect(x+2,y+2,w-4,h-4);c.restore();
 }
 const preview=ui.signalPreview;
 if(preview){
  d.preview=preview;
  const x=paper.x+(preview.x-s.camera.x)*u,y=paper.y+(preview.y-s.camera.y)*u;
  c.save();c.globalAlpha=.72;
  const {w,h}=card(preview.id,preview.r,x,y,u,true);
  c.restore();
  c.save();
  c.strokeStyle=preview.valid?'#715e4d':'#ac604e';c.lineWidth=2;
  if(preview.valid)c.setLineDash([4,3]);
  c.strokeRect(x+1,y+1,w-2,h-2);
  if(!preview.valid){
   c.beginPath();
   c.moveTo(x+3,y+3);c.lineTo(x+w-3,y+h-3);
   c.moveTo(x+w-3,y+3);c.lineTo(x+3,y+h-3);
   c.stroke();
  }
  c.restore();
 }
 c.restore();
 const tray=layout?.tray??{x:12,y:220,w:336,h:104};d.tray=tray;
 panel(c,tray.x,tray.y,tray.w,tray.h,a.get('paper'),true);
 const loose=Object.keys(g.level.deck).filter(id=>!s.poses[id]),size=r.trayPageSize;
 const pageCount=Math.max(1,Math.ceil(loose.length/size)),page=Math.min(trayPage,pageCount-1);
 d.page={page,pageCount};
 loose.slice(page*size,(page+1)*size).forEach((id,i)=>{
  const cx=layout?tray.x+53+i*58:66+i*76,cy=layout?tray.y+29:270,cs=r.shape(id,s.turns[id]),unit=layout?16:17;
  const w=(Math.max(...cs.map(q=>q.x))+1)*unit,h=(Math.max(...cs.map(q=>q.y))+1)*unit;
  const x=cx-w/2,y=cy-h/2;
  card(id,s.turns[id],x,y,unit);text(c,id,cx,layout?tray.y+57:309,11,'#ffe9c4');
  d.hits.push({type:'piece',id,x:cx-(layout?26:31),y:layout?tray.y+3:231,w:layout?52:62,h:layout?60:88,cx,cy,card:{x,y,w,h,u:unit}});
 });
 const report=s.report??r.inspect(s);
 d.caption=feedback?`${report.count}/7张 · 每缝两对相同`:`${report.count}/7张 · ${report.bad.length}条错缝 · 每缝两对相同`;
 d.note=feedback?'调整纸卡后，可再次译读。':`${report.count}/7张 · ${report.bad.length}条问题接缝；移纸查看边缘，再选七张译读。`;
}
export function drawSignalBoard(c,{game,session,assets,ui,layout}){
 const diagram={hits:[],cells:[]};
 signal(c,game,session.state,assets,ui,diagram,session.trayPage??0,layout);
 return diagram;
}
export function drawBoard(c,{game,session,assets,ui}){
 const height=boardHeight(game);c.clearRect(0,0,WIDTH,height);const diagram={hits:[],cells:[],width:WIDTH,height,note:''};
 ({packing,jigsaw,convoy,bridge,signal}[game.kind])(c,game,session.state,assets,ui,diagram,session.trayPage??0);return diagram;
}
export function pointAction(game,session,diagram,{hit,from,to,drag,selected,stroke,erase=false,reference=false}){
 if(hit?.type==='fixed-piece')return {};
 const id=hit?.type==='piece'?hit.id:selected,s=session.state;
 if(game.kind==='packing'&&game.level.pieces.find(p=>p.id===id)?.locked)return {};
 if(game.kind==='convoy')return stroke?.length?{action:{type:'stroke',cells:stroke,erase}}:{};
 if(game.kind==='jigsaw'){
  if(reference)return {};
  if(hit?.type==='piece'&&!drag)return {selected:hit.id,action:{type:'select',id:hit.id}};
  if(!id)return {};
  const offset=drag&&hit?.type==='piece'?{x:from.x-hit.cx,y:from.y-hit.cy}:{x:0,y:0};
  return {selected:id,action:{type:'release',id,point:{x:to.x-offset.x,y:to.y-offset.y},frame:diagram.frame,tolerance:32}};
 }
 if(game.kind==='bridge'){
  if(hit?.type==='piece'&&!drag)return {selected:hit.id};
  const target=hitAt(diagram,to);if(id&&target?.type==='bridge-cell')return {selected:id,action:{type:'place',id,x:target.gx,y:target.gy,z:0}};
  return {selected:id??null};
 }
 const grid=diagram.grid;
 if(hit?.type==='piece'&&!drag)return {selected:hit.id};
 if(!id)return {};
 const inside=to.x>=grid.x&&to.x<grid.x+grid.cols*grid.u&&to.y>=grid.y&&to.y<grid.y+grid.rows*grid.u;
 if(!inside)return {selected:id,...(drag&&hit?.placed?{action:{type:'return',id}}:{})};
 let x=Math.floor((to.x-grid.x)/grid.u)+(grid.camera?.x??0),y=Math.floor((to.y-grid.y)/grid.u)+(grid.camera?.y??0);
 if(drag&&hit?.placed){const pose=game.kind==='packing'?s.placements[id]:s.poses[id];x-=Math.floor((from.x-grid.x)/grid.u)+(grid.camera?.x??0)-pose.x;y-=Math.floor((from.y-grid.y)/grid.u)+(grid.camera?.y??0)-pose.y;}
 return {selected:id,action:game.kind==='packing'?{type:'move',id,pose:{x,y,r:s.rotations[id]}}:{type:'place',id,x,y}};
}
