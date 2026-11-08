import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.EDGE_OUTPUT??'/tmp/packabunchas-seat-edge';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],checks=[];
try{
 for(const host of ['web','native'])for(const [width,height] of [[390,844],[320,568],...(host==='web'?[[1280,720]]:[])]){
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:18770')+(host==='web'?'/demo/':'/spikes/wechat-minigame/tests/browser-harness.html')+'?prototype=62');
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const s=await read(),p=s.pieces.find(p=>p.id==='A'),b=s.level.geometry;
  const v=await page.evaluate(host=>host==='native'?wechatViewport():JSON.parse(render_game_to_text()).viewport,host),rect=await page.locator('canvas').boundingBox();
  const physical=(x,y)=>({x:rect.x+v.offsetX+x*v.scale,y:rect.y+v.offsetY+y*v.scale});
  const from=physical(p.view.x+1.5*p.view.u,p.view.y+2.85*p.view.u),lift=host==='native'?Math.min(24,b.u*.25):0;
  const aligned=physical(b.x+1.5*b.u,b.y+3.15*b.u+lift),edge=physical(b.x+1.5*b.u,b.y+3.45*b.u+lift);
  await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(aligned.x,aligned.y,{steps:8});
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).preview?.valid===true);
  await page.mouse.move(edge.x,edge.y,{steps:3});
  assert.deepEqual((await read()).preview,{id:'A',pose:{x:0,y:0,r:1},valid:true});
  await page.screenshot({path:`${out}/${host}-${width}-aligned.png`});
  await page.mouse.up();
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).pieces.find(p=>p.id==='A').placed!==null);
  const after=await read();assert.deepEqual(after.pieces.find(p=>p.id==='A').placed,{x:0,y:0,r:1});assert.equal(after.undoCount,1);
  await page.screenshot({path:`${out}/${host}-${width}-placed.png`});

  checks.push({host,width,placed:after.pieces[0].placed});await page.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,errors}));
}finally{await browser.close();}
