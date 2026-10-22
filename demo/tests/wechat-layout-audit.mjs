import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const out='/tmp/packabunchas-ui-audit';
await fs.rm(out,{recursive:true,force:true});
await fs.mkdir(out,{recursive:true});

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const target=path.resolve(root,'.'+pathname);
    if(target!==root&&!target.startsWith(root+path.sep))throw new Error('outside project root');
    const body=await fs.readFile(target);
    res.writeHead(200,{'content-type':mime[path.extname(target)]??'application/octet-stream','cache-control':'no-store','access-control-allow-origin':'*'});res.end(body);
  }catch{res.writeHead(404);res.end('not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {port}=server.address();
const base=`http://127.0.0.1:${port}`;

const profiles=[
  {id:'320x568',width:320,height:568,insetTop:64},
  {id:'375x667',width:375,height:667,insetTop:64},
  {id:'390x844',width:390,height:844,insetTop:89,insetBottom:34},
  {id:'iphone13promax',width:428,height:926,insetTop:91,insetBottom:34,safeTop:47},
  {id:'430x932',width:430,height:932,insetTop:95,insetBottom:34},
  {id:'360x800',width:360,height:800,insetTop:64,insetBottom:20},
  {id:'768x1024',width:768,height:1024,insetTop:64,insetBottom:20},
];
let allStates=['home','play','play1','play9','play-selected','play12','play16','play18','launch','chapter1','chapter2','result2','result4','result8','result12','result16','result18','home-menu','result-menu','postcard','postcard-album','postcard-chapter','arrival','arrival-memory','friends0','friends1','friends2','friends-coral','album0','album1','album2','modal-menu','modal-menu-retry','modal-rules','modal-restart-confirm','modal-resume','modal-hint','modal-hint-used'];
const screenshotStates=new Set(['home','play1','play9','play-selected','play18','result2','result4','result8','result12','chapter2','result16','home-menu','result-menu','chapter1','chapter2','friends0','friends1','friends2','album0','album1','postcard','arrival','modal-menu','modal-menu-retry','modal-rules']);
for(const state of ['postcard-album','postcard-chapter','arrival-memory','friends-coral'])screenshotStates.add(state);
for(const state of ['play7','play8','play10','play11']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['result3','result6','result9','album-fragments-0','album-fragments-3','album-fragments-6','album-fragments-9','postcard-fragments-3','postcard-fragments-6','postcard-fragments-9']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['modal-hint-remove','modal-hint-used-remove','modal-hint-used-empty','modal-hint-used-complete','modal-hint-used-blocked']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['modal-hint','modal-hint-used'])screenshotStates.add(state);
allStates=allStates.filter(state=>!state.startsWith('result'));
for(const state of ['play-reward3','play-reward4','play-reward6','play-reward8','play-reward9','play-reward16','play-entry','postcard-reward','postcard-menu']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['reward-reveal6','reward-flight6','reward-receipt6','reward-menu6','reward-fade6']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['reward-chapter12','postcard-unfold','travel','travel-menu','chapter-guide']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['chapter-complete','chapter-complete-entry']){allStates.push(state);screenshotStates.add(state);}
for(const state of ['play19','play20','play21','play22','play23','play24','play25','play26','play27','play28','play29','play30','chapter3','friends3','album3','postcard-echo','postcard-ring','postcard-echo-partial','postcard-ring-partial','postcard-ring-reward','reward-chapter24','reward-chapter30','travel24','chapter-guide25']){allStates.push(state);screenshotStates.add(state);}
if(process.env.UI_AUDIT_STATES){const requested=process.env.UI_AUDIT_STATES.split(',');assert(requested.every(s=>allStates.includes(s)),'unknown audit state');allStates=allStates.filter(s=>requested.includes(s));}
const failures=[],images=[];

function intersects(a,b){return Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>0.5;}
function inside(inner,outer,tolerance=.75){return inner.left>=outer.left-tolerance&&inner.right<=outer.right+tolerance&&inner.top>=outer.top-tolerance&&inner.bottom<=outer.bottom+tolerance;}

const browser=await chromium.launch({headless:true});
try{
  for(const profile of profiles){
    const page=await browser.newPage({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:1});
    await page.setContent('<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><canvas id="game"></canvas>');
    await page.evaluate(async({base,profile})=>{
      const render=await import(base+'/demo/render.js?audit=1');
      const levels=await import(base+'/demo/levels.js?audit=1');
      const core=await import(base+'/demo/core.js?audit=1');
      const storage=await import(base+'/demo/storage.js?audit=1');
      const canvas=document.querySelector('#game');
      const viewport=()=>({width:profile.width,height:profile.height,pixelRatio:1,insetTop:profile.insetTop??0,insetBottom:profile.insetBottom??0,insetLeft:profile.insetLeft??0,insetRight:profile.insetRight??0,navigation:{top:profile.insetTop-44,center:profile.insetTop-22,height:32}});
      const renderer=render.makeRenderer(canvas,{touchOnly:true,viewport});
      if(typeof renderer.getLayout!=='function')throw new Error('renderer.getLayout(level, attempt) is required by the responsive layout audit');
      const {ART_ASSETS}=await import(base+'/demo/art-assets.js');
      for(const {id,file} of ART_ASSETS){const image=new Image();image.src=base+'/assets/art/p1/'+file;await image.decode();renderer.setArtAsset(id,image);}
      const ctx=canvas.getContext('2d'),nativeFillText=ctx.fillText.bind(ctx),texts=[];
      ctx.fillText=function(value,x,y,maxWidth){
        const valueText=String(value),metrics=ctx.measureText(valueText),size=Number(/([\d.]+)px/.exec(ctx.font)?.[1])||10;
        const width=Math.min(metrics.width,Number.isFinite(maxWidth)?maxWidth:Infinity),ascent=metrics.actualBoundingBoxAscent||size*.82,descent=metrics.actualBoundingBoxDescent||size*.22;
        const left=ctx.textAlign==='center'?x-width/2:ctx.textAlign==='right'||ctx.textAlign==='end'?x-width:x;
        const v=renderer.getViewport(),m=ctx.getTransform();
        const point=(xx,yy)=>({x:(m.a*xx+m.c*yy+m.e-v.offsetX*v.pixelRatio)/(v.scale*v.pixelRatio),y:(m.b*xx+m.d*yy+m.f-v.offsetY*v.pixelRatio)/(v.scale*v.pixelRatio)});
        const corners=[[left,y-ascent],[left+width,y-ascent],[left,y+descent],[left+width,y+descent]].map(([xx,yy])=>point(xx,yy)),baseline=point(x,y);
        texts.push({text:valueText,left:Math.min(...corners.map(p=>p.x)),right:Math.max(...corners.map(p=>p.x)),top:Math.min(...corners.map(p=>p.y)),bottom:Math.max(...corners.map(p=>p.y)),x:baseline.x,y:baseline.y,font:ctx.font,align:ctx.textAlign});
        return nativeFillText(value,x,y,maxWidth);
      };
      const cleared=n=>{const save=storage.freshSave();for(let i=1;i<=n;i++)save.cleared[i]=save.independent[i]=true;return save;};
      const fixture=name=>{
        let mode='play',modal=null,levelId=2,chapterId=1,postcardId=1,arrivalLevel=16,returnMode='chapter',sceneBack='result',save=cleared(0),offeredHint=null,completionReward=null,levelArrival=null,postcardCelebration=false,chapterTransition=null;
        if(name.startsWith('chapter-complete')){mode='chapter';chapterId=3;levelId=30;save=cleared(30);save.current=null;if(name.endsWith('-entry'))chapterTransition={kind:'journey-complete',elapsed:120,duration:240};}
        else if(['postcard-echo','postcard-ring','postcard-echo-partial','postcard-ring-partial','postcard-ring-reward'].includes(name)){
          mode='postcard';chapterId=postcardId=name.includes('echo')?2:3;levelId=chapterId===2?24:30;save=cleared(levelId-(name.endsWith('partial')?3:0));sceneBack='album';
          if(name.endsWith('reward')){postcardCelebration=true;sceneBack='chapter';save.pendingResult={levelId,first:true,stage:'postcard'};}
        }
        else if(['reward-chapter24','reward-chapter30'].includes(name)){mode='reward';levelId=Number(name.slice(14));chapterId=levelId===24?2:3;save=cleared(levelId);completionReward={levelId,friendLevel:null,fragment:true,count:4,total:4,kind:'fragment-transfer',chapterEnd:true,duration:1360,elapsed:1140};}
        else if(name==='travel24'){mode='travel';levelId=24;chapterId=2;save=cleared(24);chapterTransition={kind:'travel',elapsed:1000,duration:1320};}
        else if(name==='chapter-guide25'){mode='chapter';levelId=25;chapterId=3;save=cleared(24);chapterTransition={kind:'route',elapsed:1150,duration:2900,targetLevel:25};}
        else if(name==='reward-chapter12'){mode='reward';levelId=12;save=cleared(12);completionReward={levelId:12,friendLevel:null,fragment:true,count:4,total:4,kind:'fragment-transfer',chapterEnd:true,duration:1360,elapsed:1140};}
        else if(name==='chapter-guide'){mode='chapter';chapterId=2;levelId=12;save=cleared(12);save.unreadFriends={12:true};chapterTransition={kind:'route',elapsed:1150,duration:2900,targetLevel:13};}
        else if(name.startsWith('travel')){mode='travel';levelId=12;save=cleared(12);chapterTransition={kind:'travel',elapsed:780,duration:1320};if(name==='travel-menu')modal='menu';}
        else if(name.startsWith('reward-')){
          const reveal=name==='reward-reveal6'||name==='reward-menu6';mode=reveal?'reward':'play';levelId=reveal?6:7;save=cleared(6);
          completionReward={levelId:6,friendLevel:null,fragment:true,count:2,total:4,kind:'fragment-transfer',duration:1180,elapsed:reveal?200:name==='reward-flight6'?740:name==='reward-fade6'?1140:1050};
          if(name==='reward-menu6')modal='menu';
        }
        else if(name==='home')mode='home';
        else if(name==='home-menu'){mode='home';modal='menu';}
        else if(/^play-reward\d+$/.test(name)){
          const id=Number(name.slice(11));levelId=id+1;chapterId=levels.chapterFor(levelId).id;save=cleared(id);
          completionReward={levelId:id,friendLevel:levels.FRIENDS.find(f=>f.level===id)?.level??null,fragment:levels.chapterFor(id).milestones.includes(id),count:levels.postcardProgress(save,chapterId)?.count??0,total:4,elapsed:400,duration:2200,...(levels.chapterFor(id).milestones.includes(id)?{kind:'fragment-transfer',elapsed:740,duration:1180}:{})};
        }
        else if(name==='play-entry'){levelId=2;save=cleared(1);levelArrival=.5;}
        else if(name==='play-selected')levelId=9;
        else if(name==='launch')mode='launch';
        else if(/^play\d+$/.test(name))levelId=Number(name.slice(4));
        else if(name.startsWith('chapter')){mode='chapter';chapterId=Number(name.slice(7));save=cleared(chapterId===1?4:chapterId===2?17:26);levelId=chapterId===1?5:chapterId===2?18:27;}
        else if(name==='result-menu'){mode='result';modal='menu';levelId=2;save=cleared(2);save.pendingResult={levelId,independent:true,first:true};}
        else if(name.startsWith('result')){mode='result';levelId=Number(name.slice(6));save=cleared(levelId);save.pendingResult={levelId,independent:true,first:true};chapterId=levels.chapterFor(levelId).id;}
        else if(name.startsWith('postcard')){mode='postcard';save=cleared(name.startsWith('postcard-fragments-')?Number(name.split('-').at(-1)):12);postcardId=1;levelId=12;sceneBack=name==='postcard-album'||name.startsWith('postcard-fragments-')?'album':'chapter';
          if(['postcard','postcard-reward','postcard-menu'].includes(name)){postcardCelebration=true;save.pendingResult={levelId:12,first:true,independent:true,stage:'postcard'};}
          if(name==='postcard-unfold'){postcardCelebration=true;chapterTransition={kind:'postcard',elapsed:340,duration:720};}
          if(name==='postcard-menu')modal='menu';}
        else if(name.startsWith('arrival')){mode='arrival';save=cleared(16);arrivalLevel=16;chapterId=2;levelId=16;sceneBack='friends';}
        else if(name.startsWith('friends')){mode='friends';chapterId=['friends0','friends-coral'].includes(name)?1:Number(name.slice(7));save=cleared(name==='friends0'?0:chapterId===1?8:16);levelId=chapterId===1?9:17;}
        else if(name.startsWith('album')){mode='album';save=cleared(name.startsWith('album-fragments-')?Number(name.split('-').at(-1)):Number(name.slice(5))===0?0:Number(name.slice(5))===1?12:Number(name.slice(5))===2?18:30);}
        else if(name.startsWith('modal-')){
          modal=name==='modal-menu-retry'?'menu':name.startsWith('modal-hint-used')?'hint-used':name==='modal-hint-remove'?'hint':name.slice(6);
          levelId=name.endsWith('-remove')?8:2;save=cleared(levelId-1);
          if(modal==='hint')offeredHint={status:'ready',type:name.endsWith('-remove')?'remove':'place',id:name.endsWith('-remove')?'D':'A',pose:{x:0,y:0,r:0}};
        }
        const level=levels.LEVELS[levelId-1],a=core.newAttempt(level);
        if(modal==='hint-used'){
          a.assisted=true;a.hint={status:'ready',type:'place',id:level.pieces[0].id,pose:{...level.solution[level.pieces[0].id]}};save.hintUsed[`${level.id}:${level.version}`]=true;
          if(name.endsWith('-empty'))a.hint=null;
          if(name.endsWith('-remove'))a.hint={status:'ready',type:'remove',id:'D'};
          if(name.endsWith('-complete'))a.placements.A={...level.solution.A};
          if(name.endsWith('-blocked'))a.placements.B={...level.solution.A};
        }
        if(name.endsWith('-remove'))a.placements.D={x:0,y:2,r:1};
        save.current=a;
        if(mode==='launch'||mode==='reward'||name==='chapter-guide')a.placements=structuredClone(level.solution);
        const geometry=renderer.getLayout(level,a);
        return {save,level,a,mode,modal,hasStarted:Object.keys(save.cleared).length>0,selected:name==='play-selected'?level.pieces[0].id:null,drag:null,preview:null,returning:null,landing:null,geometry,time:0,launchTime:0,completionReward,levelArrival,postcardCelebration,chapterTransition,pops:{},notice:null,saveWarning:'',returnMode,albumBack:'home',selectedFriendLevel:name==='friends-coral'?8:chapterId===1?4:chapterId===2?16:25,chapterId,postcardId,arrivalLevel,sceneBack,offeredHint,reduced:true};
      };
      window.audit={renderer,texts,draw(name){texts.length=0;renderer.setArtStatus(name==='modal-menu-retry'?{space:'failed'}:{});const ui=fixture(name),buttons=renderer.draw(ui);return {name,buttons:structuredClone(buttons),texts:structuredClone(texts),viewport:renderer.getViewport()};}};
    },{base,profile});

    for(const state of allStates){
      const result=await page.evaluate(state=>window.audit.draw(state),state);
      const {viewport,buttons,texts}=result;
      const physical={left:profile.insetLeft??0,right:profile.width-(profile.insetRight??0),top:profile.insetTop??0,bottom:profile.height-(profile.insetBottom??0)};
      for(const b of buttons.filter(item=>!item.piece&&!item.backdrop)){
        const h=b.h??50,box={left:viewport.offsetX+b.x*viewport.scale,right:viewport.offsetX+(b.x+b.w)*viewport.scale,top:viewport.offsetY+b.y*viewport.scale,bottom:viewport.offsetY+(b.y+h)*viewport.scale};
        const safe=(state==='home'||state==='launch'||/^(postcard|arrival|friends|album|chapter|result|play|reward|travel|sample)/.test(state))&&b.id==='menu'?{...physical,top:viewport.navigation.top,bottom:physical.top}:physical;
        if(!inside(box,safe))failures.push({profile:profile.id,state,type:'button-outside-safe-area',id:b.id,box,physical:safe});
        if(state.startsWith('chapter')&&b.id!=='menu'&&(box.right-box.left<44-.1||box.bottom-box.top<44-.1))failures.push({profile:profile.id,state,type:'route-target-too-small',id:b.id,box});
        if((/^(friends|album)/.test(state)||['postcard-album','postcard-chapter','arrival-memory'].includes(state))&&b.id!=='menu'&&(box.right-box.left<44-.1||box.bottom-box.top<44-.1))failures.push({profile:profile.id,state,type:'collection-target-too-small',id:b.id,box});
        if((b.id==='reward-album'||state.startsWith('modal-hint')||(state.startsWith('postcard')&&state!=='postcard-menu'&&b.id!=='menu'))&&(box.right-box.left<44-.1||box.bottom-box.top<44-.1))failures.push({profile:profile.id,state,type:'hint-target-too-small',id:b.id,box});
      }
      if(state.startsWith('play')&&!buttons.some(b=>b.id==='reward-album')){
        const tools=buttons.filter(b=>['undo','rotate','hint'].includes(b.id));
        const first=tools[0],sy=viewport.logicalHeight/844;
        if(tools.length!==3||tools.some(b=>b.w!==first.w||b.h!==first.h||b.y!==first.y))failures.push({profile:profile.id,state,type:'unequal-play-controls'});
        if(first&&(first.y-718*sy)*viewport.scale<12)failures.push({profile:profile.id,state,type:'tray-controls-too-close'});
        if(first&&(first.y+first.h+6)>810*sy)failures.push({profile:profile.id,state,type:'control-shadow-overlaps-footer'});
      }
      const controls=buttons.filter(item=>!item.piece);
      for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
        const a={x:controls[i].x,y:controls[i].y,w:controls[i].w,h:controls[i].h??50},b={x:controls[j].x,y:controls[j].y,w:controls[j].w,h:controls[j].h??50};
        if(intersects(a,b))failures.push({profile:profile.id,state,type:'button-overlap',ids:[controls[i].id,controls[j].id],a,b});
      }
      if(state.startsWith('result')&&state!=='result-menu'){
        const menu=buttons.find(b=>b.id==='menu');
        for(const t of texts)if(menu&&intersects({x:t.left,y:t.top,w:t.right-t.left,h:t.bottom-t.top},menu))failures.push({profile:profile.id,state,type:'result-text-settings-overlap',text:t.text});
      }
      const logicalHeight=viewport.logicalHeight??844;
      const sy=logicalHeight/844;
      for(const t of texts){
        if(!inside(t,{left:0,right:390,top:0,bottom:logicalHeight}))failures.push({profile:profile.id,state,type:'text-outside-logical-viewport',text:t.text,bounds:t});
        if(!state.startsWith('result')&&t.y>=43*sy&&t.y<=(/^(chapter|friends|album|postcard|arrival)/.test(state)?58:116)*sy&&t.text!=='返回'&&t.text!=='菜单'&&(t.left<67-.75||t.right>323+.75))failures.push({profile:profile.id,state,type:'header-text-overflow',text:t.text,bounds:t});
      }
      const card=state.startsWith('postcard')&&state!=='postcard-unfold'?{left:10,right:380,top:110*sy,bottom:686*sy}:state.startsWith('arrival')?{left:24,right:366,top:149*sy,bottom:648*sy}:null;
      if(card)for(const t of texts.filter(t=>t.y>=card.top&&t.y<=card.bottom))if(!inside(t,card))failures.push({profile:profile.id,state,type:'card-text-overflow',text:t.text,bounds:t,card});
      const encounter=buttons.find(b=>b.id==='result-friends');
      if(encounter){
        const box={left:encounter.x,right:encounter.x+encounter.w,top:encounter.y,bottom:encounter.y+encounter.h};
        for(const t of texts.filter(t=>t.y>=box.top&&t.y<=box.bottom))if(!inside(t,box))failures.push({profile:profile.id,state,type:'encounter-text-overflow',text:t.text,bounds:t,card:box});
      }
      const collectionCards=state.startsWith('friends')?[{left:24,right:366,top:122*sy,bottom:680*sy}]:state.startsWith('album')?[0,1,2].map(i=>({left:29,right:361,top:(128+i*206)*sy,bottom:(312+i*206)*sy})):[];
      for(const cardBox of collectionCards)for(const t of texts.filter(t=>t.y>=cardBox.top&&t.y<=cardBox.bottom))if(!inside(t,cardBox))failures.push({profile:profile.id,state,type:'collection-text-overflow',text:t.text,bounds:t,card:cardBox});
      if(profile.id==='iphone13promax'||screenshotStates.has(state)){
        const file=`${profile.id}-${state}.png`;await page.screenshot({path:path.join(out,file)});images.push({profile:profile.id,state,file});
      }
    }
    await page.close();
  }
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}

const report={passed:failures.length===0,profiles:profiles.map(({id,width,height,insetTop=0,insetBottom=0,safeTop=null,capsuleBottom=null})=>({id,width,height,insetTop,insetBottom,safeTop,capsuleBottom})),states:allStates,images,failures};
await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
const cards=images.map(({profile,state,file})=>`<figure><img src="${file}" loading="lazy"><figcaption>${profile} · ${state}</figcaption></figure>`).join('\n');
await fs.writeFile(path.join(out,'index.html'),`<!doctype html><meta charset="utf-8"><title>Packabunchas UI audit</title><style>body{margin:20px;background:#182333;color:#eef5ff;font:14px system-ui}h1{font-size:22px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px}figure{margin:0;background:#25334a;padding:10px;border-radius:10px}img{display:block;width:100%;height:auto;background:white}figcaption{padding-top:8px}</style><h1>Packabunchas WeChat layout audit</h1><p>${failures.length} failure(s); details in report.json.</p><div class="grid">${cards}</div>`);
console.log(JSON.stringify({passed:report.passed,failures:failures.length,gallery:path.join(out,'index.html'),report:path.join(out,'report.json')}));
assert.deepEqual(failures,[],'layout audit failures; inspect '+path.join(out,'report.json'));
