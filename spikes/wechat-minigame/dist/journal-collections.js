// Generated from demo/journal-collections.js by build.mjs. Do not edit.
const {journalPostcardCrop}=require('./journal-art.js');
const {complete:completeLevel}=require('./core.js');

// Live collection pages. Artwork supplies blank materials and illustrations only;
// collection state and every label come from the production catalog/save.
const QUOTES={
  4:'“角落里，也有刚刚好的位置。”',8:'“转个身，就能和大家坐一起！”',
  12:'“下一次出发，我们也一起吧。”',16:'“给后来的人留一段路，|我们就能在中间相遇。”',
  19:'“留在中间的位置，是给你的。”',25:'“绕过转角，星光也在等你。”',
};
const INK='#5b402c',MUTED='#806448';

function paintJournalCollection(ui,add,p){
  if(!['friends','album','postcard'].includes(ui.mode))return false;
  const {v,catalog,label,image,leaf,icon,nav}=p;let c=p.ctx;
  const unit=1/v.scale,H=v.logicalHeight,W=390,small=v.height<650;
  const touch=44*unit,gap=8*unit,cx=W/2,tight=v.height<500;
  // Shared card width is capped in physical pixels, with at least 24px of sky on each side.
  const cardW=Math.min(346*unit,W-48*unit),cardX=(W-cardW)/2;
  // One safe-area anchored action slot for every collection page.
  const actionH=(small?44:50)*unit,actionGap=(small?12:18)*unit,actionY=H-12*unit-actionH;
  const actionW=(small?214:238)*unit;
  const primaryAction={x:(W-actionW)/2,y:actionY,w:actionW,h:actionH,kind:'postcard-main',fontSize:20,backdrop:true};
  const line=(x,y,w,color='#a98a604a')=>{c.save();c.strokeStyle=color;c.lineWidth=.8*unit;c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.stroke();c.restore();};
  function stamp(text,x,y,size=15*unit,color='#a06448',width=150*unit){
    c.save();c.translate(x,y);c.rotate(-.075);c.strokeStyle=color;c.lineWidth=.8*unit;
    c.globalAlpha=.65;c.strokeRect(-width/2,-size*.8,width,size*1.6);
    c.globalAlpha=.34;c.setLineDash([2*unit,1.5*unit]);c.strokeRect(-width/2+3*unit,-size*.8+3*unit,width-6*unit,size*1.6-6*unit);c.setLineDash([]);
    c.globalAlpha=.88;label(text,0,0,size,color,'center',width-16*unit,.7*unit);
    // Fine translucent paper streaks mimic uneven stamp pressure over live text.
    c.globalAlpha=.25;c.strokeStyle='#f3e7cd';c.lineWidth=.5*unit;
    for(let i=0;i<7;i++){const yy=(i-3)*size*.18;c.beginPath();c.moveTo(-width*.43,yy);c.lineTo(width*.43,yy-size*.07);c.stroke();}c.restore();
  }
  function tape(x,y,w=56*unit,i=0){
    const variant=i%3,h=(small?18:22)*unit;
    c.save();c.translate(x,y);c.rotate(variant===1?.1:-.12);c.fillStyle=['#d4dabbcc','#b9cdd0c9','#e3d0b5d9'][variant];
    c.beginPath();[[.01,0],[.98,.02],[1,.22],[.98,.4],[1,.64],[.98,.85],[.99,1],[0,.97],[.02,.76],[0,.5],[.02,.25]].forEach(([a,b],n)=>n?c.lineTo((a-.5)*w,(b-.5)*h):c.moveTo((a-.5)*w,(b-.5)*h));c.closePath();c.fill();
    for(const dx of [-w*.28,0,w*.28]){
      if(variant===1)icon('spark',dx,0,7*unit,'#fff0c8b3');
      else {
        c.strokeStyle='#82916d70';c.lineWidth=.65*unit;c.beginPath();c.moveTo(dx-4*unit,h*.45);c.quadraticCurveTo(dx,h*.1,dx+5*unit,-h*.45);c.stroke();
        c.fillStyle=variant===0?'#83946780':'#bf897677';
        for(const side of [-1,1]){c.beginPath();oval(dx+side*3*unit,-side*2*unit,(variant===0?2:3)*unit,(variant===0?5:3)*unit,side*.65);c.fill();}
      }
    }c.restore();
  }
  function oval(x,y,rx,ry,rotation=0){
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(rx,ry);c.arc(0,0,1,0,Math.PI*2);c.restore();
  }
  function sprig(x,y,size=30*unit){
    c.save();c.translate(x,y);c.scale(size/30,size/30);c.strokeStyle='#8b977768';c.fillStyle='#8b97774a';c.lineWidth=.8;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(13,-20,13,-40);c.stroke();
    for(let i=0;i<3;i++){const yy=-7-i*11,xx=5+i*3;c.beginPath();oval(xx+(i%2?5:-4),yy,3,8,i%2?.7:-.8);c.fill();}c.restore();
  }
  // A photograph is mounted on plain paper, never the settings panel's brass corners.
  function photoPaper(x,y,w,h){
    c.save();c.shadowColor='#513c2838';c.shadowBlur=6*unit;c.shadowOffsetY=4*unit;
    c.fillStyle='#f6eedc';c.fillRect(x,y,w,h);c.shadowColor='transparent';
    image('journal-album-paper',[230,460,500,620],x,y,w,h);c.fillStyle='#fff9ed88';c.fillRect(x,y,w,h);
    c.strokeStyle='#ad906255';c.lineWidth=.7*unit;c.strokeRect(x,y,w,h);c.restore();
  }
  // A missing keepsake still reveals its own landscape through warm tracing
  // paper. Use small image offsets instead of Canvas filters (also works in WeChat).
  function postcardPreview(chapterId,fragment,x,y,w,h,frosted=false){
    p.cachedArtwork(['postcard',chapterId,fragment,frosted],x,y,w,h,target=>{
      const previous=c;c=target;try{paintPostcardPreview(chapterId,fragment,x,y,w,h,frosted);}finally{c=previous;}
    });
  }
  function paintPostcardPreview(chapterId,fragment,x,y,w,h,frosted=false){
    const crop=journalPostcardCrop(chapterId,fragment),id='journal-postcard-'+chapterId;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    if(frosted){
      const radius=1.4*unit,samples=[[0,0],[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
      samples.forEach(([dx,dy],i)=>{
        c.globalAlpha=1/(i+1);
        image(id,crop.source,x+dx*radius,y+dy*radius,w,h,'cover',crop.size);
      });
      c.globalAlpha=1;c.fillStyle='#ece9dc85';c.fillRect(x,y,w,h);
      c.globalAlpha=.12;image('journal-crumpled-paper',null,x,y,w,h,'cover');
    }else image(id,crop.source,x,y,w,h,'cover',crop.size);
    c.restore();
  }
  function flourish(y){line(cx-55*unit,y,37*unit);line(cx+18*unit,y,37*unit);icon('spark',cx,y,6*unit,'#a18358');}
  if(ui.mode==='friends'){
    const contentTop=nav(ui,add),friends=catalog.friends;
    const chosen=friends.find(f=>f.level===ui.selectedFriendLevel)??friends[0],index=friends.indexOf(chosen);
    const memory=!!ui.save.cleared[chosen.level]&&chosen.level===16;
    const bookX=cardX,bookW=cardW;
    // Illustration, copy and pagination share the card center.
    const cx=bookX+bookW/2,pw=Math.min(bookW-40*unit,288*unit),px=cx-pw/2;
    // Reserve the screen-bottom exit first, then lay the book and its footer out
    // together. The portrait keeps the reference height instead of absorbing spare space.
    const top=contentTop+(small?8:13)*unit;
    const leafY=top,leafH=actionY-actionGap-leafY;
    const dense=leafH/unit<390,compact=leafH/unit<540;
    const header=(dense?48:compact?70:96)*unit,textH=(dense?88:compact?136:176)*unit,pagerH=86*unit;
    const pagerY=leafY+leafH-pagerH;
    const photoSlotY=leafY+header,photoSlotH=Math.min((dense?139:compact?160:v.width>=420?312:270)*unit,leafH-header-textH-pagerH);
    // Keep the longest buddy inside a centered cover crop after narrowing the mount.
    const photoH=Math.min(photoSlotH,(pw-14*unit)/1.15+22*unit),photoY=photoSlotY+(photoSlotH-photoH)/2;
    // Layered ink washes share one image mapping. Their irregular edges fade
    // into the existing sheet without a photo mount, tape, border or shadow.
    function printPortrait(friend,met,offset){
      const x=px+7*unit,y=photoY+7*unit,w=pw-14*unit,h=photoH-(dense?18:22)*unit;
      function pigmentEdge(inset){
        const points=[];
        for(let i=0;i<128;i++){
          const a=i*Math.PI/64,co=Math.cos(a),si=Math.sin(a);
          const rough=.011*Math.sin(a*7+.6)+.006*Math.sin(a*13)+.003*Math.sin(a*31+.8);
          points.push([x+w*(.5+Math.sign(co)*Math.abs(co)**.52*(.48-inset+rough)),
                       y+h*(.5+Math.sign(si)*Math.abs(si)**.52*(.48-inset+rough))]);
        }
        c.beginPath();const last=points[points.length-1],first=points[0];c.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
        points.forEach((point,i)=>{const next=points[(i+1)%points.length];c.quadraticCurveTo(point[0],point[1],(point[0]+next[0])/2,(point[1]+next[1])/2);});c.closePath();
      }
      p.cachedArtwork(['buddy',friend.level,met],x,y,w,h,target=>{
       const previous=c;c=target;try{
       for(let layer=0;layer<16;layer++){
        c.save();pigmentEdge(layer*.004);c.clip();c.globalAlpha=met?.15:.018;
        image('journal-buddy-'+String(friend.level).padStart(2,'0'),null,x,y,w,h,'cover',[1774,887]);c.restore();
       }
       }finally{c=previous;}
      });
      // The same paper coordinates continue through the ink, so creases don't
      // restart at the illustration edge or travel as a separate pasted sheet.
      c.save();pigmentEdge(0);c.clip();c.globalCompositeOperation='multiply';c.globalAlpha=.14;
      image('journal-crumpled-paper',null,bookX-offset,leafY,bookW,leafH,'cover');c.restore();
    }
    function journalStamp(text,x,y,size,width,color='#a15f41'){
      c.save();c.translate(x,y);c.rotate(-.052);c.strokeStyle=color;c.lineWidth=.7*unit;
      c.globalAlpha=.65;c.strokeRect(-width/2,-size*.8,width,size*1.65);
      c.globalAlpha=.28;c.strokeRect(-width/2+1.7*unit,-size*.8+1.7*unit,width-3.4*unit,size*1.65-3.4*unit);
      c.globalAlpha=.94;label(text,0,0,size,color,'center',width-14*unit,.6*unit);c.restore();
    }
    function paintFriend(friend,offset=0){
      if(!friend)return;
      const met=!!ui.save.cleared[friend.level],chapter=catalog.chapters.find(ch=>ch.id===friend.chapterId);
      c.save();c.translate(offset,0);
      label('伙伴手记',cx,leafY+(dense?15:compact?24:35)*unit,(dense?21:compact?23:27)*unit,'#69472b','center',pw,(compact?2:3)*unit);
      journalStamp(`已相遇 ${friends.filter(f=>ui.save.cleared[f.level]).length} / ${friends.length}`,cx,leafY+(dense?33:compact?49:66)*unit,(compact?12:15)*unit,124*unit);
      printPortrait(friend,met,offset);
      if(!met)journalStamp('尚未相遇',px+62*unit,photoY+28*unit,11*unit,85*unit,'#7b8267');
      const end=photoSlotY+photoSlotH;
      label(friend.name,cx,end+(dense?18:compact?26:32)*unit,(dense?21:compact?24:27)*unit,INK,'center',pw,2*unit);
      const quoteText=friend.quote??QUOTES[friend.level]??'';
      const quote=(friend.level===16?quoteText.replace('，','，|'):quoteText).split('|');
      const quoteY=end+(dense?44:compact?60:70)*unit,quoteSize=(dense?11:compact?12:16)*unit;
      quote.forEach((t,i)=>label(t,cx,quoteY+(i-(quote.length-1)/2)*(dense?14:compact?16:21)*unit,quoteSize,'#6e5134','center',pw));
      const desc=friend.description??'';
      // Production copy is authoritative; break long descriptions at its comma.
      const descLines=!dense&&desc.length>23?desc.split('，').map((t,i,a)=>t+(i<a.length-1?'，':'')):[desc];
      descLines.forEach((t,i)=>label(t,cx,end+(dense?61:compact?90:108)*unit+i*16*unit,(dense?10:compact?11:14)*unit,MUTED,'center',pw));
      label(met?`相遇于 ${chapter?.name??''} · 第 ${String(friend.level).padStart(2,'0')} 关`:`完成第 ${String(friend.level).padStart(2,'0')} 关后相遇`,cx,pagerY-(dense?10:26)*unit,(dense?10:compact?11:13)*unit,met?MUTED:'#778266','center',pw);
      if(!dense)line(cx-89*unit,pagerY-8*unit,178*unit,'#a98a6033');sprig(bookX+bookW-22*unit,pagerY-12*unit,18*unit);c.restore();
    }
    function paintPagination(friend){
      const page=friends.indexOf(friend);
      label(`${String(page+1).padStart(2,'0')} / ${String(friends.length).padStart(2,'0')}`,cx,pagerY+touch/2,18*unit,INK,'center',130);
      friends.forEach((f,i)=>{const x=cx+(i-(friends.length-1)/2)*13*unit,y=pagerY+56*unit;c.save();c.fillStyle=ui.save.cleared[f.level]?'#92774b':'#a9ae8d66';c.beginPath();c.arc(x,y,2.6*unit,0,Math.PI*2);c.fill();if(i===page){c.strokeStyle='#806448';c.lineWidth=.7*unit;c.beginPath();c.arc(x,y,5*unit,0,Math.PI*2);c.stroke();}c.restore();});
    }
    const motion=ui.friendTransition,offset=ui.friendOffset??0;
    leaf(bookX,leafY,bookW,leafH,'scrapbook');
    c.save();c.beginPath();c.rect(bookX+6*unit,leafY+6*unit,bookW-12*unit,leafH-14*unit);c.clip();
    if(ui.reduced)paintFriend(chosen);
    else if(motion){
      const from=friends.find(f=>f.level===motion.fromLevel),t=1-(1-Math.min(1,motion.elapsed/motion.duration))**3;
      const x=motion.start+(-motion.direction*W-motion.start)*t;
      paintFriend(from,x);paintFriend(chosen,x+motion.direction*W);
    }else{
      paintFriend(chosen,offset);
      const direction=offset<0?1:-1,neighbor=friends[index+direction];
      if(offset&&neighbor)paintFriend(neighbor,offset+direction*W);
    }
    c.restore();paintPagination(chosen);
    for(const direction of [-1,1]){
      const neighbor=friends[index+direction];
      add({id:direction<0?'friend-prev':'friend-next',label:neighbor?`${direction<0?'上一位':'下一位'}伙伴：${neighbor.name}`:direction<0?'已经是第一位伙伴':'已经是最后一位伙伴',x:direction<0?cx-102*unit:cx+102*unit-touch,y:pagerY,w:touch,h:touch,kind:'journal-arrow',direction,disabled:!neighbor,unread:!!ui.save.unreadFriends?.[neighbor?.level],action:neighbor?'friend:'+neighbor.level:''});
    }
    if(memory&&!motion&&!offset){
      // Recall belongs to the printed buddy illustration; the primary exit keeps its fixed slot.
      label('回看归队 ›',cx,photoY+photoH-7*unit,10*unit,MUTED,'center',pw-16*unit);
      add({id:'memory-16',label:'回看归队',x:px,y:photoY,w:pw,h:photoH,kind:'hit-only',action:'arrival:16'});
    }
    const exit=ui.returnMode==='result'?'result':'chapter';
    add({...primaryAction,id:'return',label:exit==='result'?'返回救援成果':'返回航线',navIcon:'back',action:exit});
    return true;
  }
  // Pagination and captions belong to the paper; the primary action sits below it.
  const contentTop=nav(ui,add),paperX=cardX,paperW=cardW;
  const paperTop=contentTop+(small?8:13)*unit,paperBottom=actionY-actionGap,paperH=paperBottom-paperTop;
  leaf(paperX,paperTop,paperW,paperH,'scrapbook');
  const contentLeft=paperX+14*unit,contentRight=paperX+paperW-14*unit,contentWidth=contentRight-contentLeft;
  const top=paperTop+(tight?10:small?16:24)*unit;
  if(ui.mode==='album'){
    const all=catalog.chapters.filter(ch=>ch.postcardAvailable),pages=Math.max(1,Math.ceil(all.length/3));
    const page=Math.max(0,Math.min(pages-1,ui.albumPage??0));
    label('旅途相册',cx,top+14*unit,(small?29:37)*unit,INK,'center',290);if(!tight)flourish(top+45*unit);
    stamp(`已收藏 ${all.filter(ch=>catalog.chapterComplete(ui.save,ch)).length} / ${all.length} 张`,cx,top+(tight?48:70)*unit,14*unit,'#965446',145*unit);
    const pagerY=paperBottom-touch-12*unit,spreadY=top+(tight?70:100)*unit;
    // Three keepsakes per spread: two above, one below. Reserve the pager first;
    // photo and caption share each mount rather than forming a separate list row.
    const spreadH=pagerY-spreadY-12*unit,rowGap=(tight?12:24)*unit;
    const mountH=Math.min(196*unit,(spreadH-rowGap-10*unit)/2);
    const mountW=Math.min(142*unit,(contentWidth-28*unit)/2);
    const spreadTop=spreadY+(spreadH-(mountH*2+rowGap))/2;
    for(const [i,ch] of all.slice(page*3,page*3+3).entries()){
      const progress=catalog.postcardProgress(ui.save,ch.id),owned=catalog.chapterComplete(ui.save,ch);
      const mx=i===2?cx:cx+(i===0?-1:1)*(mountW/2+12*unit);
      const my=spreadTop+(i===2?mountH+rowGap:0)+(i===1?5*unit:0)+mountH/2;
      const angle=[-.045,.035,-.025][i],pad=(small?5:7)*unit,captionH=(tight?37:46)*unit;
      const photoH=mountH-captionH-pad,photoW=mountW-pad*2;
      // Axis-aligned touch bounds include the rotated mount, without overlapping neighbors.
      const bw=Math.cos(angle)*mountW+Math.abs(Math.sin(angle))*mountH;
      const bh=Math.cos(angle)*mountH+Math.abs(Math.sin(angle))*mountW;
      add({id:'album-card-'+ch.id,label:`翻开${ch.name}明信片，${owned?'已收藏':`碎片 ${progress?.count??0} / ${progress?.total??4}`}`,x:mx-bw/2,y:my-bh/2,w:bw,h:bh,kind:'hit-only',action:'postcard:'+ch.id});
      c.save();c.translate(mx,my);c.rotate(angle);
      photoPaper(-mountW/2,-mountH/2,mountW,mountH);
      const px=-mountW/2+pad,py=-mountH/2+pad;
      postcardPreview(ch.id,null,px,py,photoW,photoH,!progress?.count);
      tape(0,-mountH/2+2*unit,mountW*.48,ch.id);
      label(ch.name,0,mountH/2-captionH+(tight?12:15)*unit,(tight?17:20)*unit,INK,'center',mountW-12*unit);
      const statusY=mountH/2-(tight?9:12)*unit;
      if(owned)stamp('已收藏',0,statusY,11*unit,'#965446',72*unit);
      else label(progress?.count?`已收集 ${progress.count} / ${progress.total} 块`:'尚未收集',0,statusY,(tight?10:11)*unit,MUTED,'center',mountW-10*unit);
      c.restore();
    }
    if(!tight){sprig(contentLeft+20*unit,spreadTop+spreadH-22*unit,26*unit);sprig(contentRight-31*unit,spreadTop+spreadH-39*unit,22*unit);}
    add({id:'album-prev',label:'上一页',x:cx-102*unit,y:pagerY,w:touch,h:touch,kind:'journal-arrow',direction:-1,disabled:page===0,action:'album-prev'});
    label(`${String(page+1).padStart(2,'0')} / ${String(pages).padStart(2,'0')}`,cx,pagerY+touch/2,15*unit,MUTED,'center',120);
    add({id:'album-next',label:'下一页',x:cx+102*unit-touch,y:pagerY,w:touch,h:touch,kind:'journal-arrow',direction:1,disabled:page===pages-1,action:'album-next'});
    add({id:'album-return',label:['home','chapter'].includes(ui.albumBack)?'返回航线':ui.albumBack==='result'?'返回救援成果':ui.albumBack==='postcard'?'返回明信片':`返回第 ${String(ui.level.id).padStart(2,'0')} 关`,...primaryAction,navIcon:'back',action:ui.albumBack==='home'?'chapter':'album-back'});
    return true;
  }
  const ch=catalog.chapters.find(ch=>ch.id===ui.postcardId);if(!ch)return true;
  const progress=catalog.postcardProgress(ui.save,ch.id),complete=!!progress.complete;
  label(ch.name,cx,top+15*unit,(small?29:37)*unit,INK,'center',290);if(!small)flourish(top+48*unit);
  const artTop=top+(complete?(small?49:77):(tight?68:small?88:120))*unit;
  if(!complete){
    label(`明信片 · ${progress.count} / ${progress.total}`,cx,top+(small?46:78)*unit,16*unit,MUTED,'center',280);
    const bottom=paperBottom-(tight?39:49)*unit,available=bottom-artTop;
    const caption=(small?32:40)*unit,rowGap=(small?20:25)*unit,framePad=(small?5:7)*unit;
    const g=(small?20:26)*unit,side=Math.min((contentWidth-g-4*framePad-12*unit)/2,(available-2*caption-rowGap-14*unit)/2),photoW=side+2*framePad,photoH=side+caption;
    const gridW=photoW*2+g,x0=(contentLeft+contentRight-gridW)/2,y0=artTop+Math.max(7*unit,(available-(photoH*2+rowGap))/2);
    progress.milestones.forEach((level,i)=>{
      const x=x0+i%2*(photoW+g),y=y0+Math.floor(i/2)*(photoH+rowGap)+(i%2?4:-2)*unit,got=progress.collected.includes(level);
      c.save();c.translate(x+photoW/2,y+photoH/2);c.rotate([-.035,.028,.025,-.03][i]);c.translate(-x-photoW/2,-y-photoH/2);
      photoPaper(x,y,photoW,photoH);
      const sx=x+framePad,sy=y+framePad;
      postcardPreview(ch.id,i,sx,sy,side,side,!got);
      tape(x+photoW*.48,y+2*unit,photoW*.48,i);
      label(String(i+1).padStart(2,'0'),x+8*unit,y+side+(small?20:24)*unit,(tight?15:18)*unit,!got&&level===progress.nextLevel?'#a66e3c':MUTED,'left',24*unit);
      label(`第${level}关${got?' ✓':''}`,x+photoW-6*unit,y+side+(small?20:24)*unit,(small?12:14)*unit,MUTED,'right',photoW-37*unit);
      if(!got&&level===progress.nextLevel)line(x+8*unit,y+photoH-4*unit,18*unit,'#a66e3c88');c.restore();
    });
    label(progress.nextLevel?`下一块 · 完成第 ${progress.nextLevel} 关`:`完成${ch.name}，收下完整明信片`,cx,paperBottom-24*unit,15*unit,MUTED,'center',300);
  }else{
    const stampY=paperBottom-35*unit,availableH=stampY-artTop-31*unit;
    const captionH=(small?58:78)*unit,cardW=contentWidth,photoSide=Math.min(availableH-captionH-12*unit,(cardW-12*unit)*(ch.id===1?1402/1122:1));
    const cardH=photoSide+captionH+12*unit,x=(contentLeft+contentRight-cardW)/2,y=artTop+Math.max(0,(availableH-cardH)/2);
    c.save();c.translate(x+cardW/2,y+cardH/2);c.rotate(-.007);c.translate(-x-cardW/2,-y-cardH/2);
    photoPaper(x,y,cardW,cardH);
    image('journal-postcard-'+ch.id,null,x+6*unit,y+6*unit,cardW-12*unit,photoSide,'cover');tape(x+30*unit,y+2*unit,43*unit,0);
    ch.caption.forEach((text,i)=>label(text,cx,y+photoSide+23*unit+i*(small?22:28)*unit,(small?16:19)*unit,'#674b32','center',cardW-10*unit));
    tape(x+cardW-17*unit,y+cardH-7*unit,35*unit,2);c.restore();
    if(ui.postcardCelebration){icon('spark',cx-97*unit,stampY,7*unit,'#b19762');icon('spark',cx+97*unit,stampY,7*unit,'#b19762');}
    stamp(ui.postcardCelebration?'满载而归':'已收藏',cx,stampY,(small?20:25)*unit,'#965446',(ui.postcardCelebration?155:135)*unit);
  }
  if(ui.postcardCelebration&&complete){
    const transition=ui.chapterTransition,reveal=transition?.kind==='postcard'?Math.min(1,transition.elapsed/(transition.duration??720)):1;
    if(reveal>=.85){
      const current=ui.save.current,currentLevel=current&&catalog.levels.find(level=>level.id===current.levelId);
      const ongoing=current?.levelId>ch.end&&currentLevel&&!completeLevel(currentLevel,current.placements),next=catalog.chapters.find(next=>next.id===ch.id+1);
      add({id:'journey-next',label:ongoing?`继续第 ${String(ui.save.current.levelId).padStart(2,'0')} 关`:next?`前往${next.name}`:'回看旅程',...primaryAction,navIcon:'next',action:'journey-next'});
    }
  }else add({id:'scene-back',label:ui.sceneBack==='album'?'返回相册':'返回航线',...primaryAction,navIcon:'back',action:'scene-back'});
  return true;
}

module.exports={paintJournalCollection};
