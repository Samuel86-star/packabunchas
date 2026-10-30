// Exercise the delivered UI with real browser input and isolated player storage.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.JOURNAL_LIVE_OUTPUT??'/tmp/packabunchas-journal-live';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],checks=[];
try{
 for(const [native,width,height] of [[false,320,568],[true,320,480],[true,320,568],[true,390,844],[true,430,932]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage(),tag=`${native?'wechat':'web'}-${width}x${height}`;
  page.on('pageerror',e=>errors.push(tag+': '+e));page.on('console',m=>{if(m.type()==='error')errors.push(tag+': '+m.text());});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
  const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).art['journal-home-ui']==='ready'&&Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  await ready();await page.evaluate(()=>advanceTime(2000));
  const point=async q=>page.evaluate(({q,native})=>{if(native){const v=wechatViewport();return{x:v.offsetX+q.x*v.scale,y:v.offsetY+q.y*v.scale};}const c=document.querySelector('canvas').getBoundingClientRect();return{x:c.x+q.x*c.width/390,y:c.y+q.y*c.width/390};},{q,native});
  const tap=async id=>{const b=(await state()).buttons.find(b=>b.id===id&&!b.disabled);assert(b,tag+' '+id);const p=await point({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
  const shot=async name=>page.screenshot({path:`${out}/${tag}-${name}.png`});
  await shot('home');await tap('home-route');
  const saved=await page.evaluate(()=>JSON.stringify(localStorage)),route=(await state()).route;
  // A swipe beginning on a live level button must scroll without opening it.
  const node=(await state()).buttons.find(b=>b.id==='level-1'),start=await point({x:node.x+node.w/2,y:node.y+node.h/2}),session=await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y}]});
  for(let i=1;i<=5;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x,y:start.y-i*14}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.evaluate(()=>advanceTime(0));
  assert.equal((await state()).mode,'chapter');assert((await state()).route.offset>route.offset);assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),saved);
  await tap('friends');await shot('friends');
  const first=(await state()).buttons.find(b=>b.id==='friend-next').label;
  await tap('friend-next');await page.evaluate(()=>advanceTime(300));
  assert((await state()).buttons.some(b=>b.id==='friend-prev'&&!b.disabled),'next buddy enables previous');
  await tap('friend-prev');await page.evaluate(()=>advanceTime(300));
  assert.equal((await state()).buttons.find(b=>b.id==='friend-next').label,first);
  await tap('return');assert.equal((await state()).mode,'chapter');
  await tap('page-home');await tap('home-album');await shot('album');
  await tap('album-next');assert((await state()).buttons.some(b=>b.id==='album-card-4'));
  await tap('album-card-4');await tap('scene-back');
  assert((await state()).buttons.some(b=>b.id==='album-card-4'),'detail return preserves album page');
  await tap('album-return');assert.equal((await state()).mode,'chapter');
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),saved,'collection browsing does not mutate the save');
  await tap('page-home');await tap('home-continue');assert.equal((await state()).mode,'play');
  const s=await state(),p=s.pieces.find(p=>!p.locked&&!p.placed),board=s.level.geometry;
  const from=await point({x:p.view.x+.5*p.view.u,y:p.view.y+.5*p.view.u}),to=await point({x:board.x+.5*board.u,y:board.y+.5*board.u+Math.min(24,.25*board.u)});
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  for(let i=1;i<=8;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*i/8,y:from.y+(to.y-from.y)*i/8}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.evaluate(()=>advanceTime(400));
  assert((await state()).pieces.find(q=>q.id===p.id).placed,'real drag commits a legal placement');
  const savedPlay=await state();await tap('menu');
  assert((await state()).buttons.some(b=>b.id==='modal-restart-confirm'));
  await tap('modal-dismiss');await tap('back');await tap('page-home');assert.equal((await state()).mode,'home');await tap('home-continue');
  assert.deepEqual((await state()).pieces.map(p=>p.placed),savedPlay.pieces.map(p=>p.placed),'settings home preserves current placements');
  assert.equal((await state()).undoCount,savedPlay.undoCount,'settings home preserves undo');
  await tap('undo');assert.equal((await state()).pieces.find(q=>q.id===p.id).placed,null);
  await tap('hint');await tap('modal-use-hint');assert((await state()).assisted);assert((await state()).hintUsed);
  await tap('menu');await shot('settings');await tap('modal-dismiss');await tap('rules');await shot('rules');await tap('modal-close');
  const beforeRestart=await state();assert(beforeRestart.buttons.some(b=>b.id==='back'));
  await tap('menu');await tap('modal-restart-confirm');assert.equal((await state()).modal,'restart-confirm');await shot('restart');
  await tap('modal-close');assert.deepEqual((await state()).pieces,beforeRestart.pieces,'cancel restart preserves the board');
  await tap('menu');await tap('modal-restart-confirm');await tap('modal-restart');assert((await state()).pieces.every(p=>!p.placed||p.locked),'confirmed restart clears movable buddies');assert((await state()).hintUsed,'restart preserves spent hint');
  await shot('play');await tap('back');await tap('page-home');await tap('home-album');await tap('album-card-1');await shot('empty-postcard');await tap('page-home');
  await page.reload();await ready();await page.evaluate(()=>advanceTime(0));await tap('home-continue');assert((await state()).hintUsed,'reload preserves the same hint ledger');
  checks.push({tag,drag:true,undo:true,hint:true,restart:true,reload:true,routeSwipe:true,collectionPaging:true,collectionReturn:true,errors:0});await context.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto(base+'/docs/game-design/index.html');await page.locator('#states details').evaluate(e=>e.open=true);await page.screenshot({path:out+'/overview-mobile.png',fullPage:false});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overview fits mobile');await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:out+'/overview-desktop.png',fullPage:false});
 const links=await page.locator('a[href]').evaluateAll(nodes=>nodes.map(n=>n.href).filter(h=>h.startsWith(location.origin)));for(const url of new Set(links)){const response=await page.request.get(url);assert(response.ok(),`broken overview link ${url}`);}
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/report.json',JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors}));
}finally{await browser.close();}
