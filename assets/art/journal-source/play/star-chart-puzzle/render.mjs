// Documentation compositor only: exact cuts and layout, no game input/persistence.
import {projectState, puzzles, teachingCopy} from './design-data.mjs';
import {drawIcon, rounded} from '../packing/draw.mjs';
const INK='#503820', CREAM='#fff0cd', COPPER='#a97636', TEAL='#326b69';
export async function loadAssets(baseURL) {
  const paths={sky:'assets/art/journal-source/play/handmade/watercolor-sky.png',paper:'demo/assets/packing/ui/paper-panel.png',pocket:'demo/assets/packing/ui/pocket-panel.png',button:'demo/assets/packing/ui/leather-button.png'};
  for(const p of Object.values(puzzles))paths[p.id]=`assets/art/journal-source/play/star-chart-puzzle/${p.image}`;
  const entries=await Promise.all(Object.entries(paths).map(async([id,path])=>{const img=new Image();img.src=new URL(path,baseURL);await img.decode();return[id,img];}));
  return Object.fromEntries(entries);
}
export function layout(width,height,puzzle){
  const small=height<700, margin=small?12:16, w=Math.min(width-margin*2,398), x=(width-w)/2;
  const nav={x,y:small?0:24,w:96,h:44}, goal={x,y:nav.y+(small?44:48),w,h:small?52:70};
  const tools={x,y:height-(small?8:16)-(small?44:64),w,h:small?44:64};
  const pocket={x,y:tools.y-(small?8:12)-(small?128:152),w,h:small?128:152};
  const note={x:x+2,y:pocket.y-(small?6:10)-(small?44:68),w:w-4,h:small?44:68};
  const available={x:x+5,y:goal.y+10,w:w-10,h:note.y-goal.y-goal.h-14};available.y=goal.y+goal.h+6;
  const cell=Math.min(available.w/puzzle.cols,available.h/puzzle.rows),bw=cell*puzzle.cols,bh=cell*puzzle.rows;
  const board={x:(width-bw)/2,y:available.y+(available.h-bh)/2,w:bw,h:bh};
  return{small,nav,goal,board,note,pocket,tools,cell,capsuleReserved:{x:width-108,y:nav.y+6,w:96,h:32},safeBottom:small?8:16};
}
// All four edges use one normalised seam. Opposite signs reconstruct identical boundaries.
export function piecePath(piece,unit=1){
  const path=new Path2D();path.moveTo(0,0);
  const edge=(x,y,dx,dy,sign)=>{
    const at=(t,n)=>[x+dx*t+dy*n,y+dy*t-dx*n];
    const line=(t,n)=>path.lineTo(...at(t,n));
    const curve=(a,b,c,d,e,f)=>path.bezierCurveTo(...at(a,b),...at(c,d),...at(e,f));
    line(.35,0);if(sign){curve(.44,0,.39,.04*sign,.39,.10*sign);curve(.39,.23*sign,.61,.23*sign,.61,.10*sign);curve(.61,.04*sign,.56,0,.65,0);}else line(.65,0);line(1,0);
  };
  edge(0,0,unit,0,piece.edges.top);edge(unit,0,0,unit,piece.edges.right);
  edge(unit,unit,-unit,0,piece.edges.bottom);edge(0,unit,0,-unit,piece.edges.left);path.closePath();return path;
}
function panel(ctx,img,r,slice=20){
  const b=typeof slice==='number'?{l:slice,t:slice,r:slice,b:slice}:slice;
  const scale=Math.min(1,r.w/(b.l+b.r+1),r.h/(b.t+b.b+1));
  const sx=[0,b.l,img.width-b.r,img.width],sy=[0,b.t,img.height-b.b,img.height];
  const dx=[r.x,r.x+b.l*scale,r.x+r.w-b.r*scale,r.x+r.w],dy=[r.y,r.y+b.t*scale,r.y+r.h-b.b*scale,r.y+r.h];
  for(let y=0;y<3;y++)for(let x=0;x<3;x++){
    if(x===1&&y===1&&img.src.includes('paper-panel')){const tile=document.createElement('canvas');tile.width=sx[2]-sx[1];tile.height=sy[2]-sy[1];tile.getContext('2d').drawImage(img,sx[1],sy[1],tile.width,tile.height,0,0,tile.width,tile.height);ctx.save();ctx.translate(dx[1],dy[1]);ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,dx[2]-dx[1],dy[2]-dy[1]);ctx.restore();}
    else ctx.drawImage(img,sx[x],sy[y],sx[x+1]-sx[x],sy[y+1]-sy[y],dx[x],dy[y],dx[x+1]-dx[x],dy[y+1]-dy[y]);
  }
}
export function drawPiece(ctx,image,puzzle,piece,cx,cy,unit,turn=0,{stroke='#805d36',line=1,alpha=1,shadow=false,fill=null,dash=[]}={}){
  ctx.save();ctx.translate(cx,cy);ctx.rotate(turn*Math.PI/2);ctx.translate(-unit/2,-unit/2);ctx.globalAlpha=alpha;
  const path=piecePath(piece,unit);
  if(shadow){ctx.shadowColor='#3c28184d';ctx.shadowBlur=4;ctx.shadowOffsetY=3;ctx.fillStyle='#c2985d';ctx.fill(path);ctx.shadowColor='transparent';}
  ctx.save();ctx.clip(path);
  if(fill){ctx.fillStyle=fill;ctx.fillRect(-unit,-unit,unit*3,unit*3);}else ctx.drawImage(image,-piece.col*unit,-piece.row*unit,unit*puzzle.cols,unit*puzzle.rows);
  ctx.restore();ctx.setLineDash(dash);ctx.lineWidth=line;ctx.strokeStyle=stroke;if(line>0)ctx.stroke(path);ctx.restore();
}
export function render(ctx,{width,height,puzzle,state,assets}){
  const L=layout(width,height,puzzle), V=projectState(state,puzzle), controls=[],texts=[],drawnPieces=[];
  const image=assets[puzzle.id],small=L.small, fs=small?12:15;
  const label=(text,r,size=fs,color=INK,maxLines=2,align='center')=>{
    text=String(text);ctx.save();ctx.font=`${size}px jigsaw-journal,serif`;ctx.fillStyle=color;ctx.textBaseline='alphabetic';ctx.textAlign=align;
    const lines=[];let l='';for(const c of text){if(c==='\n'||ctx.measureText(l+c).width>r.w){lines.push(l);l=c==='\n'?'':c;}else l+=c;}if(l)lines.push(l);
    const lineH=size*1.23,used=lines.slice(0,maxLines),total=(used.length-1)*lineH;
    used.forEach((s,i)=>{const m=ctx.measureText(s),y=r.y+r.h/2-total/2+i*lineH+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;ctx.fillText(s,align==='left'?r.x:r.x+r.w/2,y);});
    texts.push({text,rect:r,size,lines,overflow:lines.length>maxLines||used.length*lineH>r.h+3});ctx.restore();
  };
  const button=(id,r,text,icon,enabled=true,{style='leather',action=null,stack=false}={})=>{
    ctx.save();if(!enabled)ctx.globalAlpha=.43;
    if(style!=='plain')panel(ctx,style==='paper'?assets.paper:assets.button,r,Math.min(16,r.h/3));
    const color=style==='paper'?INK:CREAM;
    if(stack){const sz=small?16:22;drawIcon(ctx,icon,r.x+(r.w-sz)/2,r.y+5,sz,color);label(text,{x:r.x+2,y:r.y+(small?22:27),w:r.w-4,h:r.h-(small?24:29)},small?12:14,color,1);}
    else if(icon&&!text)drawIcon(ctx,icon,r.x+(r.w-26)/2,r.y+(r.h-26)/2,26,color);
    else label(text,{x:r.x+3,y:r.y+2,w:r.w-6,h:r.h-4},small?12:14,color,2);
    ctx.restore();controls.push({id,...r,label:text,enabled,action});
  };
  const mark=(r,color,dashed)=>{ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dashed?[3,3]:[]);rounded(ctx,r.x,r.y,r.w,r.h,4);ctx.stroke();ctx.restore();};
  ctx.clearRect(0,0,width,height);ctx.drawImage(assets.sky,0,0,width,height);
  button('back',{...L.nav,w:44},'','back',!state.drag,{style:'plain',action:{type:'back-route'}});
  button('menu',{...L.nav,x:L.nav.x+48,w:44},'','menu',!state.drag,{style:'plain',action:{type:'open',overlay:'menu'}});
  const cap=L.capsuleReserved;ctx.save();rounded(ctx,cap.x,cap.y,cap.w,cap.h,16);ctx.fillStyle='#153e4fbb';ctx.fill();ctx.strokeStyle='#c0cfc5';ctx.lineWidth=.7;ctx.stroke();ctx.fillStyle=CREAM;
  for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(cap.x+17+i*9,cap.y+16,2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cap.x+77,cap.y+16,8,0,7);ctx.stroke();ctx.restore();
  panel(ctx,assets.paper,L.goal,16);
  const thumb=small?34:52,g=L.goal, tx=g.x+thumb+16, countW=small?65:80;
  ctx.save();rounded(ctx,g.x+7,g.y+(g.h-thumb)/2,thumb,thumb,5);ctx.clip();ctx.drawImage(image,g.x+7,g.y+(g.h-thumb)/2,thumb,thumb);ctx.restore();
  label(`第${puzzle.globalNo}关 · ${puzzle.title}`,{x:tx,y:g.y+(small?8:10),w:g.w-(tx-g.x)-countW-5,h:small?17:24},small?13:18,INK,1,'left');
  const subtitle=V.saveText??state.goalCopy??'拼合星图 · 拼完这幅航图';
  label(subtitle,{x:tx,y:g.y+(small?25:35),w:g.w-(tx-g.x)-countW-5,h:small?21:30},small?9.5:12,V.saveText?'#914d29':'#7f633e',2,'left');
  ctx.save();ctx.strokeStyle='#bd935a77';ctx.beginPath();ctx.moveTo(g.x+g.w-countW,g.y+8);ctx.lineTo(g.x+g.w-countW,g.y+g.h-8);ctx.stroke();ctx.restore();
  label('已拼合',{x:g.x+g.w-countW,y:g.y+(small?9:4),w:countW-4,h:small?15:23},small?11:14);
  label(`${V.count}/${V.total}`,{x:g.x+g.w-countW,y:g.y+(small?29:31),w:countW-4,h:small?20:29},small?17:24);
  const b=L.board,u=L.cell;panel(ctx,assets.paper,{x:b.x-5,y:b.y-5,w:b.w+10,h:b.h+10},14);
  ctx.save();rounded(ctx,b.x,b.y,b.w,b.h,4);ctx.fillStyle='#e7c596';ctx.fill();ctx.clip();
  if(state.phase!=='playing')ctx.drawImage(image,b.x,b.y,b.w,b.h);
  else for(const piece of puzzle.pieces){const placed=state.placed.includes(piece.id);drawPiece(ctx,image,puzzle,piece,b.x+(piece.col+.5)*u,b.y+(piece.row+.5)*u,u,0,{fill:placed?null:'#eed4a9',line:placed?.65:.85,stroke:placed?'#f3dfb399':'#b08b60'});if(placed)drawnPieces.push({id:piece.id,zone:'board',row:piece.row,col:piece.col,turn:0,preset:puzzle.preset.includes(piece.id)});}
  ctx.restore();ctx.save();rounded(ctx,b.x-2,b.y-2,b.w+4,b.h+4,5);ctx.strokeStyle='#a97539';ctx.lineWidth=3;ctx.stroke();rounded(ctx,b.x-.5,b.y-.5,b.w+1,b.h+1,4);ctx.strokeStyle='#f7ddad';ctx.lineWidth=1;ctx.stroke();ctx.restore();
  if(V.answerVisible&&state.teachingMode!=='open'){const p=V.answerSlot;mark({x:b.x+p.col*u+2,y:b.y+p.row*u+2,w:u-4,h:u-4},TEAL,true);}
  if(state.error==='已固定'){const p=puzzle.pieces.find(p=>p.id===puzzle.preset[0]);label('已固定',{x:b.x+p.col*u+2,y:b.y+p.row*u+u*.6,w:u-4,h:18},11,'#fff5db',1);}
  const tray=L.pocket;ctx.drawImage(assets.pocket,tray.x,tray.y,tray.w,tray.h);
  const title={x:tray.x+tray.w*.3,y:tray.y+tray.h*.025,w:tray.w*.4,h:tray.h*.17};label(state.phase==='playing'?`待拼碎片 · ${V.candidateIds.length}片`:'航图完成',title,small?13:16,INK,1);
  const rowY=tray.y+(small?22:29),rowH=tray.h-(small?68:76), slotW=(tray.w-24)/3, pieceUnit=Math.min(slotW/1.43,rowH/1.43);
  V.pageIds.forEach((id,i)=>{const p=puzzle.pieces.find(v=>v.id===id),cx=tray.x+12+slotW*(i+.5),cy=rowY+rowH/2,turn=state.turns[id],dragged=state.drag?.id===id;
    drawPiece(ctx,image,puzzle,p,cx,cy,pieceUnit,turn,{shadow:!dragged,fill:dragged?'#e6d0ab':null,stroke:dragged?'#92764e':'#795331',dash:dragged?[3,3]:[]});
    const r={x:cx-slotW/2+3,y:rowY-1,w:slotW-6,h:Math.max(44,rowH+2)};
    if(state.selected===id&&!dragged)mark({x:cx-pieceUnit*.72,y:cy-pieceUnit*.72,w:pieceUnit*1.44,h:pieceUnit*1.44},'#ba7632',false);
    if(V.hintMarkerId===id&&state.teachingMode!=='open')mark({x:cx-pieceUnit*.78,y:cy-pieceUnit*.78,w:pieceUnit*1.56,h:pieceUnit*1.56},TEAL,true);
    if(dragged)label('拿起中',{x:cx-30,y:cy-9,w:60,h:18},11,'#8c6a43',1);
    controls.push({id:`piece-${id}`,...r,label:id,enabled:!state.drag&&!state.overlay,action:{type:'select',id}});
    drawnPieces.push({id,zone:dragged?'placeholder':'tray',slot:i,page:state.page,turn});
  });
  const py=tray.y+tray.h-45;
  if(V.pageCount>0){button('page-previous',{x:tray.x+16,y:py,w:44,h:44},'','back',V.pagePrevious,{style:'plain',action:{type:'page',page:state.page-1}});button('page-next',{x:tray.x+tray.w-60,y:py,w:44,h:44},'','next',V.pageNext,{style:'plain',action:{type:'page',page:state.page+1}});label(`${state.page} / ${V.pageCount}`,{x:tray.x+tray.w/2-35,y:py,w:70,h:44},small?14:17,CREAM,1);}

  const n=L.note;panel(ctx,assets.paper,n,13);
  let note=state.selected?'选中一片 · 可旋转，或拖入图框':'看图案与边缘，拖到合适的位置';
  if(state.phase!=='playing')note='航图亮起来了，伙伴为你留下一颗星。';
  if(state.drag)note=state.drag.kind==='valid'?'松手试放 · 合法才吸附':'拖动中 · 松手不匹配会回原位';
  if(state.hint&&!state.hint.expanded)note='提示已收起 · 点提示可继续查看';
  if(state.teachingMode==='open'){
    const copy={J01:'点片后拖入图框；放错回原处。参考图随时可看。',J03:'先看平边与角，再对照画面轮廓；不要只靠颜色。',J07:'先选片再旋转，每次顺时针90°，图像与凹凸一起转。'}[state.teaching];
    label(copy,{x:n.x+7,y:n.y+3,w:n.w-102,h:n.h-6},small?11:14,INK,3);
    button('teaching-hide',{x:n.x+n.w-92,y:n.y+(n.h-44)/2,w:44,h:44},'收起',null,true,{style:'paper',action:{type:'teaching-hide'}});
    button('teaching-skip',{x:n.x+n.w-46,y:n.y+(n.h-44)/2,w:44,h:44},'跳过',null,true,{style:'paper',action:{type:'teaching-hide',skip:true}});
  }else if(V.hintPaperVisible){
    if(state.hint.layer<3){label(`${state.hint.layer===1?'观察':'关系'} · ${V.hintText}`,{x:n.x+8,y:n.y+3,w:n.w-113,h:n.h-6},small?11:14,INK,small?3:3);button('hint-next',{x:n.x+n.w-101,y:n.y+(n.h-44)/2,w:55,h:44},'下一层',null,true,{style:'paper',action:{type:'hint-next'}});button('hint-hide',{x:n.x+n.w-46,y:n.y+(n.h-44)/2,w:44,h:44},'收起',null,true,{style:'paper',action:{type:'hint-hide'}});}
    else if(V.hintNeedsLocate){label('具体动作\n先找到提示目标',{x:n.x+8,y:n.y+3,w:n.w-138,h:n.h-6},small?11:14);button('hint-locate',{x:n.x+n.w-130,y:n.y+(n.h-44)/2,w:84,h:44},`查看第${V.hintTargetPage}页`,null,true,{style:'paper',action:{type:'hint-locate'}});button('hint-hide',{x:n.x+n.w-46,y:n.y+(n.h-44)/2,w:44,h:44},'收起',null,true,{style:'paper',action:{type:'hint-hide'}});}
    else if(V.answerTemporarilyHidden){label('提示会话已保留，保存恢复后显示目标。',{x:n.x+8,y:n.y+3,w:n.w-58,h:n.h-6},small?11:14,INK,3);button('hint-hide',{x:n.x+n.w-46,y:n.y+(n.h-44)/2,w:44,h:44},'收起',null,true,{style:'paper',action:{type:'hint-hide'}});}
    else {const p=puzzle.pieces.find(p=>p.id===state.hint.target);drawPiece(ctx,image,puzzle,p,n.x+25,n.y+n.h/2,27,0,{line:1});label(`正确朝向小样\n${V.hintText}`,{x:n.x+48,y:n.y+3,w:n.w-97,h:n.h-6},small?11:13,INK,3,'left');button('hint-hide',{x:n.x+n.w-46,y:n.y+(n.h-44)/2,w:44,h:44},'收起',null,true,{style:'paper',action:{type:'hint-hide'}});}
  }else label(state.error??note,{x:n.x+9,y:n.y+4,w:n.w-18,h:n.h-8},fs,state.error?'#9e4c30':INK,3);
  const toolGap=6,tw=(L.tools.w-toolGap*3)/4;
  ['reference','rotate','undo','hint'].forEach((id,i)=>{const names={reference:'参考图',rotate:'旋转',undo:'撤销',hint:'提示'},icons={reference:'book',rotate:'turn',undo:'undo',hint:'hint'};const r={x:L.tools.x+i*(tw+toolGap),y:L.tools.y,w:tw,h:L.tools.h};
    button(id,r,names[id],icons[id],V.tools[id],{stack:true,action:{type:id==='reference'?'open':id,...(id==='reference'?{overlay:'reference'}:{})}});
    if(small){/* short screens retain equally sized text controls; icon shape still appears in selection cue */}
  });
  if(state.drag){const d=state.drag,p=puzzle.pieces.find(p=>p.id===d.id);let cx,cy;
    if(d.kind==='lift'){cx=tray.x+12+slotW*(d.originSlot+.5);cy=tray.y-40;}
    else if(d.target){cx=b.x+(d.target.col+.5)*u;cy=b.y+(d.target.row+.5)*u;}
    else if(d.anchor){cx=b.x+d.anchor.x*b.w;cy=b.y+d.anchor.y*b.h;}
    else {cx=b.x+b.w+Math.min(16,(width-b.x-b.w)/2);cy=b.y+b.h*.65;}
    for(const t of d.candidateTargets??[])mark({x:b.x+t.col*u+1,y:b.y+t.row*u+1,w:u-2,h:u-2},'#a67036',true);
    drawPiece(ctx,image,puzzle,p,cx,cy,u,state.turns[p.id],{alpha:.92,shadow:true,stroke:d.kind==='valid'?TEAL:'#a66c37',line:2});
    ctx.save();ctx.beginPath();ctx.arc(cx+u*.12,cy+u*.26,8,0,7);ctx.fillStyle='#fff1d7b8';ctx.fill();ctx.strokeStyle='#794d27';ctx.lineWidth=1;ctx.stroke();ctx.restore();
    L.drag={x:cx-u*.72,y:cy-u*.72,w:u*1.44,h:u*1.44};
    drawnPieces.push({id:p.id,zone:'drag',turn:state.turns[p.id],center:{x:cx,y:cy},finger:{x:cx+u*.12,y:cy+u*.26},target:d.target});
  }
  // Modal controls replace underlying hit regions. No claim of native/game persistence.
  if(state.overlay){
    controls.forEach(c=>c.enabled=false);ctx.fillStyle='#1737378c';ctx.fillRect(0,L.goal.y,width,height-L.goal.y);
    const reference=state.overlay==='reference';
    const m={x:L.goal.x+6,y:L.goal.y+10,w:L.goal.w-12,h:reference?L.tools.y-L.goal.y-14:Math.min(small?364:450,height-L.goal.y-35)};L.modal=m;panel(ctx,assets.paper,m,20);
    const isTeaching=false, heading=({reference:'完整参考图',menu:'旅途小憩',rules:'玩法说明',settings:'声音与设置',restart:'重新拼这一幅？'})[state.overlay];
    label(heading,{x:m.x+10,y:m.y+12,w:m.w-68,h:32},small?19:23);
    button(isTeaching?'teaching-hide':'close',{x:m.x+m.w-54,y:m.y+8,w:44,h:44},'收起',null,true,{style:'paper',action:{type:isTeaching?'teaching-hide':'close'}});
    if(reference){const ah=m.h-106,aw=m.w-28,scale=Math.min(aw/image.width,ah/image.height),iw=image.width*scale,ih=image.height*scale;ctx.drawImage(image,m.x+(m.w-iw)/2,m.y+58+(ah-ih)/2,iw,ih);label('免费 · 不限次数 · 不计答案辅助',{x:m.x+10,y:m.y+m.h-37,w:m.w-20,h:24},small?12:14);}
    else if(isTeaching){const copy=V.teachingCopy;label(copy.title,{x:m.x+18,y:m.y+64,w:m.w-36,h:28},small?16:19);label(copy.text,{x:m.x+22,y:m.y+105,w:m.w-44,h:92},small?14:17,INK,5);const p=puzzle.pieces.find(v=>!puzzle.preset.includes(v.id));drawPiece(ctx,image,puzzle,p,m.x+m.w*.35,m.y+238,48,state.turns[p.id],{shadow:true});drawIcon(ctx,'turn',m.x+m.w*.6,m.y+221,34,COPPER);button('teaching-skip',{x:m.x+28,y:m.y+m.h-65,w:m.w-56,h:44},'跳过，自己试试',null,true,{action:{type:'teaching-hide',skip:true}});}
    else if(state.overlay==='menu'){
      for(const [i,text,overlay]of [[0,'继续拼合',null],[1,'玩法说明 · 回看首教','rules'],[2,'声音与设置','settings'],[3,'重新开始','restart']])button(`menu-${overlay??'close'}`,{x:m.x+26,y:m.y+69+i*55,w:m.w-52,h:44},text,null,true,{style:i===0?'leather':'paper',action:overlay?{type:'open',overlay}:{type:'close'}});
      label(state.id.includes('interrupt')?'未完成的拖动已回到拿起位置':'收起纸签，回到当前拼图',{x:m.x+18,y:m.y+m.h-56,w:m.w-36,h:35},12);
    }else if(state.overlay==='rules'){
      label('看画面和凹凸边，选中后可顺时针旋转。放错会回原位；放好后固定。撤销只回退成功落位。',{x:m.x+22,y:m.y+65,w:m.w-44,h:114},small?14:17,INK,6);
      const lesson=puzzle.globalNo>=43?'J07':puzzle.globalNo>=18?'J03':'J01';
      button('teaching-review',{x:m.x+24,y:m.y+204,w:m.w-48,h:48},`回看：${teachingCopy[lesson].title}`,null,true,{style:'paper',action:{type:'teaching',lesson}});
    }else if(state.overlay==='settings'){
      button('sound-music',{x:m.x+25,y:m.y+70,w:m.w-50,h:48},'音乐   ✓ 开启',null,true,{style:'paper'});button('sound-effect',{x:m.x+25,y:m.y+132,w:m.w-50,h:48},'音效   ✓ 开启',null,true,{style:'paper'});button('restart-open',{x:m.x+25,y:m.y+206,w:m.w-50,h:48},'重新开始本关',null,true,{style:'paper',action:{type:'open',overlay:'restart'}});
    }else if(state.overlay==='restart'){
      label('清除本次放置与旋转，回到预置开局。取消会保留当前拼图。',{x:m.x+25,y:m.y+76,w:m.w-50,h:100},small?15:18,INK,5);
      button('restart-cancel',{x:m.x+25,y:m.y+202,w:m.w-50,h:48},'取消 · 继续拼合',null,true,{action:{type:'close'}});button('restart',{x:m.x+25,y:m.y+263,w:m.w-50,h:48},'确认重新开始',null,true,{style:'paper',action:{type:'restart'}});
    }
  }
  if(state.save==='failed'&&!state.overlay){const r={x:L.goal.x+8,y:L.goal.y,w:44,h:44};button('save-retry',r,'重试',null,true,{style:'paper',action:{type:'retry'}});}
  if(state.phase!=='playing'){
    controls.forEach(c=>c.enabled=false);label(state.routeExit?'已请求返回航线':'这一幅，拼好了',{x:tray.x+18,y:tray.y+30,w:tray.w-36,h:24},small?14:18);
    button(state.phase==='completing'?'skip-animation':'return-route',{x:tray.x+26,y:tray.y+tray.h-60,w:tray.w-52,h:48},state.phase==='completing'?'跳过演出':'返回航线',null,true,{action:{type:state.phase==='completing'?'skip-animation':'return-route'}});

  }
  return {layout:L,controls,texts,drawnPieces,view:V,stateId:state.id,designOnly:true};
}
