import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const url=process.env.LAB_URL??'http://127.0.0.1:8769/demo/producer-lab/';
const out=path.resolve('docs/game-design/product/brainstorm/figures/producer-lab');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),errors=[],report=[];
try{
  for(const [width,height] of [[390,844],[320,568],[1000,720]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width===320,deviceScaleFactor:1});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    // Animation clock under test: all screenshots are actual Canvas frames.
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>1;});
    await page.goto(url);await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).assets).every(Boolean));
    await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>advanceTime(0));
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const advance=ms=>page.evaluate(ms=>advanceTime(ms),ms);
    const tap=id=>page.locator('#'+id+'-btn').click();
    const shot=name=>page.screenshot({path:path.join(out,`${width}-${name}.png`)});
    const at=async(x,y)=>{const r=await page.locator('canvas').boundingBox();return{x:r.x+x*r.width/420,y:r.y+y*r.height/820};};
    const touch=width===320?await context.newCDPSession(page):null;
    async function drag(id,poseOrPoint){
      const s=await read(),v=s.pieces.find(p=>p.id===id),cell=v.cells[0];
      const start=await at(v.x+(cell[0]+.5)*v.u,v.y+(cell[1]+.5)*v.u);
      const end=poseOrPoint.r===undefined?await at(poseOrPoint.x,poseOrPoint.y):await at(s.board.x+(poseOrPoint.x+cell[0]+.5)*s.board.u,s.board.y+(poseOrPoint.y+cell[1]+.5)*s.board.u);
      if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:end.x,y:end.y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
      else{await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:8});await page.mouse.up();}
      await advance(500);
    }
    const initial=(await read()).placements;
    const layout=await page.locator('.control').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{id:n.id,x:r.x,y:r.y,w:r.width,h:r.height};}));
    for(const b of layout){assert(b.x>=0&&b.x+b.w<=width+.5);assert(b.y>=0&&b.y+b.h<=height+.5,`${width}: ${b.id} below viewport`);assert(b.h>=44-.1);}
    await shot('start');
    await tap('left');await advance(400);await shot('turning');await advance(500);
    assert.deepEqual((await read()).matched,['coral']);assert.equal((await read()).complete,false);await shot('one-seat');
    await page.locator('#before-btn').focus();await page.keyboard.down('Space');assert((await read()).comparison);await page.keyboard.up('Space');assert(!(await read()).comparison);
    await tap('undo');assert.deepEqual((await read()).placements,initial);
    await drag('violet',{x:1,y:0,r:0});assert.deepEqual((await read()).placements,initial,'occupied destination does not corrupt state');
    await drag('coral',{x:2,y:1,r:0});const crossing=(await read()).placements;
    await tap('left');assert.deepEqual((await read()).placements,crossing);assert.match((await read()).message,/跨/);await tap('undo');
    await drag('violet',{x:0,y:1,r:0});assert.deepEqual((await read()).placements.violet,{x:0,y:1,r:0});await shot('shared-cabin');
    await tap('left');await advance(900);
    await drag('violet',{x:3,y:0,r:1});assert((await read()).complete);await shot('complete');
    await tap('undo');assert(!(await read()).complete);await advance(0);
    await drag('violet',{x:260,y:610});assert.equal((await read()).placements.violet,undefined);assert.equal((await read()).rotations.violet,1);
    await drag('violet',{x:3,y:0,r:1});assert((await read()).complete);
    const saved=(await read()).placements;
    await tap('watch');await advance(1500);await tap('watch');assert.equal((await read()).demo.playing,false);
    await advance(6000);assert.equal((await read()).demo.step,0,'paused demonstration stays paused');
    for(let n=0;n<5;n++){await tap('next');await advance(1000);}
    assert((await read()).complete);assert.equal((await read()).demo.step,5);
    await tap('reset');assert.equal((await read()).mode,'play');assert.deepEqual((await read()).placements,saved,'returning from demonstration restores the player arrangement');
    await tap('reset');assert.deepEqual((await read()).placements,initial);
    await tap('watch');await advance(13000);assert((await read()).complete,'automatic replay reaches complete');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[],'no real save reads/writes');
    report.push({width,height,inputs:touch?'touch drag + controls':'mouse drag + controls',checks:'solution, invalid drop, seam block, undo, bag, comparison, replay/pause/restore, full viewport'});
    await context.close();
  }
}finally{await browser.close();}
assert.deepEqual(errors,[]);console.log(JSON.stringify({report,errors},null,2));
