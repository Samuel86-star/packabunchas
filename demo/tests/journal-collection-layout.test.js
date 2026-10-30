import test from 'node:test';
import assert from 'node:assert/strict';
import {paintJournalCollection} from '../journal-collections.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';

function paint(width,height,mode='friends',complete=false,options={}){
 const scale=width/390,insetTop=width===320?64:91,insetBottom=width===320?0:34;
 const v={width,height,scale,pixelRatio:2,offsetX:0,offsetY:insetTop,insetBottom,logicalHeight:(height-insetTop-insetBottom)/scale,navigation:{center:insetTop-22}};
 const images=[],buttons=[],papers=[],fills=[],labels=[],gradients=[],meshes=[],arcs=[],ctx=new Proxy({}, {get:(_,name)=>name==='arc'?(...args)=>arcs.push(args):name==='drawImage'?(...args)=>meshes.push(args):name==='createLinearGradient'?(...args)=>{gradients.push(args);return {addColorStop(){}};}:name==='fillRect'?(...args)=>fills.push(args):()=>{},set:()=>true});
 const save=freshSave(catalog);for(let n=1;n<=(complete?60:options.earned??0);n++)save.cleared[n]=true;
 const ui={mode,save,selectedFriendLevel:options.friend??4,friendTransition:options.motion,friendOffset:options.offset,reduced:options.reduced,returnMode:options.returnMode??'chapter',albumBack:options.albumBack??'home',level:{id:18},albumPage:options.page??0,postcardId:1,postcardCelebration:options.celebration,sceneBack:'album'};
 paintJournalCollection(ui,b=>buttons.push(b),{ctx,v,catalog,cachedArtwork:(key,x,y,w,h,paint)=>paint(ctx),label:(...args)=>labels.push(args),image:(...args)=>images.push(args),leaf:(...args)=>papers.push(args),icon(){},nav:()=>0});
 return {v,images,buttons,papers,fills,labels,gradients,meshes,arcs};
}

for(const [width,height] of [[320,568],[390,844]])test(`horizontal slides show adjacent portraits with fixed controls at ${width}×${height}`,()=>{
 for(const direction of [-1,1]){
  const friend=direction>0?8:4,fromLevel=direction>0?4:8;
  const resting=paint(width,height,'friends',true,{friend});
  const turning=paint(width,height,'friends',true,{friend,motion:{fromLevel,direction,start:0,elapsed:110,duration:220}});
  assert(turning.images.some(([id])=>id==='journal-buddy-04'));
  assert(turning.images.some(([id])=>id==='journal-buddy-08'));
  assert.equal(turning.meshes.length,0,'switching does not project a page-curl mesh');
  for(const bounds of turning.papers)assert.deepEqual(bounds,resting.papers[0],'book dimensions stay unchanged');
  assert.deepEqual(turning.buttons,resting.buttons,'pagination and exit do not travel with the paper');
  for(const g of turning.gradients)assert(g.every(Number.isFinite));
 }
 const reduced=paint(width,height,'friends',true,{friend:8,reduced:true,motion:{fromLevel:4,direction:1,start:0,elapsed:110,duration:220},offset:-80});
 assert.deepEqual([...new Set(reduced.images.filter(([id])=>id.startsWith('journal-buddy-')).map(([id])=>id))],['journal-buddy-08']);
 assert.equal(reduced.meshes.length,0,'reduced motion switches directly');
 const edge=paint(width,height,'friends',true,{friend:4,offset:80});
 assert.equal(edge.meshes.length,0,'first page cannot curl toward a nonexistent page');
});
for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]]){
 test(`collection photo space and return targets survive native safe areas at ${width}×${height}`,()=>{
  const {v,images,buttons,papers}=paint(width,height);
  const photo=images.find(([id])=>id==='journal-buddy-04');
  assert(photo,'production portrait is painted');
  assert(photo[4]*v.scale>=195,'photo retains a readable opening within the paper, clear of binding');
  const minHeight=height<500?100:height<650?110:210;
  assert(photo[5]*v.scale>=minHeight,'portrait has usable vertical space rather than a thin banner');
  assert.equal(photo[6],'cover','photograph crops inside its paper opening');
  assert(papers[0][1]*v.scale+v.offsetY<=(width===320?73:113),'page begins just below native navigation');
  for(const b of buttons){assert(b.w*v.scale>=44&&b.h*v.scale>=44);assert((b.y+b.h)*v.scale<=height-v.offsetY-v.insetBottom+.01);}
  const card=paint(width,height,'postcard',true),image=card.images.find(([id])=>id==='journal-postcard-1');
  assert(image[4]*card.v.scale>=230,'completed postcard keeps the paper content width on small screens');
  const album=paint(width,height,'album'),thumbs=album.images.filter(([id,source,x,y,w,h])=>id==='journal-album-paper'&&source[0]===230&&x<0&&y<0).map(([, ,x,y,w,h])=>[x,y,w,h]);
  assert.equal(thumbs.length,3);
  for(const [, ,w,h] of thumbs)assert(w*v.scale>=100&&h*v.scale>=85,'each keepsake has a readable photo and its own caption');
 });
}

for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]])test(`buddy pagination stays on paper with a primary exit at ${width}×${height}`,()=>{
 for(const returnMode of ['home','chapter','result']){
  const {v,buttons,papers,labels}=paint(width,height,'friends',false,{returnMode});
  const [x,y,w,h]=papers[0],exit=buttons.find(b=>b.id==='return');
  assert(exit,'every entry context has a primary exit');
  assert.equal(exit.action,returnMode==='result'?'result':'chapter');
  assert.equal(exit.label,returnMode==='result'?'返回救援成果':'返回航线');
  assert(Math.abs(exit.x+exit.w/2-195)<.001,'primary exit is centered');
  assert(exit.y>=y+h+8/v.scale,'primary exit is separated from the book');
  assert(w*v.scale<=346.01&&x*v.scale>=23.99,'card has a physical width cap and visible sky margins');
  assert(Math.abs((v.logicalHeight-exit.y-exit.h)*v.scale-12)<.01,'exit anchors to the bottom safe area, not an arbitrary book height');
  for(const id of ['friend-prev','friend-next']){
   const b=buttons.find(b=>b.id===id);assert(b.x>=x&&b.x+b.w<=x+w&&b.y>=y&&b.y+b.h<=y+h,'page arrows are inside the book');
  }
  const page=labels.find(([text])=>text==='01 / 06');assert(page[2]>=y&&page[2]<=y+h,'page number is on paper');
 }
 const memory=paint(width,height,'friends',true,{returnMode:'home',friend:16});
 assert(memory.buttons.some(b=>b.id==='memory-16'),'arrival memory stays accessible');
 assert(memory.buttons.some(b=>b.id==='return'&&b.action==='chapter'),'memory page retains its exit');
});

for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]])test(`album pagination stays inside while exits sit below the paper at ${width}×${height}`,()=>{
 for(const albumBack of ['home','chapter','result','play','postcard']){
  const {v,papers,buttons}=paint(width,height,'album',false,{albumBack});
  const [left,top,w,h]=papers[0],right=left+w,bottom=top+h;
  assert(w*v.scale<=346.01&&left*v.scale>=23.99,'album uses the same bounded floating card');
  assert(left>0&&right<390,'book retains visible outer margins');
  const exit=buttons.find(b=>b.id==='album-return');assert(exit,'index always has a primary exit');
  assert.equal(exit.action,albumBack==='home'?'chapter':'album-back');
  assert(Math.abs(exit.x+exit.w/2-195)<.001,'exit is centered');
  assert(exit.y>=bottom+12/v.scale,'exit is outside the paper with a gap');
  for(const id of ['album-prev','album-next']){
   const b=buttons.find(b=>b.id===id);
   assert(b.x>=left&&b.x+b.w<=right,'pagination stays on paper');
   assert(b.y+b.h<=bottom-8/v.scale,'pagination clears the paper edge');
  }
  for(const b of buttons){assert(b.w*v.scale>=44&&b.h*v.scale>=44,'rows and actions remain touchable');}
 }
 for(const complete of [false,true]){
  const {v,papers,buttons}=paint(width,height,'postcard',complete);
  const bottom=papers[0][1]+papers[0][3];
  const exit=buttons.find(b=>b.id==='scene-back');assert.equal(exit.label,'返回相册');
  assert(exit.y>=bottom+12/v.scale,'detail exit is outside the paper with a gap');
 }
});

// Match the conservative body bounds reviewed in the design sheet. Each source
// is 2:1; centered cover must retain every buddy's identifying silhouette.
const bodyBounds={4:[.34,.20,.67,.89],8:[.23,.55,.75,.88],12:[.32,.20,.62,.88],16:[.28,.30,.70,.88],19:[.29,.30,.66,.88],25:[.28,.30,.69,.88]};
for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]])test(`all buddy silhouettes and text groups survive cropping at ${width}×${height}`,()=>{
 for(const [id,bounds] of Object.entries(bodyBounds)){
  const {v,images,labels,buttons}=paint(width,height,'friends',true,{friend:Number(id)});
  const photo=images.find(([key])=>key==='journal-buddy-'+id.padStart(2,'0'));
  const ratio=photo[4]/photo[5],visibleW=Math.min(1,ratio/2),visibleH=Math.min(1,2/ratio);
  assert(bounds[0]>=(1-visibleW)/2-.01&&bounds[2]<=(1+visibleW)/2+.01,`buddy ${id} retains its horizontal silhouette`);
  assert(bounds[1]>=(1-visibleH)/2-.01&&bounds[3]<=(1+visibleH)/2+.01,`buddy ${id} retains head and feet`);
  const desc=catalog.friends.find(f=>f.level===Number(id)).description;
  const description=labels.find(([text])=>text===desc||desc.startsWith(text));
  const record=labels.find(([text])=>text.startsWith('相遇于'));
  assert(record[2]-record[3]/2>=description[2]+description[3]/2+4/v.scale,'record is distinct from description');
  const exit=buttons.find(b=>b.id==='return');assert(exit.w*v.scale<=240,'exit stays a contained capsule');
 }
});

for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]])test(`buddy ink is centered on the sheet without a separate photo mount at ${width}×${height}`,()=>{
 const {v,images,papers,labels}=paint(width,height);
 const [bookX,,bookW]=papers[0],paperRight=bookX+bookW;
 assert(!images.some(([id])=>id==='journal-album-paper'),'buddy no longer uses the mounted photograph backing');
 const layers=images.filter(([id])=>id==='journal-buddy-04');assert(layers.length>0);
 const [, ,x,,w]=layers[0];
 assert(x>=bookX+20/v.scale&&x+w<=paperRight-20/v.scale,'ink stays within equal paper margins');
 for(const layer of layers)assert.deepEqual(layer,layers[0],'feathering never scales or shifts the character across ink layers');
 for(const text of ['伙伴手记','薄荷弯弯','01 / 06'])assert(Math.abs(labels.find(a=>a[0]===text)[1]-(x+w/2))<.001,'ink, copy and pagination share one axis');
 const texture=images.find(([id])=>id==='journal-crumpled-paper');
 assert.deepEqual(texture.slice(2,6),papers[0].slice(0,4),'paper fibers use the underlying sheet coordinates');
});

for(const [width,height] of [[320,568],[390,844],[430,932]])test(`album preview and text form a compact group while progress stays truthful at ${width}×${height}`,()=>{
 const partial=paint(width,height,'album',false,{earned:3}),empty=paint(width,height,'album');
 assert.deepEqual([...new Set(empty.images.filter(([id])=>id.startsWith('journal-postcard-')).map(([id])=>id))],['journal-postcard-1','journal-postcard-2','journal-postcard-3'],'uncollected chapters reveal their actual landscapes');
 assert.equal(empty.images.filter(([id])=>id==='journal-crumpled-paper').length,3,'every uncollected landscape has a frosted paper overlay');
 assert.equal(partial.images.filter(([id])=>id==='journal-crumpled-paper').length,2,'the first collected fragment clears only its chapter preview');
 const preview=partial.images.find(([id])=>id==='journal-postcard-1');
 assert.deepEqual(preview[1],[0,140,1122,1122],'directory shows a complete preview, not one quadrant');
 assert(partial.labels.some(([text])=>text==='已收集 1 / 4 块'));
 const name=partial.labels.find(([text])=>text==='薄荷星'),status=partial.labels.find(([text])=>text==='已收集 1 / 4 块');
 assert.equal(name[1],status[1]);assert((status[2]-name[2])*partial.v.scale<=36.01,'labels remain grouped as rows expand');
});


for(const [width,height] of [[320,480],[352,737],[390,844],[430,932],[460,737]])test(`buddy card and all primary content share the physical screen center at ${width}×${height}`,()=>{
 const {v,papers,labels,images,buttons}=paint(width,height);
 const [x,y,w,h,style]=papers[0];
 assert.equal(style,'scrapbook');assert.equal(papers.length,1,'one stationary paper stack, independent of slide content');
 const center=(x+w/2)*v.scale+v.offsetX;
 assert(Math.abs(center-width/2)<.01,'paper has equal left and right screen margins');
 const photo=images.find(([id])=>id==='journal-buddy-04');
 assert(Math.abs((photo[2]+photo[4]/2)*v.scale+v.offsetX-center)<.01,'portrait is centered on paper');
 for(const text of ['伙伴手记','薄荷弯弯','01 / 06']){
  const l=labels.find(([copy])=>copy===text);assert(Math.abs(l[1]*v.scale+v.offsetX-center)<.01,text+' centered');
 }
 const a=buttons.find(b=>b.id==='friend-prev'),b=buttons.find(b=>b.id==='friend-next');
 assert(Math.abs((a.x+b.x+b.w)/2*v.scale+v.offsetX-center)<.01,'pager targets symmetric');
 const end=buttons.find(b=>b.id==='return');assert(Math.abs((end.x+end.w/2)*v.scale+v.offsetX-center)<.01,'exit centered');
 const moving=paint(width,height,'friends',false,{friend:8,motion:{fromLevel:4,direction:1,start:0,elapsed:110,duration:220}});
 assert.deepEqual(moving.papers,papers,'paper stack does not drift when changing buddies');
});


for(const [width,height] of [[320,480],[320,568],[352,737],[390,844],[430,932]])test(`buddy pagination has separate dot row and paper-edge clearance at ${width}×${height}`,()=>{
 const {v,papers,labels,buttons,arcs}=paint(width,height);
 const [,y,,h]=papers[0],prev=buttons.find(b=>b.id==='friend-prev'),page=labels.find(([s])=>s==='01 / 06');
 assert(Math.abs(page[2]-(prev.y+prev.h/2))<.001,'page number is vertically centered with the arrow buttons');
 const dots=arcs.filter(a=>Math.abs(a[2]*v.scale-2.6)<.001);
 assert.equal(dots.length,6,'exactly six collection dots');
 assert((dots[0][1]-(prev.y+prev.h))*v.scale>=11.99,'dots are below the arrow row with a separate gap');
 assert((y+h-8/v.scale-dots[0][1])*v.scale-5>=16.99,'selected dot ring clears the actual paper edge');
});

for(const [width,height] of [[320,480],[320,568],[352,737],[390,844],[430,932]])test(`album spread is centered and keeps rotated cards clear of controls at ${width}×${height}`,()=>{
 for(const page of [0,1]){
  const {v,papers,buttons,labels}=paint(width,height,'album',false,{page});
  const [x,y,w,h,style]=papers[0];assert.equal(style,'scrapbook');
  assert(Math.abs(x+w/2-195)<.001,'single paper is centered');
  for(const text of ['旅途相册',`${String(page+1).padStart(2,'0')} / 02`])assert.equal(labels.find(l=>l[0]===text)[1],195);
  const cards=buttons.filter(b=>b.id.startsWith('album-card-')),pager=buttons.find(b=>b.id==='album-prev');
  assert.equal(cards.length,3);
  assert.deepEqual(cards.map(b=>b.action),[1,2,3].map(id=>'postcard:'+(id+page*3)));
  for(const b of cards){
   assert(b.x>=x+7/v.scale&&b.x+b.w<=x+w-7/v.scale,'rotated paper corners remain inside the main sheet');
   assert(b.y+b.h<=pager.y-5/v.scale,'cards clear pagination');
  }
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){
   const a=cards[i],b=cards[j];assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'card touch targets never overlap');
  }
 }
 for(const complete of [false,true])assert.equal(paint(width,height,'postcard',complete).papers[0][4],'scrapbook');
});

for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]])test(`all collection actions share one bottom slot at ${width}×${height}`,()=>{
 const cases=[['friends',false,{}],['friends',true,{friend:16}],['album',false,{}],['postcard',false,{}],['postcard',true,{}],['postcard',true,{celebration:true}]];
 let expected;
 for(const [mode,complete,options] of cases){
  const {v,papers,buttons}=paint(width,height,mode,complete,options);
  const b=buttons.find(b=>['return','album-return','scene-back','journey-next'].includes(b.id));assert(b);
  const geometry=[b.x,b.y,b.w,b.h,b.kind,b.fontSize,!!b.albumStyle];
  if(expected)assert.deepEqual(geometry,expected,'return and celebration actions use identical geometry and styling');else expected=geometry;
  assert(Math.abs((v.logicalHeight-b.y-b.h)*v.scale-12)<.001,'bottom margin follows safe area');
  assert(Math.abs((b.y-papers[0][1]-papers[0][3])*v.scale-(height<650?12:18))<.001,'paper-to-button gap is consistent');
 }
});

test('sliding ink does not move the sheet grain underneath it',()=>{
 const resting=paint(390,844,'friends',true),moving=paint(390,844,'friends',true,{offset:30});
 const texture=moving.images.find(([id])=>id==='journal-crumpled-paper');
 assert.equal(texture[2]+30,resting.papers[0][0],'texture mapping cancels the ink translation');
});

for(const [width,height] of [[320,480],[320,568],[390,844]])test(`postcard frost follows ownership without hiding fragment artwork at ${width}×${height}`,()=>{
 for(const [earned,frosted] of [[0,4],[3,3],[6,2],[9,1]]){
  const state=paint(width,height,'postcard',false,{earned});
  const drawings=state.images.filter(([id])=>id==='journal-postcard-1');
  assert.deepEqual([...new Set(drawings.map(([,source])=>JSON.stringify(source)))].map(s=>JSON.parse(s)),[[0,140,561,561],[561,140,561,561],[0,701,561,561],[561,701,561,561]],'all four previews use the actual matching quadrants');
  assert.equal(state.images.filter(([id])=>id==='journal-crumpled-paper').length,frosted);
  assert.equal(state.labels.filter(([text])=>/^第\d+关 ✓$/.test(text)).length,4-frosted,'only earned fragments have checkmarks');
 }
 assert.equal(paint(width,height,'album',true).images.filter(([id])=>id==='journal-crumpled-paper').length,0,'complete album previews are clear');
 assert.equal(paint(width,height,'postcard',true).images.filter(([id])=>id==='journal-crumpled-paper').length,0,'complete postcard is clear');
});
