const {levels}=require('./convoy-levels.js');
const {rounded}=require('./dist/packing-draw.js');
const {DIRS}=require('./convoy-model.js');
const ports=[[1,0,-1],[2,1,0],[4,0,1],[8,-1,0]];
function rail(c,x,y,u,mask,fixed){
  const ends=ports.filter(([bit])=>mask&bit).map(([,a,b])=>[x+a*u/2,y+b*u/2]);
  c.beginPath();
  if(ends.length===2){c.moveTo(...ends[0]);c.quadraticCurveTo(x,y,...ends[1]);}
  else for(const end of ends){c.moveTo(x,y);c.lineTo(...end);}
  c.lineCap='round';
  for(const [w,color] of [[.18,'#66452e'],[.122,fixed?'#c6a777':'#f2cf90'],[.053,'#415451']]){
    c.lineWidth=w*u;c.strokeStyle=color;c.stroke();
  }
}
function drawConvoy(c,v,s){
  const {art,page,level:l,board:b}=s,w=v.width,h=v.height;
  const controls=[];let grid=null,guideSwipe=null;
  c.save();c.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
  const x0=v.insetLeft,x1=w-v.insetRight,W=x1-x0,mid=x0+W/2;
  const bottom=h-v.insetBottom-12,top=v.insetTop+5;
  function box(x,y,width,height,r,fill,edge){
    rounded(c,x,y,width,height,r);c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();}
  }
  function text(label,x,y,size,ink='#493324',align='center',bold=false){
    c.fillStyle=ink;c.textAlign=align;c.textBaseline='middle';c.font=(bold?'bold ':'')+size+'px serif';c.fillText(label,x,y);
  }
  function hit(id,label,x,y,width,height,disabled=false){
    controls.push({id,label,action:id==='convoy-menu'?'menu':id,x:(x-v.offsetX)/v.scale,y:(y-v.offsetY)/v.scale,w:width/v.scale,h:height/v.scale,disabled});
  }
  function button(id,label,x,y,width,height,active=false,disabled=false){
    hit(id,label,x,y,width,height,disabled);
    box(x,y,width,height,10,disabled?'#5b5148':active?'#f1d9b0':'#804c30','#b88653');
    c.save();c.setLineDash([3,3]);c.strokeStyle=active?'#a8794e':'#d6ad7b';c.lineWidth=.8;
    rounded(c,x+4,y+4,width-8,height-8,7);c.stroke();c.restore();
    text(label,x+width/2,y+height/2,15,active?'#51382a':'#fff0d6');
  }
  if(art)c.drawImage(art.sky,0,0,w,h);
  else{c.fillStyle='#213e45';c.fillRect(0,0,w,h);}
  const navY=Math.max(v.navigation?.top??0,(v.navigation?.center??(top+22))-22);
  const nav=page==='play'?'convoy-map':'dock-home';
  button(nav,page==='play'?'‹  编队地图':'‹  返回大厅',x0+12,navY,100,44);
  if(s.settings)button('convoy-menu',page==='map'?'⚙':'菜单',x0+120,navY,44,44);
  if(page==='map') {
    text('星港编队',mid,top+57,32,'#fff0cb','center',true);
    if(art){
      const cardX=x0+20,cardW=W-40,y0=top+108;
      for(const [i,node] of levels.entries()){
        const y=y0+i*99,done=s.finished.includes(node.key),locked=node.id>s.finished.length+1;
        box(cardX,y,cardW,82,12,locked?'#ded0b9':'#f4e2bf',node.id===s.target?'#ae7438':'#a58a6c');
        const boat=art['boat-'+node.id];c.drawImage(boat,cardX+12,y+17,48,48*boat.height/boat.width);
        text('第 '+node.id+' 关',cardX+72,y+23,14,'#745236','left');
        text(node.title,cardX+72,y+54,18,'#433323','left',true);
        text(done?'重玩':locked?'未开放':'出发 ›',cardX+cardW-14,y+40,14,'#745236','right');
        hit('convoy-start-'+node.id,'第 '+node.id+' 关 · '+node.title,cardX,y,cardW,82,locked||s.blocked);
      }
    }else if(!s.loading)button('convoy-retry','重新加载',mid-65,top+145,130,44);
    if(s.status||s.loading)text(s.status||'正在打开编队地图',mid,bottom-45,14);
  }else if(page==='result'){
    const y=top+(bottom-top)*.22;
    box(x0+20,y,W-40,201,14,'#f2dfb8','#a97a47');
    text('编队归港',mid,y+41,29,'#523c2b','center',true);
    const boat=art['boat-1'];c.drawImage(boat,mid-30,y+66,60,60*boat.height/boat.width);
    text(l.title+'  ·  第 '+l.id+' 关完成',mid,y+141,17);
    text('归队 '+s.report.arrivals.length+' / '+l.order.length+'    用时 '+s.report.ticks+' 拍',mid,y+172,15);
    button('convoy-map','返回编队地图',mid-93,Math.min(bottom-56,y+222),186,48,true);
  }else{
    const paperX=x0+10,paperW=W-20;
    c.drawImage(art.paper,paperX,top,paperW,50);
    text('C0'+l.id+'  '+l.title,paperX+15,top+16,16,'#483226','left',true);
    text('归队顺序   '+l.order.map(id=>id==='a'?'①':'②').join(' → '),paperX+15,top+35,13,'#6a503a','left');
    text((s.report?.arrivals.length??0)+' / '+l.order.length,paperX+paperW-16,top+26,16,'#5e412d','right');
    const toolY=bottom-100,runY=bottom-48;
    const by=Math.max(top+56,h*379/1846),size=Math.min(W*800/852,toolY-by-30);
    const bx=mid-size/2;
    c.drawImage(art.frame,bx-4,by-4,size+8,size+8);
    const inner=size-4;
    c.save();c.beginPath();c.rect(bx+2,by+2,inner,inner);c.clip();
    const pat=c.createPattern(art.felt,'repeat');c.fillStyle=pat||'#224643';c.fillRect(bx+2,by+2,inner,inner);
    c.restore();
    const u=Math.floor(inner/l.w),gx=mid-u*l.w/2,gy=by+(size-u*l.h)/2;
    grid={x:(gx-v.offsetX)/v.scale,y:(gy-v.offsetY)/v.scale,cell:u/v.scale};
    const tracks=s.preview?.ok?s.preview.tracks:b.tracks;
    for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){
      const key=x+','+y,cx=gx+(x+.5)*u,cy=gy+(y+.5)*u;
      c.strokeStyle='#c3cdb563';c.lineWidth=.8;c.strokeRect(gx+x*u,gy+y*u,u,u);
      const j=l.junctions[key];
      const mask=j?[...j.inputs,j.output].reduce((m,d)=>m|DIRS[d],0):l.fixed[key]||tracks[key];
      if(mask)rail(c,cx,cy,u,mask,!!j||!!l.fixed[key]);
      if(j)text('›',cx,cy,u*.46,'#ffdc93');
      if(l.blocks.some(p=>p[0]===x&&p[1]===y))c.drawImage(art.crate,cx-u*.39,cy-u*.39,u*.78,u*.78);
      if(l.exit.x===x&&l.exit.y===y){c.drawImage(art['exit-portal'],cx-u*.39,cy-u*.44,u*.78,u*.87);text('出口',cx,cy+u*.26,u*.18,'#513824');}
      const boat=l.ships.find(q=>q.x===x&&q.y===y);
      if(boat){const n=l.ships.indexOf(boat)+1,img=art['boat-'+n],iw=u*.85,ih=iw*img.height/img.width;c.drawImage(img,cx-iw/2,cy-ih/2,iw,ih);text(String(n),cx,cy+ih*.32,u*.2,'#513824');}
      if(s.selected?.x===x&&s.selected.y===y){c.strokeStyle='#ffe2a6';c.lineWidth=2;c.strokeRect(cx-u/2+2,cy-u/2+2,u-4,u-4);}
    }
    text(s.status||'沿相邻格拖动铺轨，再试运行',mid,toolY-15,13,'#513926');
    const gap=8,bw=(W-32-2*gap)/3;
    for(const [i,id] of ['draw','erase','undo'].entries())button('convoy-'+id,['铺轨','擦除','撤销'][i],x0+16+i*(bw+gap),toolY,bw,44,s.tool===id,id==='undo'&&!b.history.length);
    button('convoy-run','▷  试运行',x0+24,runY,W-48,48);
  }
  if(s.guidePage!==null&&s.guidePage!==undefined){
    controls.length=0;
    c.fillStyle='#172f2db3';c.fillRect(0,0,w,h);
    const pw=Math.min(350,W-32),ph=Math.min(440,bottom-top-16),px=mid-pw/2,py=top+(bottom-top-ph)/2;
    box(px,py,pw,ph,12,'#f0ddb5','#a57c4d');c.save();rounded(c,px,py,pw,ph,12);c.clip();c.drawImage(art.paper,px,py,pw,ph);c.restore();
    text('玩法说明',mid,py+30,22,'#543b29','center',true);
    button('convoy-guide-close','×',px+pw-52,py+8,44,44);
    const illustrationsY=py+ph*.43,u=Math.min(42,pw/6),step=s.guidePage;
    const titles=['铺一段轨道','每拍一起出发','按顺序归队'];
    const copy=['沿相邻格划一笔，接通轨道','各艇同步移动，每拍一格','全员按目标顺序到达才算完成'];
    text(titles[step],mid,py+85,20,'#543b29','center',true);
    if(step===0){
      for(let i=0;i<4;i++){const x=mid+(i-1.5)*u;c.strokeStyle='#b8996e';c.strokeRect(x-u/2,illustrationsY-u/2,u,u);rail(c,x,illustrationsY,u,10,false);}
      text('沿格子连接',mid,illustrationsY+u+10,15);
    }else if(step===1){
      for(let i=0;i<Math.min(2,l.ships.length);i++){const yy=illustrationsY+(i-(Math.min(2,l.ships.length)-1)/2)*u*1.5,img=art['boat-'+(i+1)];for(let j=0;j<3;j++)rail(c,mid+(j-1)*u,yy,u,10,false);c.drawImage(img,mid-u*1.45,yy-u*.4,u*.8,u*.8*img.height/img.width);text('→',mid+u*1.6,yy,24);}
    }else{
      text(l.order.map(id=>id==='a'?'①':'②').join('  →  '),mid,illustrationsY,32,'#715032','center',true);
      const portal=art['exit-portal'];c.drawImage(portal,mid-25,illustrationsY+28,50,50*portal.height/portal.width);
    }
    text(copy[step],mid,py+ph-111,Math.min(15,(pw-28)/copy[step].length));
    const dotsY=py+ph-79;
    for(let i=0;i<3;i++){c.beginPath();c.arc(mid+(i-1)*16,dotsY,3,0,Math.PI*2);c.fillStyle=i===step?'#4b7464':'#b99a72';c.fill();}
    text((step+1)+' / 3 · 左右滑动',mid,dotsY+18,12);
    button('convoy-guide-continue','继续游戏',px+20,py+ph-52,pw-40,44,true);
    guideSwipe={x:(px-v.offsetX)/v.scale,y:(py+60-v.offsetY)/v.scale,w:pw/v.scale,h:(ph-125)/v.scale};
  }
  c.restore();return {controls,grid,guideSwipe};
}
module.exports={drawConvoy};
