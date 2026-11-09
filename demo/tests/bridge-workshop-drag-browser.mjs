import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import * as B from '../fusion-lab/bridge.js';
import {create,step,encode} from '../bridge-workshop/model.js';
import {project,contains} from '../bridge-workshop/gestures.js';
const browser=await chromium.launch({headless:true}),errors=[];
const url=(process.env.GAME_URL||'http://127.0.0.1:8777')+'/demo/bridge-workshop/?test=1';
const center=f=>({x:f.points.reduce((n,p)=>n+p.x,0)/4,y:f.points.reduce((n,p)=>n+p.y,0)/4});
function visibleFaces(q,id,location){return q.surfaces.filter(f=>f.id===id&&f.location===location&&[...q.surfaces].reverse().find(o=>contains(center(f),o.points))===f);}
let drags=0;
try{for(const width of [390,320]){
 const context=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:true});
 for(let view=0;view<4;view++)for(const id of ['B','C']){
  let m=create();if(id==='C')for(let i=0;i<3;i++)m=step(m,{type:'turn',id,axis:'X'});
  m=step(m,{type:'begin',id});m=step(m,{type:'move',pose:{x:0,y:0,z:id==='C'?1:0}});m=step(m,{type:'release'});m.session.state.view=view;
  // Overall view, last placement plane lower: picking C must retain its upper height.
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(raw=>localStorage.setItem('star-bridge-workshop-test',raw),encode(m));await page.goto(url);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);
  const get=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),cdp=await context.newCDPSession(page);
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{id:1,...p}]:[]});};
  const start=async(mode,p)=>{if(mode==='mouse'){await page.mouse.move(p.x,p.y);await page.mouse.down();}else await touch('touchStart',p);};
  const move=async(mode,p)=>{if(mode==='mouse')await page.mouse.move(p.x,p.y);else await touch('touchMove',p);};
  const end=async mode=>{if(mode==='mouse')await page.mouse.up();else await touch('touchEnd');};
  const q=await get(),faces=visibleFaces(q,id,'world');assert(faces.length>0,JSON.stringify({width,view,id,state:q.state,surfaces:q.surfaces.length}));
  for(const mode of ['mouse','touch'])for(const axis of ['X','Y','Z']){
   const f=faces.find(f=>f.axis===axis);if(!f)continue;const p=center(f);
   await start(mode,p);let held=await get();assert.equal(held.drag.id,id);assert.deepEqual(held.candidate.cell,q.state.poses[id],`${width} ${view} ${mode} ${id} ${axis}: pickup must not jump`);
   await move(mode,{x:p.x+12,y:p.y});await move(mode,p);held=await get();assert(held.candidate.valid);assert.deepEqual(held.candidate.cell,q.state.poses[id]);
   if(view===0&&axis==='Z'&&mode==='mouse')await page.screenshot({path:`/tmp/bridge-drag-fixed-${id}-${width}.png`});
   await end(mode);const dropped=await get();assert.equal(dropped.bounce,null);assert.deepEqual(dropped.state,q.state);assert.equal(dropped.undo,q.undo,'return to same spot is not a move');drags++;
  }
  if(id==='B'){
   const p=center(faces.at(-1)),a=project([0,0,0],q.grid,q.camera.view),b=project([1,0,0],q.grid,q.camera.view);
   await start('mouse',p);await move('mouse',{x:p.x+b.x-a.x,y:p.y+b.y-a.y});assert((await get()).candidate.valid);await end('mouse');assert.deepEqual((await get()).state.poses.B,{x:1,y:0,z:0});drags++;
  }
  await page.close();
 }
 // Start on an actual drawer face. Move that same physical point onto the board.
 // Destinations come from the visible voxel's face, not the implementation's grip.
 for(const mode of ['mouse','touch']){
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.addInitScript(()=>localStorage.removeItem('star-bridge-workshop-test'));await page.goto(url);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);
  const get=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),q=await get(),f=visibleFaces(q,'B','drawer').at(-1),p=center(f),grip=f.cell.map(n=>n+.5);grip['XYZ'.indexOf(f.axis)]=f.cell['XYZ'.indexOf(f.axis)]+(f.direction>0?1:0);const target=project(grip,q.grid,q.camera.view),cdp=await context.newCDPSession(page);
  if(mode==='mouse'){await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(target.x,target.y,{steps:12});}else{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...p}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...target}]});}
  assert((await get()).candidate.valid);assert.deepEqual((await get()).candidate.cell,{x:0,y:0,z:0});
  if(mode==='mouse')await page.mouse.up();else await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.deepEqual((await get()).state.poses.B,{x:0,y:0,z:0});assert.deepEqual((await get()).grid,q.grid,'drawer collapse must not move the construction');drags++;
  await page.close();
 }
 await context.close();
}
assert.deepEqual(errors,[]);console.log(`PASS ${drags} natural drags: top/side grip, drag back, one-cell translation in four views, upper piece while lower plane selected, drawer face-to-board pickup, mouse/touch at 390/320.`);
}finally{await browser.close();}
