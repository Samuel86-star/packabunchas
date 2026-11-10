import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newAttempt} from '../core.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY as key,PACKING_RULES_VERSION} from '../packing-storage.js';
import {freshSave} from '../storage.js';
import {waitForResources} from './resource-ready.mjs';
import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';

const root=new URL('../../',import.meta.url),native=new URL('spikes/wechat-minigame/',root);
const output=await runtimeCaptureDirectory('packing-bc');
execFileSync(process.execPath,['build.mjs'],{cwd:fileURLToPath(native),stdio:'inherit'});
const mime={html:'text/html',js:'text/javascript',png:'image/png',jpg:'image/jpeg'};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    const file=new URL('.'+path,root);
    assert(file.href.startsWith(native.href));
    res.setHeader('Content-Type',mime[path.split('.').at(-1)]??'application/octet-stream');
    res.end(await fs.readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const url=`http://127.0.0.1:${server.address().port}/spikes/wechat-minigame/tests/browser-harness.html`;
let browser;
const report={host:'built WeChat Canvas on Chromium',scenarios:[],images:[],build:{}},errors=[];
const edge=[{axis:'y',value:2,from:6,to:7}];
try{
  browser=await chromium.launch({headless:true});
  for(const [width,height] of [[320,568],[390,844]]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await context.addInitScript(({key})=>{
      const set=Storage.prototype.setItem;
      const schedule=window.setTimeout.bind(window);
      window.setTimeout=(fn,ms,...args)=>schedule(fn,window.slowSaveTask&&ms===0?1500:ms,...args);
      window.registrationAttempts=0;window.registeredWrites=[];
      Storage.prototype.setItem=function(k,value){
        if(k===key){
          const data=JSON.parse(value),result=data.pendingResult;
          if(window.blockSwitchTo===data.current?.levelId)throw Error('Injected replacement write failure');
          if(result?.completionId){
            window.registrationAttempts++;
            if(window.blockRegistration)throw Error('Injected registration failure');
            window.registeredWrites.push(result.completionId);
          }
        }
        return set.call(this,k,value);
      };
    },{key});
    let page;
    const open=async()=>{
      page=await context.newPage();
      page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(url);await waitForResources(page);
    };
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const paint=async(ms=0)=>{await page.evaluate(ms=>advanceTime(ms),ms);await waitForResources(page);};
    const disk=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    const point=async({x,y})=>page.evaluate(({x,y})=>{
      const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};
    },{x,y});
    const control=async id=>{
      const b=(await read()).buttons.find(button=>button.id===id);
      assert(b,`Missing ${id}`);
      return {...await point({x:b.x+b.w/2,y:b.y+b.h/2}),disabled:b.disabled};
    };
    const tap=async id=>{const p=await control(id);assert(!p.disabled,id);await page.touchscreen.tap(p.x,p.y);await paint();};
    const shot=async name=>{
      const file=`${width}-${name}.png`;
      await page.screenshot({path:fileURLToPath(new URL(file,output))});
      report.images.push(file);
    };
    const seed=async(id,{replay=false}={})=>{
      const save=freshSave(catalog);
      save.current=newAttempt(catalog.levels[id-1]);
      for(let n=1;n<id;n++)save.cleared[n]=true;
      if(replay)save.cleared[id]=true;
      save.sound=false;save.music=false;save.reducedMotion=true;
      save.packing={rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:{[id]:true},slowIndependent:{}};
      await page.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save});
      await page.reload();await waitForResources(page);await tap('home-continue');
      assert.equal((await read()).level.id,id);
    };
    const touchDrag=async(id,pose,during=async()=>{})=>{
      const s=await read(),p=s.pieces.find(p=>p.id===id),b=s.level.geometry,[cx,cy]=p.cells[0];
      const from=await point({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
      const to=await point({x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.75)*b.u});
      const cdp=await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
      for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:from.x+(to.x-from.x)*i/8,y:from.y+(to.y-from.y)*i/8,
      }]});
      await page.waitForFunction(({x,y})=>{
        const {drag,level:{geometry:b}}=JSON.parse(render_game_to_text());
        return drag&&Math.abs((drag.x-b.x)/b.u-x)<.15&&Math.abs((drag.y-b.y)/b.u-y)<.15;
      },pose,{timeout:3000});
      await paint();await during();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await cdp.detach();await paint();
    };
    const crash=async()=>{
      const session=await context.newCDPSession(page);
      const event=page.waitForEvent('crash');
      session.send('Page.crash').catch(()=>{});
      await event;await page.close();
    };

    await open();await seed(39);await tap('hold-0');await tap('turn-1');await paint(600);
    const before=await read(),pose={x:5,y:1,r:3};
    if(width===320){
      const {board,ship,layout,controls}=before.packingMetrics;
      assert.equal(board.cell,33);assert.equal(board.w,231);assert.equal(board.h,99);
      assert(ship.x>0&&ship.x+ship.w<width&&ship.y+ship.h<=layout.note.y);
      const cabinControls=controls.filter(c=>/^(turn-|hold-)/.test(c.id));
      assert.equal(cabinControls.length,4);
      for(const c of cabinControls)assert(c.w>=44&&c.h>=44&&c.y+c.h<=board.y-8+1e-8);
    }
    await touchDrag('D',pose,async()=>{
      const held=await read();
      assert.deepEqual(held.preview.pose,pose,JSON.stringify({drag:held.drag,board:held.level.geometry,preview:held.preview}));assert(held.preview.valid);
      assert.deepEqual(held.preview.feedback.boundaries,edge);
      assert(held.packingMetrics.texts.some(t=>!t.overflow&&t.lines.join('').includes('可登船')));
      assert.equal(held.pieces.filter(p=>p.placed).length,4);
      assert.equal(held.undoCount,before.undoCount);
      assert.deepEqual(held.level.geometry,before.level.geometry);
      await shot('p39-before-release');
    });
    const placed=await read();
    assert.deepEqual(placed.pieces.find(p=>p.id==='D').placed,pose);
    const turn=await control('turn-1');
    await page.touchscreen.tap(turn.x,turn.y);await paint();
    const blocked=await read();
    assert.match(blocked.notice,/船舱未转/);assert.equal(blocked.undoCount,placed.undoCount);
    assert.deepEqual(blocked.level.geometry,before.level.geometry);
    assert.deepEqual(blocked.pieces.map(p=>p.placed),placed.pieces.map(p=>p.placed));
    await shot('p39-blocked');

    await seed(1);await page.evaluate(()=>{window.blockRegistration=true;});
    await touchDrag('A',{x:0,y:0});await touchDrag('B',{x:0,y:1});
    let pending=await read(),persisted=await disk();
    const id=persisted.packing.pendingCompletion,board=pending.pieces.map(p=>p.placed);
    assert(id&&board.every(Boolean));assert.equal(persisted.cleared[1],undefined);
    assert.equal(pending.packing.completion.checkpointSaved,true);
    assert.equal((await control('menu')).disabled,true);
    assert.equal(pending.packingMetrics.controls.find(c=>c.id==='retry-save').y,pending.packingMetrics.layout.primary.y);
    await shot('p01-pending');await crash();await open();
    assert.equal((await read()).mode,'home');
    assert.match((await read()).buttons.find(b=>b.id==='home-continue').label,/继续保存本次成果/);
    assert.equal((await disk()).packing.pendingCompletion,id);
    await shot('p01-cold-home');
    await page.evaluate(()=>{window.blockRegistration=true;window.slowSaveTask=true;});
    await tap('home-continue');
    pending=await read();
    assert.equal(pending.packing.completion.checkpointSaved,true);
    assert.equal(pending.packing.completion.failed,false);
    assert.equal((await control('retry-save')).disabled,true);
    assert.deepEqual(pending.pieces.map(p=>p.placed),board);
    await shot('p01-resuming');
    await page.waitForFunction(()=>window.registrationAttempts>0);
    await paint();pending=await read();
    assert.equal(pending.mode,'play');assert(pending.packing.completion.failed);
    assert.deepEqual(pending.pieces.map(p=>p.placed),board);
    await shot('p01-restored');
    await tap('retry-save');await tap('retry-save');
    assert.equal((await disk()).packing.pendingCompletion,id);
    assert.equal((await disk()).cleared[1],undefined);
    await page.evaluate(()=>{window.blockRegistration=false;window.slowSaveTask=false;});
    const retry=await control('retry-save');
    assert(!retry.disabled);
    await context.setOffline(true);
    await page.touchscreen.tap(retry.x,retry.y);
    await page.waitForFunction(()=>JSON.parse(render_game_to_text()).progress.cleared.includes(1));
    persisted=await disk();
    assert.equal(persisted.pendingResult.completionId,id);assert.equal(persisted.cleared[1],true);
    assert.deepEqual(await page.evaluate(()=>window.registeredWrites),[id]);
    assert.equal((await read()).mode,'launch');
    await context.setOffline(false);
    await crash();await open();
    await tap('home-continue');
    assert.equal((await read()).mode,'chapter');
    assert.deepEqual((await read()).progress.cleared,[1]);
    assert.equal((await disk()).current.levelId,2);
    assert.deepEqual(await page.evaluate(()=>window.registeredWrites),[]);

    // Replaying P01 keeps P02 unlocked while the new P01 result is still pending.
    await seed(1,{replay:true});
    await page.evaluate(()=>{window.blockRegistration=true;});
    await touchDrag('A',{x:0,y:0});await touchDrag('B',{x:0,y:1});
    const original=await disk();
    assert(original.packing.pendingCompletion);
    await tap('back');await tap('modal-save-leave');await tap('home-route');await tap('level-2');
    const dialog=await read();
    assert.equal(dialog.modal,'packing-switch');
    assert.deepEqual(dialog.packing.switch,{from:1,target:2,failed:false});
    const [cancel,confirm]=dialog.buttons.filter(b=>b.id.startsWith('modal-packing-switch-'));
    const scale=await page.evaluate(()=>wechatViewport().scale);
    assert(Math.min(cancel.h,confirm.h)*scale>=44-1e-8);
    assert((confirm.y-cancel.y-cancel.h)*scale>=8-1e-8);
    await shot('p01-switch-confirm');
    await tap('modal-packing-switch-cancel');
    assert.equal((await read()).mode,'chapter');assert.equal((await read()).modal,null);
    assert.deepEqual(await disk(),original);
    await tap('level-2');
    await page.evaluate(()=>{window.blockSwitchTo=2;});
    await tap('modal-packing-switch-confirm');
    assert((await read()).packing.switch.failed);
    assert.deepEqual(await disk(),original);
    await shot('p01-switch-failed');
    await crash();await open();
    assert.equal((await read()).mode,'home');assert.equal((await read()).level.id,1);
    assert.equal((await read()).undoCount,original.current.history.length);
    assert((await read()).pieces.every(p=>p.placed));
    assert.deepEqual(await disk(),original);

    await tap('home-route');await tap('level-2');await tap('modal-packing-switch-confirm');
    const replacement=await disk();
    assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,2);
    assert.equal(replacement.current.levelId,2);assert.equal(replacement.current.history.length,0);
    assert(replacement.packing.writeRevision>original.packing.writeRevision);
    assert.equal(replacement.packing.pendingCompletion,undefined);assert.equal(replacement.pendingResult,null);
    assert.deepEqual(replacement.cleared,original.cleared);
    await crash();await open();await tap('home-continue');
    assert.equal((await read()).level.id,2);assert.equal((await read()).undoCount,0);
    await shot('p02-after-switch');
    report.scenarios.push({width,height,cell:before.packingMetrics.board.cell,
      p39:{edge,historyPreserved:true},p01:{rendererCrashes:2,repeatedFailedRetries:2,registeredWrites:1,registeredOffline:true},
      switch:{cancelPreserved:true,failedWriteRecovered:true,confirmedWriteRecovered:true,clearedPreserved:true}});
    await context.close();
  }
  assert.deepEqual(errors,[]);
  for(const file of ['controller','packing-storage','packing-view','packing-draw','journal-home','journal-ui']){
    report.build[file]=createHash('sha256').update(await fs.readFile(new URL(`dist/${file}.js`,native))).digest('hex');
  }
  await fs.writeFile(new URL('verification.json',output),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.scenarios));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
