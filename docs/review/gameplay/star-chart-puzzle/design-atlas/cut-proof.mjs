import {puzzles,initialState,pagePieces} from '../../../../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import {loadAssets,drawPiece} from '../../../../../assets/art/journal-source/play/star-chart-puzzle/render.mjs';
const assets=await loadAssets(new URL('../../../../../',import.meta.url));
window.cutProof={ready:false,checks:[]};
for(const p of Object.values(puzzles)){
  const section=document.createElement('section'),canvas=document.createElement('canvas');canvas.width=1120;canvas.height=790;canvas.id=p.id;section.append(canvas);document.querySelector('main').append(section);
  const c=canvas.getContext('2d');c.fillStyle='#f5e6ca';c.fillRect(0,0,1120,790);c.fillStyle='#503820';c.font='bold 23px serif';c.fillText(`${p.id} / 第${p.globalNo}关 · ${p.title}`,24,36);
  const u=Math.min(220/p.cols,286/p.rows),w=u*p.cols,h=u*p.rows,y=85;
  for(let i=0;i<4;i++){
    const x=24+i*278;c.fillStyle='#503820';c.font='16px serif';c.fillText(['01 无文字净图','02 互补边与片 ID','03 相同净图的预置','04 完整重建'][i],x,65);
    if(i===0)c.drawImage(assets[p.id],x,y,w,h);
    else for(const piece of p.pieces){const placed=i!==2||p.preset.includes(piece.id);drawPiece(c,assets[p.id],p,piece,x+(piece.col+.5)*u,y+(piece.row+.5)*u,u,0,{fill:placed?null:'#e7c899',line:i===3?0:1});if(i===1){c.fillStyle='#fff5df';c.strokeStyle='#483827';c.lineWidth=3;c.font='12px sans-serif';const t=`r${piece.row}c${piece.col}`;c.strokeText(t,x+piece.col*u+8,y+piece.row*u+u*.65);c.fillText(t,x+piece.col*u+8,y+piece.row*u+u*.65);}}
  }
  c.font='18px serif';c.fillStyle='#503820';c.fillText('固定乱序候选（每组三片为一页，顺序不是答案行列）',24,403);
  p.trayOrder.forEach((id,i)=>{const piece=p.pieces.find(v=>v.id===id),col=i%10,row=Math.floor(i/10),cx=69+col*110,cy=470+row*135;
    drawPiece(c,assets[p.id],p,piece,cx,cy,52,piece.initialTurn,{shadow:true});c.fillStyle='#503820';c.font='11px sans-serif';c.textAlign='center';c.fillText(id,cx,cy+46);c.fillText(`p${Math.floor(i/3)+1} · ${piece.initialTurn*90}°`,cx,cy+62);c.textAlign='left';
  });
  c.font='15px serif';c.fillStyle='#503820';c.fillText(`预置 ${p.preset.length} · 初始候选 ${p.trayOrder.length} · ${Math.ceil(p.trayOrder.length/3)} 页 · 只验证此固定切分版本`,24,760);
  const table=document.createElement('table');table.innerHTML='<tr><th>片ID</th><th>来源行列</th><th>上/右/下/左</th><th>初向</th><th>预置</th></tr>'+p.pieces.map(v=>`<tr><td>${v.id}</td><td>${v.row},${v.col}</td><td>${Object.values(v.edges).join('/')}</td><td>${v.initialTurn*90}°</td><td>${p.preset.includes(v.id)}</td></tr>`).join('');section.append(table);
  // Compare un-stroked, unrotated recomposition to the continuous same-source painting.
  const a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=p.cols*128;a.height=b.height=p.rows*128;
  const ac=a.getContext('2d'),bc=b.getContext('2d');ac.drawImage(assets[p.id],0,0,a.width,a.height);
  for(const piece of p.pieces)drawPiece(bc,assets[p.id],p,piece,(piece.col+.5)*128,(piece.row+.5)*128,128,0,{line:0});
  const da=ac.getImageData(0,0,a.width,a.height).data,db=bc.getImageData(0,0,b.width,b.height).data;let abs=0,changed=0,max=0;
  for(let i=0;i<da.length;i++){const d=Math.abs(da[i]-db[i]);abs+=d;if(d)changed++;max=Math.max(max,d);}
  window.cutProof.checks.push({id:p.id,width:a.width,height:a.height,meanChannelDifference:abs/da.length,changedChannels:changed,maxChannelDifference:max,interpretation:'Canvas裁剪抗锯齿边缘允许小差异；内部像素来自同一净图，非正式运行像素重建验收'});
}
window.cutProof.ready=true;
