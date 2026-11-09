import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {LEVELS} from '../starport-convoy/levels.js';
const base=process.env.CONVOY_URL||'http://127.0.0.1:8777/demo/starport-convoy/';
const captureOutput=await runtimeCaptureDirectory('convoy');
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[],requests=[];
page.on('pageerror',error=>errors.push(error.message));page.on('request',req=>requests.push(req.url()));
await page.addInitScript(()=>{let callbacks=0;const original=requestAnimationFrame;window.requestAnimationFrame=cb=>original(t=>{callbacks++;cb(t)});window.animationCallbacks=()=>callbacks;});
const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const settle=async()=>{await page.waitForFunction(()=>window.render_game_to_text && document.getElementById('boot-status').hidden);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(350);};
const shot=async name=>{await page.evaluate(()=>{scrollTo(0,0);if(JSON.parse(render_game_to_text()).mode!=='success')document.getElementById('game-content').scrollTop=0;});await page.screenshot({path:new URL(`${name}.png`,captureOutput).pathname,fullPage:true,animations:'disabled'});};
// Scroll the board to each target cell before sending input; a seven-column
// board can be wider than the viewport in full-size editing mode.
const center=async([x,y])=>{
 await page.evaluate(([x,y])=>{
  const s=JSON.parse(window.render_game_to_text()),wrap=document.getElementById('board-wrap');
  const rect=wrap.getBoundingClientRect(),px=s.canvasRect.x+s.layout.ox+(x+.5)*s.layout.cell;
  const margin=s.layout.cell/2;
  if(px-margin<rect.left)wrap.scrollLeft-=rect.left-(px-margin);
  else if(px+margin>rect.right)wrap.scrollLeft+=px+margin-rect.right;
  const py=s.canvasRect.y+s.layout.oy+(y+.5)*s.layout.cell,area=document.getElementById('game-content'),bounds=area.getBoundingClientRect();
  if(py-margin<bounds.top)area.scrollTop-=bounds.top-(py-margin);
  else if(py+margin>bounds.bottom)area.scrollTop+=py+margin-bounds.bottom;
 },[x,y]);
 const s=await state();return {x:s.canvasRect.x+s.layout.ox+(x+.5)*s.layout.cell,y:s.canvasRect.y+s.layout.oy+(y+.5)*s.layout.cell};
};
const ensureEdit=async()=>{if((await state()).overview)await page.locator('#view-toggle').click();};
async function solve(level){await ensureEdit();for(const path of level.solution){const p=await center(path[0]);await page.mouse.move(p.x,p.y);await page.mouse.down();for(const cell of path.slice(1)){const p=await center(cell);await page.mouse.move(p.x,p.y);}await page.mouse.up();}await page.locator('#run').click();await page.evaluate(()=>advanceTime(60000));assert.equal((await state()).mode,'success');}
try{
 await page.goto(base+'?test=release-journey');await settle();assert.equal((await state()).screen,'home');assert.equal((await state()).audio,'locked');await shot('390-home');
 const idle=await page.evaluate(()=>animationCallbacks());await page.waitForTimeout(450);assert.equal(await page.evaluate(()=>animationCallbacks()),idle,'home must not maintain an idle render loop');
 await page.locator('#home-settings').click();assert.equal(await page.locator('#restart').isVisible(),false);assert.equal((await state()).preferences.music,false);await page.locator('#setting-music').click();await page.locator('#setting-sound').click();await page.locator('#setting-motion').click();assert.equal((await state()).preferences.sound,false);assert.equal((await state()).preferences.reducedMotion,true);await shot('390-settings');await page.locator('#settings-close').click();
 await page.reload();await settle();assert.equal((await state()).audio,'locked','reload cannot auto-unlock audio');assert.equal((await state()).preferences.music,true);assert.equal((await state()).preferences.sound,false);
 await page.locator('#home-rules').click();await shot('390-rules');await page.locator('#rules-done').click();
 await page.locator('#home-continue').click();await settle();assert.equal((await state()).screen,'game');assert.equal(await page.locator('#coach').isVisible(),true);assert.equal(await page.locator('#status').isVisible(),false);await shot('390-onboarding');
 await solve(LEVELS[0]);assert.equal((await state()).preferences.introSeen,true);assert.match(await page.locator('#victory-detail').textContent(),/薄荷弯弯/);await page.locator('#victory-levels').click();assert.equal((await state()).screen,'home');assert.match(await page.locator('#home-continue').textContent(),/第 2 关/);await shot('390-home-progress');
 await page.locator('#home-continue').click();await settle();for(const id of [2,3,4]){assert.equal((await state()).level,id);await solve(LEVELS[id-1]);if(id<4){await page.locator('#next').click();await settle();}}
 assert.match(await page.locator('#victory-title').textContent(),/晨光引航/);assert.match(await page.locator('#victory-seal').textContent(),/航站/);await shot('390-chapter-complete');await page.locator('#exit').click();await shot('390-chapters');await page.locator('#book-home').click();assert.equal(await page.locator('#home-stamps .earned').count(),1);await shot('390-home-stamp');
 // Audio suspension is independent from preserved game state; focus alone does not resume it.
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await state()).audio,'suspended');await page.evaluate(()=>window.dispatchEvent(new Event('focus')));assert.equal((await state()).audio,'suspended');await page.locator('#home-settings').click();await page.waitForTimeout(80);assert.equal((await state()).audio,'ready');await page.locator('#setting-music').click();await page.locator('#settings-close').click();
 // Keyboard actions use the same route and undo history.
 await page.goto(base+'?test=release-keyboard&level=1');await settle();await page.locator('#board').focus();await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');await page.keyboard.press('Space');await page.keyboard.press('ArrowDown');await page.keyboard.press('Space');assert.equal((await state()).history,1);assert.equal((await state()).tracks['1,3'],1);await page.keyboard.press('Control+z');assert.equal((await state()).history,0);
 // Overview is intentionally non-editable; zoom enables full-sized cells.
 await page.setViewportSize({width:320,height:568});await page.goto(base+'?test=release-small&level=24');await settle();assert.equal((await state()).overview,true);await shot('320-overview');const p=await center([1,1]);await page.mouse.click(p.x,p.y);assert.equal((await state()).history,0);await page.locator('#view-toggle').click();assert.equal((await state()).overview,false);assert.ok((await state()).layout.cell>=44);assert.equal(await page.locator('#tool-draw').isEnabled(),true);await page.locator('#view-toggle').click();assert.equal(await page.locator('#tool-draw').isEnabled(),false);assert.equal(await page.locator('#edit').isVisible(),false);
 assert.equal(await page.locator('#board').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
 await page.locator('#view-toggle').click();await page.locator('#board').scrollIntoViewIfNeeded();const touch=await page.context().newCDPSession(page),point=await center([3,3]);const pageY=await page.locator('#game-content').evaluate(e=>e.scrollTop);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x-20,y:point.y,id:1},{x:point.x+20,y:point.y,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x-20,y:point.y-45,id:1},{x:point.x+20,y:point.y-45,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.ok((await page.locator('#game-content').evaluate(e=>e.scrollTop))>pageY,'two-finger vertical pan can reach controls below a tall board');assert.equal((await state()).history,0);
 await page.goto(base+'?test=release-small');await settle();await shot('320-home');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.ok(await page.locator('#home-continue').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'small-screen start action stays in the first viewport');
 await page.setViewportSize({width:430,height:932});await page.goto(base+'?test=release-wide&level=24');await settle();assert.equal((await state()).overview,false);assert.ok((await state()).layout.cell>=44);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await shot('430-finale');
 // Zero-width navigation resize must retain the last usable canvas, with no negative cell geometry.
 const beforeResize=(await state()).layout;
 await page.evaluate(()=>{const old=Object.getOwnPropertyDescriptor(window,'innerWidth');Object.defineProperty(window,'innerWidth',{configurable:true,value:0});dispatchEvent(new Event('resize'));Object.defineProperty(window,'innerWidth',old);});
 await page.waitForTimeout(50);assert.deepEqual((await state()).layout,beforeResize);
 // Asset decoding is part of startup, and a missing image must use the same recovery boundary.
 const missingArt=await browser.newPage();await missingArt.route('**/boat-hull.webp',route=>route.abort());await missingArt.goto(base+'?test=release-art-error');await missingArt.waitForSelector('#boot-retry:not([hidden])');assert.equal(await missingArt.locator('#game').isVisible(),false);await missingArt.close();
 // A cold launch with one failed module explains recovery, preserving local storage.
 const failed=await browser.newPage();await failed.route('**/renderer.js',route=>route.abort());await failed.goto(base+'?test=release-startup-error');await failed.waitForSelector('#boot-retry:not([hidden])');assert.match(await failed.locator('#boot-status').textContent(),/没能打开/);await failed.close();
 assert.equal(requests.some(url=>new URL(url).origin!==new URL(base).origin),false,'no third-party runtime requests');assert.deepEqual(errors,[]);
 console.log('Release journey passed: home/continue, first-use guidance, chapter stamps, settings/audio, keyboard, overview and startup failure.');
}finally{await browser.close();}
