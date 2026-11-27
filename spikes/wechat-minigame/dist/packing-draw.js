// Generated from demo/packing-draw.js by build.mjs. Do not edit.
const {paintPlushBody}=require('./packing-plush.js');
const {paintJournalSky}=require('./journal-atmosphere.js');
const {packingHangarLayout,hangarPocketGeometry,paintHangarHull,paintHangarPanel,paintHangarShadow}=require('./packing-hangar.js');
/** Production Canvas drawing contract. No DOM, game mutation, document artwork, or hidden timers.
 * The caller owns image/font loading, pointer input, game rules, and frame scheduling.
 * Adapted from the approved production draw.mjs; record is live rule state.
 * No preview scene selectors or fixtures are included.
 */
const INK='#523b29', PAPER='#f4dfb8', TEAL='#245e59';
let clothPatterns=new WeakMap(),contextFonts=new WeakMap(),displayFonts=new WeakMap();
function clearPackingDrawingCache(){clothPatterns=new WeakMap();contextFonts=new WeakMap();displayFonts=new WeakMap();}
function clothPattern(ctx,image){let cache=clothPatterns.get(ctx);if(!cache||cache.image!==image){cache={image,pattern:ctx.createPattern(image,'repeat')};clothPatterns.set(ctx,cache);}return cache.pattern;}
const HANGAR_PIGMENT={A:'#8ac78a',B:'#eed073',C:'#c7a8d7'};
const PIGMENT={A:'#9bd481',B:'#fbd05f',C:'#c18acd',D:'#eb9b82',E:'#92bbd6',F:'#b99acc',G:'#aac586'};
const REQUIRED_IMAGES=['journal-play-sky','pk-cabin-single','pk-cabin-wide','pk-paper-panel','pk-pocket-panel','pk-leather-button','pk-cloth'];
function rounded(ctx,x,y,w,h,r=8){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();}
function contour(ctx,cells,u,r=u*.19){
 const set=new Set(cells.map(c=>c.join(','))),edges=[];
 for(const[x,y]of cells){if(!set.has(`${x},${y-1}`))edges.push([[x,y],[x+1,y]]);if(!set.has(`${x+1},${y}`))edges.push([[x+1,y],[x+1,y+1]]);if(!set.has(`${x},${y+1}`))edges.push([[x+1,y+1],[x,y+1]]);if(!set.has(`${x-1},${y}`))edges.push([[x,y+1],[x,y]]);}
 ctx.beginPath();while(edges.length){const edge=edges.shift(),vertices=[edge[0]],start=edge[0].join();let end=edge[1];while(end.join()!==start){vertices.push(end);const i=edges.findIndex(e=>e[0].join()===end.join());if(i<0)throw Error('Open polyomino contour');end=edges.splice(i,1)[0][1];}
 const corners=vertices.filter((p,i)=>{const a=vertices[(i+vertices.length-1)%vertices.length],b=vertices[(i+1)%vertices.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);}).map(p=>p.map(n=>n*u));
 const stops=corners.map((p,i)=>{const a=corners[(i+corners.length-1)%corners.length],b=corners[(i+1)%corners.length],rad=Math.min(r,Math.hypot(p[0]-a[0],p[1]-a[1])/3,Math.hypot(p[0]-b[0],p[1]-b[1])/3);return{p,inside:p.map((n,j)=>n+Math.sign(a[j]-n)*rad),outside:p.map((n,j)=>n+Math.sign(b[j]-n)*rad)};});
 ctx.moveTo(...stops[0].inside);for(const p of stops){ctx.lineTo(...p.inside);ctx.quadraticCurveTo(...p.p,...p.outside);}ctx.closePath();}
}
function faceOnFabric(cells){const occupied=new Set(cells.map(([x,y])=>`${x},${y}`)),center={x:cells.reduce((s,c)=>s+c[0]+.5,0)/cells.length,y:cells.reduce((s,c)=>s+c[1]+.5,0)/cells.length};if([[0,0],[-.47,-.22],[.47,-.22],[-.47,.35],[.47,.35]].every(([dx,dy])=>occupied.has(`${Math.floor(center.x+dx)},${Math.floor(center.y+dy)}`)))return center;const near=cells.reduce((a,b)=>Math.hypot(a[0]+.5-center.x,a[1]+.5-center.y)<=Math.hypot(b[0]+.5-center.x,b[1]+.5-center.y)?a:b);return{x:near[0]+.5,y:near[1]+.5};}
function poseCells(piece,pose){let cells=piece.cells.map(c=>[...c]);for(let i=0;i<(pose.r??0)%4;i++)cells=cells.map(([x,y])=>[-y,x]);const mx=Math.min(...cells.map(c=>c[0])),my=Math.min(...cells.map(c=>c[1]));return cells.map(([x,y])=>[x-mx+(pose.x??0),y-my+(pose.y??0)]);}
function layout({width:w,height:h,safeTop=24,safeBottom=16,capsuleReserved=null,navCenterY=safeTop+22},hangar=false){
 if(hangar)return packingHangarLayout({width:w,height:h,safeTop,safeBottom,capsuleReserved,navCenterY});
 const small=h<700,margin=w<=320?12:16,panelW=Math.min(w-2*margin,398),left=(w-panelW)/2,gap=small?4:10;
 const nav={x:margin,y:safeTop,w:96,h:44,centerY:navCenterY};
 const goal={x:left,y:Math.max(safeTop+44,navCenterY+22)+4,w:panelW,h:small?44:64};
 // The approved bottom panel owns BOTH the tool row and the inspection CTA.
 // Recover space from idle paper and pocket padding, not from the puzzle grid.
 const tools={x:left+4,y:h-safeBottom-(small?98:120),w:panelW-8,h:small?98:120};
 const toolRow={x:tools.x+8,y:tools.y+(small?2:6),w:tools.w-16,h:small?44:56};
 const primary={x:tools.x+14,y:toolRow.y+toolRow.h+8,w:tools.w-28,h:small?44:46};
 const pocket={x:left,y:tools.y-gap-(small?90:150),w:panelW,h:small?90:150};
 const note={x:left+4,y:pocket.y-gap-(small?32:48),w:panelW-8,h:small?32:48};
 const ship={x:Math.max(6,left-7),y:goal.y+goal.h+4,w:Math.min(w-12,panelW+14),h:note.y-goal.y-goal.h-8};
 return{small,nav,goal,ship,note,pocket,tools,toolRow,primary,capsuleReserved:capsuleReserved??{x:w-112,y:navCenterY-16,w:100,h:32}};
}
function centeredText(ctx,text,x,y,size=16,color=INK,display=false){ctx.font=`normal ${size}px ${(display?displayFonts:contextFonts).get(ctx)??'"Packing Journal"'}, serif`;ctx.fillStyle=color;ctx.textAlign='left';const m=ctx.measureText(text),left=Number.isFinite(m.actualBoundingBoxLeft)?m.actualBoundingBoxLeft:0,right=Number.isFinite(m.actualBoundingBoxRight)?m.actualBoundingBoxRight:m.width;const ascent=Number.isFinite(m.actualBoundingBoxAscent)?m.actualBoundingBoxAscent:size*.75,descent=Number.isFinite(m.actualBoundingBoxDescent)?m.actualBoundingBoxDescent:size*.15;ctx.textBaseline='alphabetic';ctx.fillText(text,x+(left-right)/2,y+(ascent-descent)/2);return{width:left+right,height:ascent+descent};}
function drawIcon(ctx,name,x,y,size=26,color=INK){name=name.replace(/^pk-icon-/,'');name=({rotate:'turn','lock-open':'open','lock-closed':'closed',prev:'back',skip:'next'})[name]??name;ctx.save();ctx.translate(x,y);ctx.scale(size/34,size/34);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.4;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
 if(name==='back'){ctx.moveTo(22,5);ctx.lineTo(9,17);ctx.lineTo(22,29);}
 else if(name==='next'){ctx.moveTo(12,5);ctx.lineTo(25,17);ctx.lineTo(12,29);}
 else if(name==='menu'){for(const yy of[8,17,26]){ctx.moveTo(5,yy);ctx.lineTo(29,yy);}}
 else if(name==='close'){ctx.moveTo(8,8);ctx.lineTo(26,26);ctx.moveTo(26,8);ctx.lineTo(8,26);}
 else if(name==='undo'){ctx.moveTo(12,7);ctx.lineTo(5,14);ctx.lineTo(12,21);ctx.moveTo(6,14);ctx.lineTo(19,14);ctx.bezierCurveTo(33,14,32,29,19,29);}
 else if(name==='turn'||name==='cabin-turn'){ctx.rect(4,20,8,8);ctx.moveTo(9,11);ctx.bezierCurveTo(18,-1,34,9,27,22);ctx.moveTo(22,18);ctx.lineTo(27,24);ctx.lineTo(32,18);}
 else if(name==='closed'||name==='open'){rounded(ctx,9,15,16,14,2);ctx.stroke();ctx.beginPath();ctx.moveTo(12,15);ctx.lineTo(12,9);ctx.bezierCurveTo(12,1,23,1,23,9);if(name==='closed')ctx.lineTo(23,15);ctx.moveTo(17,20);ctx.lineTo(17,24);}
 else if(name==='hint'){ctx.moveTo(12,7);ctx.quadraticCurveTo(17,0,22,7);ctx.moveTo(10,10);ctx.lineTo(24,10);ctx.lineTo(26,28);ctx.lineTo(8,28);ctx.closePath();ctx.moveTo(17,13);ctx.lineTo(17,24);ctx.moveTo(7,30);ctx.lineTo(27,30);}
 else if(name==='book'){ctx.moveTo(17,8);ctx.quadraticCurveTo(9,3,3,7);ctx.lineTo(3,29);ctx.quadraticCurveTo(10,25,17,29);ctx.quadraticCurveTo(24,25,31,29);ctx.lineTo(31,7);ctx.quadraticCurveTo(24,3,17,8);ctx.lineTo(17,29);}
 else if(name==='setting'){ctx.arc(17,17,9,0,Math.PI*2);ctx.moveTo(20,17);ctx.arc(17,17,3,0,Math.PI*2);for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.moveTo(17+Math.cos(a)*11,17+Math.sin(a)*11);ctx.lineTo(17+Math.cos(a)*15,17+Math.sin(a)*15);}}
 else if(name==='inspect'){ctx.arc(14,14,10,0,Math.PI*2);ctx.moveTo(21,21);ctx.lineTo(30,30);}
 else if(name==='check'){ctx.moveTo(6,17);ctx.lineTo(14,25);ctx.lineTo(28,8);}
 else if(name==='invalid'){ctx.moveTo(9,9);ctx.lineTo(25,25);ctx.moveTo(25,9);ctx.lineTo(9,25);}
 else if(name==='play'){ctx.moveTo(11,5);ctx.lineTo(27,17);ctx.lineTo(11,29);ctx.closePath();}
 ctx.stroke();ctx.restore();}
function sourceInfo(id,images,manifest){const [base,variant]=id.split(':');const image=images[base],entry=manifest?.resources?.find(r=>r.id===base),original=entry?.spec??entry?.drawing??{},s={...original,...(original.variants?.[variant]??{})},crop=s.crop??{x:0,y:0,width:image?.width??entry?.width??1,height:image?.height??entry?.height??1};return{image,entry,s,crop};}
function imageAt(ctx,id,rect,images,manifest,{cover=false,sliced=false}={}){const{image,s,crop}=sourceInfo(id,images,manifest);if(!image)return false;let{x,y,w,h}=rect;const c=Array.isArray(crop)?{x:crop[0],y:crop[1],width:crop[2],height:crop[3]}:crop;
 if(sliced&&s.slice){const b=s.slice,ratio=Math.min(1,w/c.width,h/c.height),l=b.left*ratio,t=b.top*ratio,r=b.right*ratio,bt=b.bottom*ratio,sx=[c.x,c.x+b.left,c.x+c.width-b.right,c.x+c.width],sy=[c.y,c.y+b.top,c.y+c.height-b.bottom,c.y+c.height],dx=[x,x+l,x+w-r,x+w],dy=[y,y+t,y+h-bt,y+h];for(let yy=0;yy<3;yy++)for(let xx=0;xx<3;xx++)ctx.drawImage(image,sx[xx],sy[yy],sx[xx+1]-sx[xx],sy[yy+1]-sy[yy],dx[xx],dy[yy],dx[xx+1]-dx[xx],dy[yy+1]-dy[yy]);}
 else if(cover){const k=Math.max(w/c.width,h/c.height),sw=w/k,sh=h/k;ctx.drawImage(image,c.x+(c.width-sw)/2,c.y+(c.height-sh)/2,sw,sh,x,y,w,h);}else ctx.drawImage(image,c.x,c.y,c.width,c.height,x,y,w,h);return true;}
function paintCabinHull(ctx,id,ship,stretch,images,manifest){
 if(!stretch){imageAt(ctx,id,ship,images,manifest);return;}
 const {image,crop}=sourceInfo(id,images,manifest);if(!image)return;
 const [sx,sy,sw,sh]=Array.isArray(crop)?crop:[crop.x,crop.y,crop.width,crop.height];
 // Extend the quiet sidewalls between the lanterns and rivets. Keep both caps at the source scale.
 const start=sh*297/521,end=sh*318/521,scale=ship.w/sw;
 const top=start*scale,bottom=end*scale+stretch;
 ctx.drawImage(image,sx,sy,sw,start,ship.x,ship.y,ship.w,top);
 ctx.drawImage(image,sx,sy+start,sw,end-start,ship.x,ship.y+top,ship.w,bottom-top);
 ctx.drawImage(image,sx,sy+end,sw,sh-end,ship.x,ship.y+bottom,ship.w,ship.h-bottom);
}
function paintCabinFloor(ctx,id,b,images,manifest){
 const {image,s}=sourceInfo(id,images,manifest),a=s.aperture;if(!image||!a)return;
 // The board uses only inner fabric, leaving the copper rim and shell intact.
 const inset=.025;ctx.drawImage(image,(a.x+inset)*image.width,(a.y+inset)*image.height,(a.width-2*inset)*image.width,(a.height-2*inset)*image.height,b.x,b.y,b.w,b.h);
}
function panel(ctx,id,r,images,manifest){if(!imageAt(ctx,id,r,images,manifest,{sliced:true})){rounded(ctx,r.x,r.y,r.w,r.h,12);ctx.fillStyle=PAPER;ctx.fill();ctx.strokeStyle='#a77b48';ctx.stroke();}}
// The paper tab is in the fixed top cap of the nine-slice, not in its stretched centre.
function pocketTitleY(rect,images,manifest){const {entry,s}=sourceInfo('pk-pocket-panel',images,manifest),w=entry?.width??640,h=entry?.height??309;return rect.y+(s.titleAnchor?.[1]??.104)*h*Math.min(1,rect.w/w,rect.h/h);}
function plush(ctx,p,cells,u,origin,selected,images,markers,paintBody,hangar=false){ctx.save();ctx.translate(origin.x,origin.y);paintBody(ctx,{trace:c=>contour(c,cells,u,u*(hangar?.21:.32)),cells,u,color:(hangar?HANGAR_PIGMENT:PIGMENT)[p.id]??'#a6c6ae',texture:images['pk-cloth']?clothPattern(ctx,images['pk-cloth']):null,selected});
 const face=faceOnFabric(cells),cx=face.x*u,cy=face.y*u,f=Math.min(1.35,u/30)*(hangar?.73:1);ctx.save();ctx.translate(cx,cy);ctx.scale(f,f);ctx.fillStyle='#263d2b';for(const dx of[-5.8,5.8]){ctx.beginPath();ctx.ellipse(dx,-2.5,2.2,3,0,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#da9486';for(const dx of[-9,9]){ctx.beginPath();ctx.ellipse(dx,4.3,3,2.2,0,0,Math.PI*2);ctx.fill();}ctx.beginPath();ctx.moveTo(-3.8,3.8);ctx.quadraticCurveTo(0,9.1,3.8,3.8);ctx.strokeStyle='#30442c';ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
 if(p.locked||p.heavy){const cell=[...cells].sort((a,b)=>Math.hypot(b[0]+.73-face.x,b[1]+.22-face.y)-Math.hypot(a[0]+.73-face.x,a[1]+.22-face.y))[0],mw=Math.min(22,u*.50),mh=Math.min(18,u*.45),mx=(cell[0]+1)*u-mw-2,my=cell[1]*u+2;rounded(ctx,mx,my,mw,mh,2);ctx.fillStyle='#f6e2b2';ctx.fill();ctx.strokeStyle='#927044';ctx.lineWidth=.7;ctx.stroke();centeredText(ctx,p.locked?'固':'重',mx+mw/2,my+mh/2,Math.max(9,mh-3));markers.push({owner:p.id,type:p.locked?'fixed':'heavy',x:origin.x+mx,y:origin.y+my,w:mw,h:mh,cell:[...cell],face:{x:origin.x+cx,y:origin.y+cy},cellRect:{x:origin.x+cell[0]*u,y:origin.y+cell[1]*u,w:u,h:u},faceRect:{x:origin.x+cx-8*f,y:origin.y+cy-6*f,w:16*f,h:15*f}});}ctx.restore();}
function wrapped(ctx,text,r,size,maxLines=2,lineGap=5){ctx.font=`${size}px ${contextFonts.get(ctx)??'"Packing Journal"'}, serif`;const lines=[];let line='';for(const c of text){if(c==='\n'||ctx.measureText(line+c).width>r.w){lines.push(line);line=c==='\n'?'':c;}else line+=c;}if(line)lines.push(line);for(let i=1;i<lines.length;i++){if(/^[，。；：！？、）]/.test(lines[i])&&lines[i-1].length>1){const previous=lines[i-1];lines[i-1]=previous.slice(0,-1);lines[i]=previous.slice(-1)+lines[i];}}if(lines.length===2&&lines[1].length<4){const all=lines.join('');let split=Math.ceil(all.length/2);if(/^[，。；：！？、）]/.test(all.slice(split)))split--;lines[0]=all.slice(0,split);lines[1]=all.slice(split);}const used=lines.slice(0,maxLines),lineH=size+lineGap;used.forEach((l,i)=>centeredText(ctx,l,r.x+r.w/2,r.y+r.h/2+(i-(used.length-1)/2)*lineH,size));return{lines:used,overflow:lines.length>maxLines};}
// Caller supplies rule-projected availability, never inferred from a prior error banner.
function partnerRotation(record, mode, phase='playing') {
 const id=Object.hasOwn(mode,'selectedId')?mode.selectedId:record.selectedId;
 const piece=record.level.pieces.find(p=>p.id===id);
 const rule=record.rotationActions?.[id];
 const reason=!piece?'no-selection':piece.locked?'fixed':piece.heavy?'heavy':mode.dragging?'dragging':mode.busy?'transition':phase!=='playing'?'transition':!rule?.allowed?(rule?.reason??'unverified'):null;
 return {targetId:piece?.id??null,enabled:reason===null,reason,nearVisible:!!piece&&!piece.locked&&!piece.heavy&&!mode.dragging&&!mode.busy&&phase==='playing'};
}
const intersects=(a,b,gap=0)=>a.x<b.x+b.w+gap&&a.x+a.w>b.x-gap&&a.y<b.y+b.h+gap&&a.y+a.h>b.y-gap;
function bounds(cells,unit,origin){const xs=cells.map(c=>c[0]),ys=cells.map(c=>c[1]);return{x:origin.x+Math.min(...xs)*unit,y:origin.y+Math.min(...ys)*unit,w:(Math.max(...xs)-Math.min(...xs)+1)*unit,h:(Math.max(...ys)-Math.min(...ys)+1)*unit};}
function nearbyRotationBox(anchor, protectedRects, width, height, safeTop, safeBottom) {
 const cx=anchor.x+anchor.w/2,cy=anchor.y+anchor.h/2,candidates=[];
 const add=(x,y)=>candidates.push({x,y,w:44,h:44});
 add(anchor.x-52,cy-22);add(anchor.x+anchor.w+8,cy-22);add(cx-22,anchor.y-52);add(cx-22,anchor.y+anchor.h+8);
 // Fallback searches the nearest clear edge, never shrinks the target or covers a grid cell.
 const xs=new Set([12,width-56,cx-22]),ys=new Set([safeTop,height-safeBottom-44,cy-22]);for(const r of protectedRects){const g=r.clearance??4;xs.add(r.x-44-g);xs.add(r.x+r.w+g);ys.add(r.y-44-g);ys.add(r.y+r.h+g);}for(const y of ys)for(const x of xs)add(x,y);
 const fits=b=>b.x>=12&&b.x+b.w<=width-12&&b.y>=safeTop&&b.y+b.h<=height-safeBottom&&!protectedRects.some(r=>intersects(b,r,r.clearance??4));
 return candidates.filter(fits).sort((a,b)=>Math.hypot(a.x+22-cx,a.y+22-cy)-Math.hypot(b.x+22-cx,b.y+22-cy))[0]??null;
}
/** Returns logical-pixel metrics; input records are never changed. */
function render(ctx,{width,height,safeTop=24,safeBottom=16,capsuleReserved=null,navCenterY=safeTop+22,record:r,mode={},images={},manifest={},font='"Packing Journal"',displayFont=font,paintBody=paintPlushBody,ambientTime=null,now=0}){contextFonts.set(ctx,font);displayFonts.set(ctx,displayFont);if(typeof mode==='string')mode={phase:mode};const guidance=mode.guidance??(mode.hint?{kind:'tutorial',expanded:true}:null);const guidanceValid=!!guidance&&guidance.revision===r.revision&&guidance.valid!==false;const hintTarget=guidanceValid?guidance.target??null:null;mode={...mode,...(guidance?{ghost:hintTarget?.type==='placement',targetLock:hintTarget?.type==='lock'?hintTarget.index:undefined}:{})};const L=layout({width,height,safeTop,safeBottom,capsuleReserved,navCenterY},mode.hangar),controls=[],markers=[],texts=[],drag=[],partnerBounds=[],missingAssets=(L.hangar?[...REQUIRED_IMAGES,'pk-hangar-scene','pk-hangar-hull']:REQUIRED_IMAGES).filter(id=>!images[id]);
 ctx.save();ctx.clearRect(0,0,width,height);
 if(!imageAt(ctx,L.hangar?'pk-hangar-scene':'journal-play-sky',{x:0,y:0,w:width,h:height},images,manifest,{cover:true})){
  ctx.fillStyle='#27636a';ctx.fillRect(0,0,width,height);
 }
 if(!L.hangar&&ambientTime!==null)paintJournalSky(ctx,ambientTime,width,height,images['journal-play-sky']);
 const button=(id,b,label,kind,enabled=true,style='leather')=>{ctx.save();if(!enabled)ctx.globalAlpha=style==='paper'?.68:.48;if(L.hangar&&style==='round'){const cx=b.x+b.w/2,cy=b.visualCenterY??b.y+b.h/2;ctx.beginPath();ctx.arc(cx,cy,17,0,Math.PI*2);ctx.fillStyle='#253b3d';ctx.fill();ctx.strokeStyle='#ad8763';ctx.lineWidth=1.1;ctx.stroke();ctx.beginPath();ctx.arc(cx,cy,14,0,Math.PI*2);ctx.strokeStyle='#dec3a146';ctx.lineWidth=.65;ctx.stroke();}else if(style==='round'){ctx.beginPath();ctx.arc(b.x+b.w/2,b.y+b.h/2,20,0,Math.PI*2);ctx.fillStyle=TEAL;ctx.fill();ctx.strokeStyle='#be965d';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(b.x+b.w/2,b.y+b.h/2,16.5,0,Math.PI*2);ctx.lineWidth=.8;ctx.strokeStyle='#e7ce9c';ctx.stroke();}else if(L.hangar&&id==='hint-next')paintHangarPanel(ctx,b,true,images['pk-leather-button'],8);else if(style==='paper'||style==='held'){if(L.hangar&&id==='hint-collapse')paintHangarPanel(ctx,b,false,images['pk-paper-panel'],8);else panel(ctx,'pk-paper-panel',b,images,manifest);if(style==='held'){rounded(ctx,b.x+2,b.y+2,b.w-4,b.h-4,7);ctx.fillStyle='#71462dcc';ctx.fill();}}else if(style!=='plain'&&style!=='quiet')panel(ctx,b===L.primary||id==='packing-inspect-close'?'pk-leather-button:primary':'pk-leather-button',b,images,manifest);const primary=b===L.primary||id==='packing-inspect-close',fontSize=primary?(L.small?18:22):(L.small?14:16);const color=style==='paper'||style==='quiet'?INK:'#f7e6bd',sz=primary?25:L.hangar&&style==='round'?18:label?21:27,group=label?sz+5+ctx.measureText(label).width:sz;if(label){ctx.font=`${fontSize}px ${displayFonts.get(ctx)??'"Packing Journal"'}, serif`;const tw=ctx.measureText(label).width,g=(kind?sz+5:0)+tw;if(kind)drawIcon(ctx,kind,b.x+(b.w-g)/2,b.y+(b.h-sz)/2,sz,color);centeredText(ctx,label,b.x+(b.w-g)/2+(kind?sz+5:0)+tw/2,b.y+b.h/2,fontSize,color,true);}else drawIcon(ctx,kind,b.x+(b.w-sz)/2,(b.visualCenterY??b.y+b.h/2)-sz/2,sz,color);ctx.restore();controls.push({id,...b,enabled,kind,label});};
 button('back',{x:L.nav.x,y:L.nav.y,w:44,h:44,visualCenterY:L.nav.centerY},'','back',true,L.hangar?'round':'plain');button('menu',{x:L.nav.x+52,y:L.nav.y,w:44,h:44,visualCenterY:L.nav.centerY},'','menu',!mode.completion,L.hangar?'round':'plain');panel(ctx,'pk-paper-panel',L.goal,images,manifest);const count=Object.keys(r.placed).length,total=r.level.pieces.length;
 imageAt(ctx,L.hangar?'pk-hangar-hull':'pk-cabin-single',{x:L.goal.x+10,y:L.goal.y+11,w:L.goal.h-20,h:L.goal.h-20},images,manifest);
 const gx=L.goal.x+L.goal.h-4,titleW=L.goal.w-L.goal.h-(r.saveStatus?80:65);centeredText(ctx,r.context?.title??(r.globalNo!=null?`第${r.globalNo}关 · 船舱拼装`:`P${String(r.level.id).padStart(2,'0')} · 船舱拼装`),gx+titleW/2,L.goal.y+L.goal.h*.35,L.small?17:23,INK,!L.hangar);centeredText(ctx,r.saveStatus?.text??(L.hangar?'让所有伙伴登船':'把伙伴安顿进船舱'),gx+titleW/2,L.goal.y+L.goal.h*.69,L.small?12:14);if(r.saveStatus){button('retry-save',{x:L.goal.x+L.goal.w-78,y:L.goal.y+(L.goal.h-44)/2,w:70,h:44},'重试','undo',true,'paper');}else{centeredText(ctx,'已登船',L.goal.x+L.goal.w-39,L.goal.y+L.goal.h*.28,12);centeredText(ctx,`${count} / ${total}`,L.goal.x+L.goal.w-39,L.goal.y+L.goal.h*.65,L.small?20:24);}
 const {cabins,cabinId,ship,aperture,board,stretch}=boardGeometry(r.level,L,images,manifest),u=board.cell;
 const phase=mode.phase??'playing',rotation=partnerRotation(r,mode,phase),shift=phase==='departing'?-(mode.progress??.55)*(height*.53):0;
 ctx.save();if(phase==='departing'){ctx.beginPath();ctx.rect(L.ship.x,L.ship.y,L.ship.w,L.ship.h);ctx.clip();}ctx.translate(0,shift);
 if(L.hangar){
  if(phase!=='departing'){
   const ramp=ship.y+ship.h;
   for(const foot of [.15,.85])paintHangarShadow(ctx,ship.x+ship.w*foot,ramp-18,ship.w*.1,8,'#1a141ba0');
   paintHangarShadow(ctx,width*.63,ramp+5,width*.28,18,'#ffba6538');
   paintHangarShadow(ctx,width/2,ramp-3.7,width*.34,L.small?4:6,'#19121ddd');
  }
  paintHangarHull(ctx,images[cabinId],ship,board);
 }else paintCabinHull(ctx,cabinId,ship,stretch,images,manifest);
 ctx.save();ctx.translate(board.x,board.y);
 if(L.hangar){rounded(ctx,0,0,board.w,board.h,3);ctx.fillStyle='#214547';ctx.fill();}
 else{
  rounded(ctx,-2,-2,board.w+4,board.h+4,4);ctx.fillStyle=TEAL;ctx.fill();
  paintCabinFloor(ctx,cabinId,{x:0,y:0,w:board.w,h:board.h},images,manifest);
  ctx.strokeStyle='#af874f';ctx.lineWidth=3;ctx.stroke();
 }const valid=new Set(r.level.board.map(c=>c.join(',')));for(let y=0;y<r.level.height;y++)for(let x=0;x<r.level.width;x++){const bx=x*u,by=y*u;ctx.strokeStyle=L.hangar?'#abcebd62':'#bedaccb0';ctx.lineWidth=L.hangar?.7:1;ctx.strokeRect(bx,by,u,u);if(!valid.has(`${x},${y}`)){rounded(ctx,bx+1,by+1,u-2,u-2,3);ctx.fillStyle='#9d724e';ctx.fill();ctx.strokeStyle='#d2ae71';ctx.stroke();for(const xx of[.2,.8])for(const yy of[.2,.8]){ctx.beginPath();ctx.arc(bx+u*xx,by+u*yy,Math.max(1,u*.035),0,Math.PI*2);ctx.fillStyle='#e0bc80';ctx.fill();}ctx.strokeStyle='#755139';ctx.beginPath();ctx.moveTo(bx+u*.25,by+u*.55);ctx.lineTo(bx+u*.75,by+u*.55);ctx.stroke();}}
 ctx.restore();for(const p of r.level.pieces)if(r.placed[p.id]&&!(mode.dragging&&mode.selectedId===p.id)){const group=r.motion?.groups?.find(g=>g.carried.includes(p.id)),before=r.motion?.before?.[p.id];ctx.save();if(group&&before){const cabin=cabins[group.index],cx=board.x+(cabin.x+cabin.size/2)*u,cy=board.y+(cabin.y+cabin.size/2)*u;ctx.translate(cx,cy);ctx.rotate((group.turns===3?-1:1)*Math.PI/2*r.motion.progress);ctx.translate(-cx,-cy);}plush(ctx,p,group&&before?poseCells(p,before):r.placed[p.id],u,board,rotation.targetId===p.id||hintTarget?.id===p.id,images,markers,paintBody,L.hangar);ctx.restore();partnerBounds.push({id:p.id,...bounds(r.placed[p.id],u,board)});}
 ctx.save();ctx.translate(board.x,board.y);cabins.forEach(c=>{rounded(ctx,c.x*u+1,c.y*u+1,c.size*u-2,c.size*u-2,3);ctx.lineWidth=3;ctx.strokeStyle='#b68749';ctx.stroke();ctx.lineWidth=.8;ctx.strokeStyle='#f1d49d';ctx.stroke();});const projections=mode.preview&&r.preview?Object.entries(r.preview.placed):[];for(const[id,cells]of projections){contour(ctx,cells,u);ctx.fillStyle='#f9dfa921';ctx.fill();ctx.strokeStyle='#ffe0a1';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);}if(r.ghost&&(mode.ghost||mode.dragging||mode.placementPreview)){const cells=r.ghost.cells??poseCells(r.level.pieces.find(p=>p.id===r.ghost.id),r.ghost.pose);contour(ctx,cells,u);ctx.fillStyle=r.ghost.valid?'#f9dfa92a':'#b7684933';ctx.fill();ctx.strokeStyle=r.ghost.valid?'#ffe0a1':'#edb07b';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);if(!r.ghost.valid)for(const hit of r.rejection?.conflictCells??[cells[0]])drawIcon(ctx,'invalid',(hit[0]+.2)*u,(hit[1]+.2)*u,u*.6,'#eec299');}if(r.blocked){for(const id of r.blocked){if(!r.placed[id])continue;contour(ctx,r.placed[id],u);ctx.lineWidth=2;ctx.strokeStyle='#e7ad72';ctx.setLineDash([4,2]);ctx.stroke();ctx.setLineDash([]);}}
 if(phase==='closing'||phase==='departing'){const p=phase==='departing'?1:mode.progress??.55;ctx.save();rounded(ctx,0,0,board.w,board.h,4);ctx.clip();for(const side of[0,1]){const xx=side?board.w*(1-p/2):0,ww=board.w*p/2;ctx.fillStyle='#e9d6ae';ctx.fillRect(xx,0,ww,board.h);if(images['journal-crumpled-paper']){ctx.globalAlpha=.3;ctx.drawImage(images['journal-crumpled-paper'],xx,0,ww,board.h);ctx.globalAlpha=1;}ctx.strokeStyle='#a9814c';ctx.strokeRect(xx,0,ww,board.h);}ctx.restore();}ctx.restore();ctx.restore();
 if(phase==='playing'){const controlY=stretch?Math.max(L.goal.y+L.goal.h,board.y-52):Math.max(L.ship.y,board.y-48);cabins.forEach((c,i)=>{const pairW=r.level.clutch?120:100,pairX=cabins.length===1?L.ship.x+8:i===0?L.ship.x+8:L.ship.x+L.ship.w-pairW-8;button(`turn-${i}`,{x:pairX,y:controlY,w:44,h:44},'','cabin-turn',!mode.busy&&r.state.heldCabin!==i,'round');if(hintTarget?.type==='cabin'&&hintTarget.index===i){const target=controls[controls.length-1];rounded(ctx,target.x+1,target.y+1,target.w-2,target.h-2,12);ctx.strokeStyle='#ffdf95';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);target.hintTarget=true;}if(r.level.clutch){const lock={x:pairX+52,y:controlY,w:68,h:44};button(`hold-${i}`,lock,i?'右舱':'左舱',r.state.heldCabin===i?'closed':'open',!mode.busy,r.state.heldCabin===i?'held':'paper');if(mode.targetLock===i){rounded(ctx,lock.x+1,lock.y+1,lock.w-2,lock.h-2,8);ctx.strokeStyle='#ffdf95';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);}}else{const label={x:pairX+52,y:controlY+8,w:48,h:28};panel(ctx,'pk-paper-panel',label,images,manifest);centeredText(ctx,cabins.length===1?'转舱':i?'右舱':'左舱',label.x+label.w/2,label.y+label.h/2,13);}});}
 const expanded=guidanceValid&&!!guidance?.expanded;
 const nextLayer=expanded&&guidance.kind==='hint'&&['observe','relation'].includes(guidance.layer);
 if(L.hangar){
  const feedback=mode.note??r.rejection?.text??(mode.dragging&&r.ghost?.valid?'可以放，松手就好':null);
  const caption=expanded?(feedback??guidance.text):feedback;
  if(caption){
   const n=expanded?L.note:L.feedback;
   panel(ctx,'pk-paper-panel',n,images,manifest);
   const close={x:n.x+n.w-50,y:n.y+(n.h-44)/2,w:44,h:44};
   const action={x:close.x-108,y:close.y,w:100,h:44};
   const end=expanded?(nextLayer?action.x:close.x)-6:n.x+n.w-9;
   const body={x:n.x+10,y:n.y+4,w:end-n.x-10,h:n.h-8};
   texts.push({...wrapped(ctx,caption,body,14,2,4),rect:body});
   if(expanded){
    if(nextLayer)button('hint-next',action,'查看具体动作','',!guidance.loading);
    button(guidance.kind==='tutorial'?'teaching-collapse':'hint-collapse',close,'','close',true,'paper');
   }
  }
 }else{
 panel(ctx,'pk-paper-panel',L.note,images,manifest);
 const note=mode.note??r.rejection?.text??(mode.preview?'按住看结果 · 松手提交':mode.hint?'铜框外仍可放置，但不随船舱转动。':phase==='closing'?'伙伴坐稳，舱门合拢':phase==='departing'?'出发，下一站见！':phase==='complete'?'全员登船，准备出发':`拖入伙伴，填满${r.level.board.length}格`);
 const actionWidth=expanded?(nextLayer?116:56):0,body={x:L.note.x+9,y:L.note.y+4,w:L.note.w-18-(expanded?actionWidth+8:0),h:L.note.h-8};
 texts.push({...wrapped(ctx,note,body,L.small?12:15,2,mode.completion?2:5),rect:body});
 if(expanded){const y=L.note.y+(L.note.h-44)/2,right=L.note.x+L.note.w-4;
  if(nextLayer){button('hint-next',{x:right-116,y,w:64,h:44},'下一层','',true,'paper');button('hint-collapse',{x:right-44,y,w:44,h:44},'','close',true,'paper');}
  else button(guidance.kind==='tutorial'?'teaching-collapse':'hint-collapse',{x:right-56,y,w:56,h:44},'收起','',true,'paper');
 }

 }
 const title=`候船口袋 · ${r.waiting.length}位`;
 if(L.hangar){
  const p=L.pocket,rim=L.small?4:5,tabW=L.small?138:167,tabH=L.small?20:27;
  paintHangarShadow(ctx,width/2,p.y+p.h+2,p.w*.5,L.small?7:10,'#1d162190');
  paintHangarPanel(ctx,{x:p.x+12,y:p.y+p.h-6,w:p.w-24,h:10},true,images['pk-leather-button'],4);
  paintHangarPanel(ctx,p,true,images['pk-leather-button'],12);
  paintHangarPanel(ctx,{x:p.x+rim,y:p.y+rim,w:p.w-2*rim,h:p.h-2*rim},false,images['pk-paper-panel'],8);
  paintHangarPanel(ctx,{x:width/2-tabW/2,y:p.y-3,w:tabW,h:tabH},false,images['pk-paper-panel'],7);
  centeredText(ctx,title,width/2,p.y-3+tabH/2,L.small?13:16);
 }else{
  panel(ctx,'pk-pocket-panel',L.pocket,images,manifest);
  centeredText(ctx,title,width/2,pocketTitleY(L.pocket,images,manifest),L.small?16:20,INK,true);
 }
 const {pages,page,slotArea,slotW,slotRects,pocketUnit}=pocketGeometry(r,L,mode.page??r.page??1),slots=[];for(let i=0;i<3;i++){const slot=r.slots.find(s=>s.page===page&&s.slot===i),wait=r.waiting.find(p=>p.id===slot?.id),b=slotRects?.[i]??{x:slotArea.x+i*slotW,y:slotArea.y,w:slotW,h:slotArea.h};slots.push({...b,id:slot?.id??null,page,slot:i,occupied:!!wait,placeholder:!!wait&&!!mode.dragging&&mode.selectedId===wait.id});if(wait){const p=r.level.pieces.find(p=>p.id===wait.id),ww=(Math.max(...wait.cells.map(c=>c[0]))+1)*pocketUnit,hh=(Math.max(...wait.cells.map(c=>c[1]))+1)*pocketUnit;const original={x:b.x+(b.w-ww)/2,y:b.y+(b.h-hh)/2};if(mode.dragging&&mode.selectedId===p.id){ctx.save();ctx.translate(original.x,original.y);contour(ctx,wait.cells,pocketUnit);ctx.fillStyle='#ebd8ae55';ctx.fill();ctx.strokeStyle='#926b43';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.stroke();ctx.restore();drag.push({id:p.id,cells:wait.cells,sourceSlot:{page,slot:i,...original,w:ww,h:hh},committed:false});}else plush(ctx,p,wait.cells,pocketUnit,original,rotation.targetId===p.id||hintTarget?.id===p.id,images,markers,paintBody,L.hangar);partnerBounds.push({id:p.id,...bounds(wait.cells,pocketUnit,original)});}else if(slot)centeredText(ctx,'已登船',b.x+b.w/2,b.y+b.h/2,L.small?11:14,'#a26b45');}
 if(mode.dragging&&mode.drag){const p=r.level.pieces.find(p=>p.id===mode.selectedId);if(p){const cells=poseCells(p,{r:mode.drag.r??r.state.rotations[p.id]});ctx.save();if(mode.drag.snapped)ctx.globalAlpha=.70;
  plush(ctx,p,cells,u,mode.drag,true,images,markers,paintBody,L.hangar);ctx.restore();
  if(mode.drag.snapped){
   ctx.save();ctx.translate(mode.drag.x,mode.drag.y);contour(ctx,cells,u);
   ctx.setLineDash([4,3]);ctx.lineWidth=2;ctx.strokeStyle='#fff0bf';ctx.stroke();ctx.restore();
  }
  drag.push({id:p.id,cells,lifted:bounds(cells,board.cell,mode.drag),committed:false});}}
 if(r.rejection?.boundaries?.length){
  ctx.save();ctx.translate(board.x,board.y);ctx.beginPath();
  for(const edge of r.rejection.boundaries){
   const from=edge.from*u+3,to=edge.to*u-3,at=edge.value*u;
   if(edge.axis==='y'){
    ctx.moveTo(from,at-3);ctx.lineTo(from,at+3);ctx.moveTo(from,at);ctx.lineTo(to,at);ctx.moveTo(to,at-3);ctx.lineTo(to,at+3);
   }else{
    ctx.moveTo(at-3,from);ctx.lineTo(at+3,from);ctx.moveTo(at,from);ctx.lineTo(at,to);ctx.moveTo(at-3,to);ctx.lineTo(at+3,to);
   }
  }
  ctx.lineWidth=6;ctx.strokeStyle='#fae6bc';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='#a24d32';ctx.stroke();ctx.restore();
 }
 const pageY=L.pocket.y+L.pocket.h-46;if(pages>1){button('page-prev',{x:L.pocket.x+14,y:pageY,w:44,h:44},'','back',page>1&&!mode.dragging&&!mode.busy,'quiet');button('page-next',{x:L.pocket.x+L.pocket.w-58,y:pageY,w:44,h:44},'','next',page<pages&&!mode.dragging&&!mode.busy,'quiet');if(r.notice&&!L.small){texts.push(wrapped(ctx,r.notice,{x:L.pocket.x+62,y:pageY+1,w:L.pocket.w-124,h:20},L.small?10:12,1));centeredText(ctx,`${page} / ${pages}`,width/2,pageY+32,12);}else centeredText(ctx,`${page} / ${pages}`,width/2,pageY+(L.small?34:22),L.small?11:14);}
 if(L.hangar)paintHangarPanel(ctx,L.tools,true,images['pk-leather-button'],12);
 else panel(ctx,'pk-leather-button:base',L.tools,images,manifest);
 const tw=(L.toolRow.w-16)/3;
 for(const[i,id,label,ico,enabled]of[[0,'undo','撤销','undo',r.state.history.length>0],[1,'rotate','旋转','turn',rotation.enabled],[2,'hint','提示','hint',true]]){
  const b={x:L.toolRow.x+i*(tw+8),y:L.toolRow.y,w:tw,h:L.toolRow.h},active=enabled&&!mode.busy&&phase==='playing';
  ctx.save();if(!active)ctx.globalAlpha=L.hangar?.65:.48;
  if(!L.hangar)panel(ctx,'pk-leather-button',b,images,manifest);
  else if(i){ctx.beginPath();ctx.moveTo(b.x-4,b.y+7);ctx.lineTo(b.x-4,b.y+b.h-7);ctx.strokeStyle='#d8b98e58';ctx.lineWidth=.75;ctx.stroke();}
  const iconSize=L.hangar?(L.small?18:21):22;
  if(ico==='hint'){
   const w=L.hangar?14:20,h=L.hangar?20:28;
   imageAt(ctx,'pk-leather-button:lantern',{x:b.x+b.w/2-w/2,y:L.hangar?b.y+b.h*.31-h/2:b.y+1,w,h},images,manifest);
  }else drawIcon(ctx,ico,b.x+b.w/2-iconSize/2,L.hangar?b.y+b.h*.31-iconSize/2:b.y+3,iconSize,'#ffedc9');
  centeredText(ctx,label,b.x+b.w/2,L.hangar?b.y+b.h*.732:b.y+b.h-12,L.hangar?(L.small?13:15):(L.small?15:19),'#ffedc9',!L.hangar);ctx.restore();
  controls.push({id,...b,enabled:active,kind:ico,label});
 }
 if(mode.completion)button('retry-save',L.primary,mode.completion.failed?'重试保存':'正在保存成果',mode.completion.failed?'undo':'',mode.completion.failed);
 else if(!L.hangar||phase!=='playing')button(phase==='playing'?'packing-inspect':'packing-return',L.primary,phase==='playing'?'查看船舱':'返回航线',phase==='playing'?'inspect':'back',!mode.busy&&phase==='playing'||phase!=='playing');
 Object.assign(controls.find(c=>c.id==='rotate'),{targetId:rotation.targetId,reason:rotation.reason,action:'rotate-partner'});
 let near=null;const selectedBounds=partnerBounds.find(b=>b.id===rotation.targetId);
 const protectedRects=[{...board,clearance:6},{...L.goal,clearance:8},{...L.note,clearance:4},{...L.tools,clearance:8},L.capsuleReserved,...controls.map(c=>({...c,clearance:8})),...partnerBounds,{x:width/2-90,y:L.pocket.y,w:180,h:L.small?32:45},...(pages>1?[{x:width/2-24,y:pageY+5,w:48,h:36}]:[])];
 if(rotation.nearVisible&&selectedBounds){near=nearbyRotationBox(selectedBounds,protectedRects,width,height,safeTop,safeBottom);if(near){
  const target={x:Math.max(selectedBounds.x,Math.min(near.x+22,selectedBounds.x+selectedBounds.w)),y:Math.max(selectedBounds.y,Math.min(near.y+22,selectedBounds.y+selectedBounds.h))};
  ctx.save();ctx.strokeStyle='#9f754b';ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(near.x+22,near.y+22);ctx.lineTo(target.x,target.y);ctx.stroke();ctx.restore();
  button('rotate-near',near,'','turn',rotation.enabled,'paper');Object.assign(controls[controls.length-1],{targetId:rotation.targetId,reason:rotation.reason,action:'rotate-partner',anchor:selectedBounds});
 }}

 if(phase!=='playing')button('skip',{x:width/2-38,y:safeTop,w:76,h:44},'跳过','next');
 if(mode.modal==='packing-inspect'){
  const top=Math.max(safeTop+48,navCenterY+30),overlayH=Math.min(height-top-safeBottom-8,(width-52)*r.level.height/r.level.width+142);const overlay={x:12,y:top+(height-top-safeBottom-overlayH)/2,w:width-24,h:overlayH};
  ctx.fillStyle='#123a3ade';ctx.fillRect(0,0,width,height);panel(ctx,'pk-pocket-panel',overlay,images,manifest);
  centeredText(ctx,'查看船舱',width/2,pocketTitleY(overlay,images,manifest),20,INK,true);
  // The magnified viewport focuses on the full legal board. It is an observation
  // surface: no draggable pieces or cabin actions are registered on this layer.
  const area={x:overlay.x+14,y:overlay.y+64,w:overlay.w-28,h:overlay.h-134};
  const zoom=Math.min(area.w/board.w,area.h/board.h),bx=area.x+(area.w-board.w*zoom)/2,by=area.y+(area.h-board.h*zoom)/2;
  ctx.save();ctx.translate(bx,by);ctx.scale(zoom,zoom);rounded(ctx,-3,-3,board.w+6,board.h+6,5);ctx.fillStyle=TEAL;ctx.fill();paintCabinFloor(ctx,cabinId,{x:0,y:0,w:board.w,h:board.h},images,manifest);ctx.strokeStyle='#c69854';ctx.lineWidth=3;ctx.stroke();
  const validCells=new Set(r.level.board.map(c=>c.join(',')));
  for(let yy=0;yy<r.level.height;yy++)for(let xx=0;xx<r.level.width;xx++){
   if(!validCells.has(`${xx},${yy}`)){ctx.fillStyle='#9d724e';ctx.fillRect(xx*u,yy*u,u,u);}
   ctx.strokeStyle='#bedaccb0';ctx.lineWidth=1/zoom;ctx.strokeRect(xx*u,yy*u,u,u);
  }
  for(const c of cabins){ctx.strokeStyle='#d1a361';ctx.lineWidth=3/zoom;ctx.strokeRect(c.x*u,c.y*u,c.size*u,c.size*u);}
  for(const piece of r.level.pieces)if(r.placed[piece.id])plush(ctx,piece,r.placed[piece.id],u,{x:0,y:0},false,images,[],paintBody);
  ctx.restore();
  for(const c of controls)c.obscured=true;
  button('packing-inspect-close',{x:overlay.x+22,y:overlay.y+overlay.h-58,w:overlay.w-44,h:44},'返回拼装','back');
 }else if(mode.modal==='packing-save-exit'){
  ctx.fillStyle='#123a3aa6';ctx.fillRect(0,0,width,height);
  const w=Math.min(width-42,330),box={x:(width-w)/2,y:(height-274)/2,w,h:274};
  panel(ctx,'pk-pocket-panel',box,images,manifest);
  centeredText(ctx,mode.completion?'现在离开？':'成果已保存',width/2,box.y+31,19,INK,true);
  const text=!mode.completion?'返航后可继续旅程':mode.completion.checkpointSaved?
    '满载盘面已保存，下次可继续保存本次成果。':'最新盘面尚未确认保存，可能从上次记录继续。';
  wrapped(ctx,text,{x:box.x+18,y:box.y+48,w:w-36,h:38},13);
  if(mode.completion)centeredText(ctx,'本次通关、解锁与收藏尚未登记',width/2,box.y+99,13);
  for(const c of controls)c.obscured=true;
  const actions=[['stay','留在本局','play'],...(mode.completion?.failed?[['retry','重试保存','undo']]:[]),['leave',mode.completion?'仍要离开':'返回航线','back']];
  actions.forEach(([id,label,icon],i)=>button('modal-save-'+id,{x:box.x+18,y:box.y+112+i*52,w:w-36,h:44},label,icon,true,'paper'));
 }else if(mode.modal==='restart'){
  ctx.fillStyle='#123a3aa6';ctx.fillRect(0,0,width,height);
  const w=Math.min(width-42,330),h=220,modal={x:(width-w)/2,y:(height-h)/2,w,h};
  panel(ctx,'pk-pocket-panel',modal,images,manifest);
  centeredText(ctx,'重玩本关？',width/2,pocketTitleY(modal,images,manifest),20,INK,true);
  centeredText(ctx,`已登船 ${count}/${total} · 将清除本关摆放与撤销记录`,width/2,modal.y+76,13);
  for(const control of controls)control.obscured=true;
  button('modal-close',{x:modal.x+w-50,y:modal.y+8,w:44,h:44},'','close');
  button('modal-0',{x:modal.x+18,y:modal.y+100,w:w-36,h:44},'取消，保留摆放','back');
  button('modal-1',{x:modal.x+18,y:modal.y+152,w:w-36,h:44},'重新开始','undo');
 }
 ctx.restore();return{width,height,layout:L,ship,aperture,board,pocketUnit,slots,page,pages,controls,markers,texts,drag,missingAssets,phase,now,rotation:{...rotation,anchor:selectedBounds??null,near,protectedRects},guidance:guidance?{kind:guidance.kind,layer:guidance.layer??null,expanded,valid:guidanceValid,target:hintTarget}:null,targets:{ghost:mode.ghost?r.ghost?.id??null:null,preview:!!mode.preview,cabin:hintTarget?.type==='cabin'?hintTarget.index:null,lock:mode.targetLock??null,selected:rotation.targetId},source:'packing-runtime'};}

function boardGeometry(level,L,images={},manifest={}) {
 if(L.hangar)return {cabins:[],cabinId:'pk-hangar-hull',ship:L.ship,aperture:L.board,board:L.board,stretch:0};
 const cabins=level.cabins??(level.cabin?[level.cabin]:[]),wide=level.width/level.height>1.55,cabinId=wide?'pk-cabin-wide':'pk-cabin-single';
 const src=sourceInfo(cabinId,images,manifest),crop=Array.isArray(src.crop)?{width:src.crop[2],height:src.crop[3]}:src.crop;
 const k=Math.min(L.ship.w/crop.width,L.ship.h/crop.height),ship={x:L.ship.x+(L.ship.w-crop.width*k)/2,y:L.ship.y+(L.ship.h-crop.height*k)/2,w:crop.width*k,h:crop.height*k};
 const ap=src.s.aperture??(wide?{x:.12,y:.28,width:.76,height:.40}:{x:.17,y:.24,width:.66,height:.47});
 const baseHeight=ship.h,apertureHeight=ap.height*baseHeight;
 const stretch=level.id===39&&L.small&&L.ship.w<=308
  ?Math.max(0,Math.min(33,ap.width*ship.w/level.width)*level.height-apertureHeight):0;
 const controlClearance=L.ship.y+L.ship.h-(1-ap.y)*baseHeight-(L.goal.y+L.goal.h+52);
 const fittedStretch=Math.max(0,Math.min(stretch,L.ship.h-baseHeight,controlClearance));
 if(fittedStretch>0){ship.h+=fittedStretch;ship.y=L.ship.y+L.ship.h-ship.h;}
 const aperture={x:ship.x+ap.x*ship.w,y:ship.y+ap.y*baseHeight,w:ap.width*ship.w,h:apertureHeight+fittedStretch};
 const u=Math.min(aperture.w/level.width,aperture.h/level.height),board={x:aperture.x+(aperture.w-u*level.width)/2,y:aperture.y+(aperture.h-u*level.height)/2,w:u*level.width,h:u*level.height,cell:u};
 return {cabins,cabinId,ship,aperture,board,stretch:fittedStretch};
}
function pocketGeometry(record,L,requestedPage=1) {
 if(L.hangar)return hangarPocketGeometry(L);
 const pages=Math.max(1,Math.ceil(record.slots.length/3)),page=Math.max(1,Math.min(pages,requestedPage));
 const sidePaging=L.small&&pages>1,side=sidePaging?64:14;
 const top=L.small?(sidePaging?22:20):34,bottom=L.small&&!sidePaging?6:sidePaging?16:pages>1?46:12;
 const slotArea={x:L.pocket.x+side,y:L.pocket.y+top,w:L.pocket.w-2*side,h:L.pocket.h-top-bottom},slotW=slotArea.w/3;
 // Both orientations must fit the stable original slot, including a turned partner returning to the pocket.
 const maxExtent=Math.max(1,...record.slots.flatMap(s=>{const p=record.level.pieces.find(p=>p.id===s.id);return [Math.max(...p.cells.map(c=>c[0]))+1,Math.max(...p.cells.map(c=>c[1]))+1];}));
 const pocketUnit=Math.min((slotW-10)/maxExtent,slotArea.h/maxExtent);
 return {pages,page,slotArea,slotW,pocketUnit};
}

module.exports={clearPackingDrawingCache,REQUIRED_IMAGES,rounded,contour,faceOnFabric,poseCells,layout,drawIcon,partnerRotation,nearbyRotationBox,render,boardGeometry,pocketGeometry};
