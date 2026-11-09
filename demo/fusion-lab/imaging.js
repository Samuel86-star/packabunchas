// Image adjacency is the puzzle. The two-size overlap experiment is our explicit
// deterministic adaptation; no claim of reproducing unverified original rules.
export const TILE=64,WORK={x:16,y:110,w:328,h:540};
export const IMAGE_PATH='../../assets/art/journal-source/album/handmade/mint-postcard.png';
const ids=Array.from({length:9},(_,i)=>String(i)),at=id=>[Number(id)%3,Math.floor(Number(id)/3)];
export function create(){const order=[8,3,1,6,0,7,2,5,4];return {cards:Object.fromEntries(order.map((id,i)=>[id,{x:[24,138,250][i%3],y:128+Math.floor(i/3)*102,size:[0,8].includes(id)?80:64}])),groups:ids.map(id=>[id]),reference:false,lastJoin:0};}
export const members=(s,id)=>s.groups.find(g=>g.includes(id))??[];
function inside(p){return p.x>=WORK.x&&p.y>=WORK.y&&p.x+p.size<=WORK.x+WORK.w&&p.y+p.size<=WORK.y+WORK.h;}
function adjacent(s,a,b){const [ax,ay]=at(a),[bx,by]=at(b),p=s.cards[a],q=s.cards[b];return Math.abs(ax-bx)+Math.abs(ay-by)===1&&p.size===q.size&&Math.abs(q.x-p.x-(bx-ax)*p.size)<.01&&Math.abs(q.y-p.y-(by-ay)*p.size)<.01;}
function merge(s){let change=true;while(change){change=false;for(const a of ids)for(const b of ids)if(adjacent(s,a,b)){const i=s.groups.findIndex(g=>g.includes(a)),j=s.groups.findIndex(g=>g.includes(b));if(i!==j){s.groups[i].push(...s.groups[j]);s.groups.splice(j,1);change=true;}}}}
export function complete(s){return s.groups.length===1&&ids.every(id=>inside(s.cards[id]))&&ids.every(id=>{const [x,y]=at(id),a=s.cards['0'],p=s.cards[id];return p.size===a.size&&Math.abs(p.x-a.x-x*a.size)<.01&&Math.abs(p.y-a.y-y*a.size)<.01;});}
export function reduce(s,a){const reject=message=>({state:s,message});if(a?.type==='reference')return {state:{...s,reference:!s.reference},history:false,message:'完整影像仅供观察；卡片仍需亲手连接。'};if(!ids.includes(a?.id))return reject('先选一张影像卡。');
 if(a.type==='shrink'){if(!ids.includes(a.target)||members(s,a.id).length!==1||members(s,a.target).length!==1||s.cards[a.id].size>=s.cards[a.target].size)return reject('只允许小散片覆盖大散片；已合组的影像不缩放。');const n=structuredClone(s);n.cards[a.target].size=s.cards[a.id].size;n.lastJoin=0;return {state:n,message:'大散片缩至同一尺度，小卡回到原位；所有图像内容保留。'};}
 if(a.type!=='move'||![a.x,a.y].every(Number.isFinite))return reject('选择合法落点。');const group=members(s,a.id),p=s.cards[a.id],dx=a.x-p.x,dy=a.y-p.y;if(Math.abs(dx)+Math.abs(dy)<.01)return reject('位置没有变化。');const n=structuredClone(s);for(const id of group){n.cards[id].x+=dx;n.cards[id].y+=dy;if(!inside(n.cards[id]))return reject('整组影像要留在纸面内。');}
 // Cards may be lifted over each other, but cannot be left covering another group.
 for(const id of group)for(const other of ids.filter(id=>!group.includes(id))){const p=n.cards[id],q=n.cards[other];if(p.x<q.x+q.size-.01&&p.x+p.size>q.x+.01&&p.y<q.y+q.size-.01&&p.y+p.size>q.y+.01)return reject('落点盖住了另一组；小卡要正盖大散片中央才能缩片。');}
 merge(n);n.lastJoin=s.groups.length-n.groups.length;return {state:n,message:n.lastJoin>1?`一接连成${n.lastJoin+1}组！图像终于连起来了。`:n.lastJoin?'接上了，之后可以整组搬动。':'影像已移到这里；按画面寻找相邻部分。'};
}
function proposed(s,id,x,y){const p=s.cards[id],group=members(s,id),candidates=[];for(const a of group)for(const b of ids.filter(b=>!group.includes(b))){const [ax,ay]=at(a),[bx,by]=at(b),q=s.cards[b];if(Math.abs(ax-bx)+Math.abs(ay-by)!==1||p.size!==q.size)continue;const dx=q.x-(bx-ax)*p.size-s.cards[a].x,dy=q.y-(by-ay)*p.size-s.cards[a].y;const px=p.x+dx,py=p.y+dy;if(Math.hypot(px-x,py-y)<16)candidates.push({type:'move',id,x:px,y:py});}return candidates.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).find(a=>reduce(s,a).state!==s)??{type:'move',id,x,y};}
export function pointer(s,e){if(s.reference)return {selected:null};if(!e.drag&&ids.includes(e.hit))return {selected:e.hit};const id=e.drag?e.hit:e.selected;if(!ids.includes(id))return {selected:null};const p=s.cards[id];let x=e.to.x-(e.drag?e.from.x-p.x:p.size/2),y=e.to.y-(e.drag?e.from.y-p.y:p.size/2);
 const target=ids.find(t=>t!==id&&members(s,id).length===1&&members(s,t).length===1&&s.cards[t].size>p.size&&Math.hypot(x+p.size/2-s.cards[t].x-s.cards[t].size/2,y+p.size/2-s.cards[t].y-s.cards[t].size/2)<18);
 return {selected:id,action:target?{type:'shrink',id,target}:proposed(s,id,x,y)};}
function text(c,t,x,y,size=13){c.font=`${size}px Journal,serif`;c.fillStyle='#604730';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);}
export function draw(c,s,{selected,assets}){text(c,'深空回声 · 找到画面中的连接',180,25,16);text(c,'小卡正盖大散片中央，可将大卡缩小',180,53,12);text(c,'缩片为本作实验规则 · 合组后不缩放',180,76,11);c.fillStyle='#e6d4b1';c.strokeStyle='#b29570';c.beginPath();c.roundRect(WORK.x,WORK.y,WORK.w,WORK.h,12);c.fill();c.stroke();const hits=[],im=assets.mint;
 const picture=(id,x,y,size)=>{if(im){const side=Math.min(im.naturalWidth,im.naturalHeight),[col,row]=at(id);c.drawImage(im,(im.naturalWidth-side)/2+col*side/3,(im.naturalHeight-side)/2+row*side/3,side/3,side/3,x,y,size,size);}else{text(c,'影像加载中',x+size/2,y+size/2,10);}};
 const selectedGroup=members(s,selected);for(const id of [...ids.filter(id=>!selectedGroup.includes(id)),...selectedGroup]){const p=s.cards[id];c.save();c.shadowColor='#62473066';c.shadowBlur=3;c.shadowOffsetY=2;c.fillStyle='#fff2d5';c.fillRect(p.x-2,p.y-2,p.size+4,p.size+4);c.restore();picture(id,p.x,p.y,p.size);c.strokeStyle=selectedGroup.includes(id)?'#9c6b36':'#f4e6c8';c.lineWidth=selectedGroup.includes(id)?2:1;c.strokeRect(p.x,p.y,p.size,p.size);hits.push({id,...p,w:p.size,h:p.size});}
 if(s.reference&&im){c.save();c.fillStyle='#f3e3c6ee';c.fillRect(40,170,280,330);const side=Math.min(im.naturalWidth,im.naturalHeight);c.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,57,185,246,246);text(c,'完整影像 · 关闭后继续拼合',180,468,13);c.restore();return [];}
 text(c,complete(s)?'薄荷星的旅途，重新连成了一幅画':'只按真实图像关系吸附，不按数字填空',180,675,12);return hits;}
export const solution=[{type:'shrink',id:'1',target:'8'},{type:'shrink',id:'1',target:'0'},...ids.map(id=>({type:'move',id,x:80+at(id)[0]*64,y:430+at(id)[1]*64}))];
export const game={id:'imaging',title:'深空影像复原',kicker:'观察图像 · 连锁拼合 · 整组移动',height:706,create,reduce,complete,draw,pointer,solution,
 goal:'把九张影像卡拼回一幅旅途画面。观察船身、云层与伙伴的连续关系。',
 instructions:['拖动影像卡；也可先选卡，再点空处作为卡片中心。','相邻画面正确且尺度一致时自动合组，组可以整体搬动；错误接边不会吸附。','小散片正盖大散片中央，会把大卡缩到小卡尺度，小卡回原位；合组后不缩片。此为本作明确的实验细则。','落点不能叠住别组。没有固定拼图区，只要完整连成画面就完成。','可查看整图，免费撤销恢复移动、合组和尺寸。'],
 controls:s=>[{id:'reference',label:s.reference?'收起完整影像':'查看完整影像',action:{type:'reference'}}],status:s=>`独立组合 ${s.groups.length} · 大散片 ${ids.filter(id=>s.cards[id].size===80).length}`,
 hint:()=> '先看飞船轮廓和星环延伸。把两个局部留在正确相对位置，再用中间片连接它们。',finish:'薄荷星的影像已复原。这幅旅途画面会与本题进度一起保存。',describe:s=>({work:WORK,cards:s.cards,groups:s.groups,lastJoin:s.lastJoin,imageReady:undefined})};
