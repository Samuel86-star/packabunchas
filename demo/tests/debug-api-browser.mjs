// Isolated release-origin proxy: all release.test requests are served locally.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.GAME_URL??'http://127.0.0.1:8769';
const browser=await chromium.launch();
try{
 for(const release of [false,true]){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(release)await context.route('http://release.test/**',async route=>{
   const url=new URL(route.request().url());
   const response=await route.fetch({url:base+url.pathname+url.search});
   await route.fulfill({response});
  });
  await page.goto((release?'http://release.test':base)+'/demo/?preview=release-test&diagnostics=1');
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
  assert.equal(await page.evaluate(()=>typeof window.advanceTime),release?'undefined':'function');
  assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).previewAllowed),!release);
  await page.locator('#control-home-continue').click();
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='play');
  await page.locator('#control-menu').click();
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).modal==='menu');
  assert.deepEqual(errors,[]);
  console.log(`${release?'release origin':'local development'}: API boundary, normal entry and settings passed`);
  await context.close();
 }
}finally{await browser.close();}
