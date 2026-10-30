import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.HOME_ARRIVAL_OUTPUT??'/tmp/packabunchas-home-arrival';await fs.mkdir(out,{recursive:true});
const base=process.env.GAME_URL??'http://127.0.0.1:8769';
const browser=await chromium.launch(),results=[],errors=[];
try{
 const ctx=await browser.newContext({viewport:{width:428,height:926}}),page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(String(e)));
 // Hold RAF only in this isolated visual fixture to inspect exact intermediate frames.
 await page.addInitScript(()=>{let id=0;window.requestAnimationFrame=()=>++id;window.cancelAnimationFrame=()=>{};});
 await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
 await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(window.render_game_to_text()).art).every(s=>s==='ready'),null,{polling:50});
 for(const [name,step,progress]of [['start',0,0],['approach',180,.1875],['settle',340,520/960],['home',440,null]]){
  await page.evaluate(ms=>window.advanceTime(ms),step);
  const state=await page.evaluate(()=>JSON.parse(window.render_game_to_text()));
  assert.equal(state.homeArrival?.progress??null,progress);await page.screenshot({path:out+'/'+name+'.png'});
  results.push({frame:name,progress:state.homeArrival?.progress??null});
 }
 await ctx.close();
 // Real RAF: the entrance settles while normal ambient motion continues.
 for(const scenario of ['idle','early-start','reduced']){
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:scenario==='reduced'?'reduce':'no-preference'}),p=await context.newPage();
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.paints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...a){window.paints++;return clear.apply(this,a);};});
  await p.goto(base+'/demo/');
  await p.waitForFunction(()=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).art['journal-home-ui']==='ready');
  if(scenario==='idle')await p.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).homeArrival);
  if(scenario==='early-start'){
   await p.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).homeArrival);
   await p.locator('#control-home-continue').click();
   const s=await p.evaluate(()=>JSON.parse(window.render_game_to_text()));assert.equal(s.mode,'play');assert.equal(s.homeArrival,null);
  }else{
   if(scenario==='reduced')assert.equal(await p.evaluate(()=>JSON.parse(window.render_game_to_text()).homeArrival),null);
   await p.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).homeArrival&&Object.values(JSON.parse(window.render_game_to_text()).art).every(s=>s==='ready'));
   await p.waitForTimeout(80);const paints=await p.evaluate(()=>window.paints);await p.waitForTimeout(300);const after=await p.evaluate(()=>({paints:window.paints,ambient:JSON.parse(render_game_to_text()).ambient}));
   assert.equal(after.ambient.active,scenario!=='reduced');
   if(scenario==='reduced')assert.equal(after.paints,paints,'reduced-motion home stops painting');
   else assert(after.paints>paints,'normal settled home keeps ambient motion');
  }
  results.push({scenario,passed:true});await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/browser-report.json',JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
