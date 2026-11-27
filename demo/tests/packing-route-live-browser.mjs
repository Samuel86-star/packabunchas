// Exercise real browser and built WeChat Canvas entry points with isolated saves.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY} from '../packing-storage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.env.PACKING_CANDIDATE ?? path.join(here, '../..'));
const out = path.resolve(process.env.PACKING_EVIDENCE ?? '/tmp/packing-route-live');
const modulePath = process.env.PLAYWRIGHT_MODULE;
const {chromium} = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const origin = 'http://localhost:8767';
const types = {'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ttf':'font/ttf',
  '.mp3':'audio/mpeg','.ogg':'audio/ogg','.svg':'image/svg+xml'};
await fs.mkdir(out,{recursive:true});
const browser = await chromium.launch();
const reports = [];

function fixture(resume){
  const save = freshSave(catalog);
  save.packing={rulesVersion:catalog.rulesVersion,sourceNamespace:'packing',pages:{},teachingSeen:{},slowIndependent:{}};
  save.sound=false;save.music=false;save.reducedMotion=true;
  for(const level of catalog.levels.slice(0,17))save.cleared[level.id]=true;
  if(resume){save.current=newAttempt(catalog.levels[17]);save.current.moves=3;}
  return save;
}

async function setup(host,width,height,resume){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,reducedMotion:'reduce'});
  await context.route(`${origin}/**`,async route=>{
    const url=new URL(route.request().url());
    const raw=decodeURIComponent(url.pathname);
    const relative=raw.endsWith('/')?`${raw}index.html`:raw;
    const file=path.resolve(root,`.${relative}`);
    if(!file.startsWith(root+path.sep))return route.fulfill({status:404,body:''});
    try{await route.fulfill({status:200,contentType:types[path.extname(file)]??'application/octet-stream',body:await fs.readFile(file)});}
    catch(error){if(error.code!=='ENOENT')throw error;await route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,save})=>{
    localStorage.setItem(key,JSON.stringify(save));
    window.packingLayerPaint=[];
    const proto=CanvasRenderingContext2D.prototype,clear=proto.clearRect,draw=proto.drawImage;
    proto.clearRect=function(...args){
      if(this.canvas.id==='canvas')window.packingLayerPaint=[];
      return clear.apply(this,args);
    };
    proto.drawImage=function(image,...args){
      if(this.canvas.id==='canvas'&&typeof image?.src==='string'){
        const file=image.src.split('/').at(-1);
        if(/^(scene_tile\.(png|webp)|paint_rocket_fixed_body\.png)$/.test(file))
          window.packingLayerPaint.push({file,y:args[1]});
        if(file==='packing_berth.png'&&args.length===8&&Math.abs(args[0]-2)<.001&&Math.abs(args[1]-2)<.001&&args[2]===311&&args[3]===1068)
          window.packingLayerPaint.push({file,y:this.getTransform().f});
      }
      return draw.call(this,image,...args);
    };
  },{key:PACKING_SAVE_KEY,save:fixture(resume)});
  const native=host==='wechat-adapter',entry=native?'dock-packing':'home-route';
  await page.goto(origin+(native?'/spikes/wechat-minigame/tests/browser-harness.html?production&clock=manual':'/demo/'));
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const wait=(mode,id)=>page.waitForFunction(({mode,id})=>{
    if(!window.render_game_to_text)return false;
    const state=JSON.parse(render_game_to_text());
    return (!mode||state.mode===mode)&&state.resources?.phase==='ready'&&(!id||state.buttons.some(button=>button.id===id));
  },{mode,id});
  const tap=async(id,offsetX=0,offsetY=0)=>{
    const box=await page.evaluate(id=>{
      const state=JSON.parse(render_game_to_text()), button=state.buttons.find(item=>item.id===id&&!item.disabled);
      if(!button)throw Error(`Missing enabled button ${id} in ${state.mode}`);
      const viewport=state.viewport??window.wechatViewport();
      const canvas=document.querySelector('canvas').getBoundingClientRect();
      return {x:canvas.x+viewport.offsetX+(button.x+button.w/2)*viewport.scale,
        y:canvas.y+viewport.offsetY+(button.y+button.h/2)*viewport.scale,w:button.w*viewport.scale,h:button.h*viewport.scale};
    },id);
    await page.touchscreen.tap(box.x+offsetX,box.y+offsetY);
    return box;
  };
  await wait('home',entry);await tap(entry);await wait('chapter','level-18');
  return {context,page,state,tap,wait,errors,entry};
}

async function touchDrag({context,page},x){
  const client=await context.newCDPSession(page);
  return async(start,end)=>{
    const fire=(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y===undefined?[]:[{x,y,id:1}]});
    await fire('touchStart',start);
    for(let part=1;part<=4;part++)await fire('touchMove',start+(end-start)*part/4);
    await fire('touchEnd');
  };
}

async function scrollEvidence(test,host){
  const {page,state,tap,wait}=test,drag=await touchDrag(test,114);
  async function save(name){await page.screenshot({path:path.join(out,`packing-D-${host}-320x568-${name}.png`)});}
  const start=(await state()).route;
  const seams=new Set();let checkpoint=false;
  for(let step=0;step<22;step++){
    await drag(150,503);
    const route=(await state()).route;
    const node=route.points.find(point=>point.id===24);
    if(!checkpoint&&node.screenY-36>=route.navBottom&&node.screenY+36<=route.safeBottom){
      assert.equal(node.state,'locked_checkpoint');await save('real-checkpoint24');checkpoint=true;
    }
    for(const tile of route.tiles){
      if(tile.y<route.navBottom+10||tile.y>route.safeBottom-15||seams.has(tile.index))continue;
      seams.add(tile.index);
      if(seams.size<=2)await save('seam-'+seams.size);
    }
    if(route.offset<.01)break;
  }
  const high=(await state()).route,topNode=high.points.at(-1);
  assert(high.offset<.01&&topNode.id===60&&topNode.screenY-34>=high.navBottom);
  assert(seams.size>=2,'touch drag crossed at least two distinct tile seams');
  assert(checkpoint,'real chapter end checkpoint visible during scroll');
  await save('first-limit');
  await drag(150,510);
  assert((await state()).route.offset<.01,'additional drag settles against the first limit');
  for(let step=0;step<23;step++){
    await drag(502,147);
    const route=(await state()).route;
    if(route.max-route.offset<.01)break;
  }
  const low=(await state()).route,bottomNode=low.points[0];
  assert(low.max-low.offset<.01&&bottomNode.id===1&&bottomNode.screenY+34<=low.safeBottom);
  await save('last-limit');
  await tap('level-1',28,0);
  assert.equal((await state()).mode,'chapter','touch outside the 52 px rectangle stays on the map');
  const edge=await tap('level-1',25,0);
  assert(Math.abs(edge.w-52)<.01&&Math.abs(edge.h-52)<.01,'actual screen touch rectangle');
  await page.waitForFunction(()=>{const game=JSON.parse(render_game_to_text());return game.modal||game.mode==='play';});
  await save('hit-edge');
  const replay=await state();
  if(replay.modal){
    const dismiss=replay.buttons.find(button=>['modal-dismiss','modal-cancel','modal-0'].includes(button.id));
    assert(dismiss,'replay confirmation has a way back');await tap(dismiss.id);
  }else{
    assert.equal(replay.level.id,1);await wait('play','back');await tap('back');
  }
  await wait('chapter','level-1');
  assert.equal((await state()).route.offset,low.offset,'return from replay confirmation preserves route scroll');
  return {seamIndices:[...seams],startOffset:start.offset,firstOffset:high.offset,lastOffset:low.offset,hitPx:[edge.w,edge.h]};
}

async function threeDigitEvidence(width,height){
  const test=await setup('web',width,height,true);
  try{
    const {page}=test;
    const result=await page.evaluate(async ({width,height})=>{
      const {PACKING_CAMPAIGN:source}=await import('/demo/packing-campaign.js');
      const {createPackingRouteView,PACKING_ROUTE_ASSETS}=await import('/demo/packing-route.js');
      const display=document.createElement('canvas');display.width=width;display.height=height;
      display.style.cssText='position:fixed;inset:0;z-index:1000';document.body.append(display);
      const chapters=[...source.chapters,{id:7,start:61,end:124}],levels=[...source.levels];
      for(let id=61;id<=124;id++)levels.push({id,chapterId:7,routeCheckpoint:id===120});
      const mockCatalog={...source,chapters,levels,chapterLevels:section=>levels.filter(level=>level.id>=section.start&&level.id<=section.end)};
      const cleared=Object.fromEntries(levels.slice(0,117).map(level=>[level.id,true]));
      const art=Object.fromEntries(await Promise.all(PACKING_ROUTE_ASSETS.map(async ({id,source})=>{
        const image=new Image();image.src='/'+source;await image.decode();return [id,image];
      })));
      await document.fonts.ready;
      const viewport={width,height,insetLeft:0,insetRight:0,insetTop:0,insetBottom:0,offsetX:0,offsetY:0,pixelRatio:1,scale:1};
      const view=createPackingRouteView({context:display.getContext('2d'),art,catalog:mockCatalog,viewport:()=>viewport,displayFont:()=>"'Storybook Display'"});
      const geometry=view.draw({save:{cleared,current:null}},()=>{});
      return [118,120].map(id=>{const node=geometry.points.find(point=>point.id===id);return [node.id,node.state,node.screenY];});
    },{width,height});
    assert.deepEqual(result.map(([id,state])=>[id,state]),[[118,'current'],[120,'locked_checkpoint']]);
    assert(result.every(([, , y])=>y>112&&y<height-30));
    await page.screenshot({path:path.join(out,`packing-A-renderer-fixture-${width}x${height}-three-digits.png`)});
    assert.deepEqual(test.errors,[]);
    reports.push({host:'renderer-fixture',width,height,case:'A',sample:result,liveCatalog:false,errors:test.errors});
  }finally{await test.context.close();}
}

try{
  for(const host of ['web','wechat-adapter'])for(const [width,height] of [[390,844],[320,568]])for(const resume of [true,false]){
    const test=await setup(host,width,height,resume);
    try{
      const {page,state,tap,wait,errors}=test;
      const route=(await state()).route;
      const nodes=Object.fromEntries(route.points.map(node=>[node.id,node]));
      assert.equal(route.points.length,60);
      assert.equal(nodes[17].state,'complete');assert.equal(nodes[18].state,'current');assert.equal(nodes[19].state,'locked');
      assert.equal(nodes[24].state,'locked_checkpoint');
      assert.equal(nodes[18].actionLabel,resume?'继续':'出发');
      const center=width===390?[224.25,481]:[184,324];
      assert(Math.abs(nodes[18].screenX-center[0])<.01&&Math.abs(nodes[18].screenY-center[1])<.01);
      assert.equal(new Set(route.tiles.map(tile=>tile.index)).size,route.tiles.length);
      const paint=await page.evaluate(()=>window.packingLayerPaint);
      assert(!paint.some(entry=>entry.file==='paint_rocket_fixed_body.png'),'Spine replaces the static rocket');
      for(const prefix of ['scene_tile.','packing_berth.']){
        const calls=paint.filter(entry=>entry.file.startsWith(prefix));
        assert.equal(calls.length,route.tiles.length,`${prefix} draws once per visible tile`);
        assert.equal(new Set(calls.map(entry=>entry.y)).size,calls.length);
      }
      const stem=`packing-A-${host}-${width}x${height}-${resume?'resume':'depart'}`;
      await page.screenshot({path:path.join(out,stem+'.png')});
      await tap('menu');
      if(host==='wechat-adapter'){
        // Preserve the production dock's approved in-game menu. Escape is
        // the existing menu dismissal path in its desktop adapter.
        await wait('chapter','modal-resume');await page.keyboard.press('Escape');
      }else{
        await wait('chapter','modal-dismiss');await tap('modal-dismiss');
      }
      await wait('chapter','level-18');
      assert.equal((await state()).route.offset,route.offset);
      const hit=await tap('level-18');await wait('play');
      assert.equal((await state()).level.id,18);
      assert(Math.abs(hit.w-52)<.01&&Math.abs(hit.h-52)<.01);
      const saved=await (await page.waitForFunction(({key,native})=>{
        const journey=native?JSON.parse(localStorage.getItem('working-dock.journey.v1')):null;
        const save=JSON.parse(journey?journey.packing:localStorage.getItem(key));
        return save?.current?.levelId===18?save:false;
      },{key:PACKING_SAVE_KEY,native:host==='wechat-adapter'})).jsonValue();
      assert.equal(saved.current.levelId,18);assert.equal(saved.current.moves,resume?3:0);
      assert.deepEqual(errors,[]);
      reports.push({host,width,height,case:'A',resume,realCheckpoint:24,center:[nodes[18].screenX,nodes[18].screenY],
        phase:route.tiles.map(({index,sectionId,phase})=>({index,sectionId,phase})),sceneAndRocketDraws:paint.length,
        sharedUi:'placeholder; final artwork recapture pending',errors});
    }finally{await test.context.close();}
  }
  for(const host of ['web','wechat-adapter']){
    const test=await setup(host,320,568,true);
    try{
      const d=await scrollEvidence(test,host);
      await test.tap('page-home');await test.wait('home',test.entry);
      assert.deepEqual(test.errors,[]);
      reports.push({host,width:320,height:568,case:'D',...d,errors:test.errors});
    }finally{await test.context.close();}
  }
  for(const [width,height] of [[390,844],[320,568]])await threeDigitEvidence(width,height);
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify(reports,null,2)+'\n');
}finally{await browser.close();}
