// Browser and built WeChat Canvas navigation regression. This is not a device run.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';

const base=process.env.GAME_URL??'http://127.0.0.1:8767';
const browser=await chromium.launch(),errors=[],results=[];

function formalSave(){
  const save=freshSave(catalog);
  save.sound=false;save.reducedMotion=true;
  for(let id=1;id<5;id++)save.cleared[id]=save.independent[id]=true;
  save.current=newAttempt(catalog.levels[4]);
  move(catalog.levels[4],save.current,'A',catalog.levels[4].solution.A);
  return save;
}

try{
  for(const [host,width,height] of [['web',320,568],['wechat',320,480],['wechat',390,844]]){
    const native=host==='wechat',tag=`${host}-${width}x${height}`,key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(`${tag}: ${error}`));
    page.on('console',message=>{if(message.type()==='error')errors.push(`${tag}: ${message.text()}`);});
    const save=formalSave();
    await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save});
    await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
    await page.waitForFunction(()=>!!window.render_game_to_text);
    await page.evaluate(()=>advanceTime(3000));
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const stored=()=>page.evaluate(key=>localStorage.getItem(key),key);
    const tap=async id=>{
      try{await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(button=>button.id===id&&!button.disabled),id,{timeout:5000});}
      catch(error){const state=await read();throw new Error(`${tag}: ${id} unavailable in ${state.mode}; buttons=${state.buttons.map(button=>button.id).join(',')}`,{cause:error});}
      if(native){
        const point=await page.evaluate(id=>{const button=JSON.parse(render_game_to_text()).buttons.find(item=>item.id===id),viewport=wechatViewport();return {x:viewport.offsetX+(button.x+button.w/2)*viewport.scale,y:viewport.offsetY+(button.y+button.h/2)*viewport.scale};},id);
        await page.touchscreen.tap(point.x,point.y);
      }else await page.locator(`[data-control="${id}"]`).tap();
      await page.evaluate(()=>advanceTime(1));
    };
    const assertTopNavigation=async mode=>{
      const state=await read();assert.equal(state.mode,mode);
      const home=state.buttons.find(button=>button.id==='page-home'),menu=state.buttons.find(button=>button.id==='menu');
      assert(home&&menu,`${tag} ${mode} exposes home and menu`);assert.match(home.label,/首页/);
      const overlaps=Math.min(home.x+home.w,menu.x+menu.w)>Math.max(home.x,menu.x)&&Math.min(home.y+home.h,menu.y+menu.h)>Math.max(home.y,menu.y);
      assert.equal(overlaps,false,`${tag} ${mode} top controls do not overlap`);
      if(native){
        const viewport=await page.evaluate(()=>wechatViewport());
        for(const control of [home,menu]){
          const top=viewport.offsetY+control.y*viewport.scale,bottom=top+control.h*viewport.scale;
          assert(top>=viewport.navigation.top-.01&&bottom<=viewport.insetTop+.01,`${tag} ${mode} top control stays in the WeChat navigation row`);
        }
      }
    };

    await tap('home-continue');assert.equal((await read()).mode,'play');assert.equal((await read()).buttons.some(button=>button.id==='sample-route'),false);
    const before=await stored();
    await tap('menu');await tap('modal-chapter');await assertTopNavigation('chapter');
    assert.equal((await read()).buttons.some(button=>button.id==='all-stars'),false);
    await tap('menu');await tap('modal-galaxy');assert.equal((await read()).mode,'galaxy');
    await tap('galaxy-return');assert.equal((await read()).mode,'chapter');

    await tap('friends');await assertTopNavigation('friends');await tap('return');assert.equal((await read()).mode,'chapter');
    await tap('page-home');assert.equal((await read()).mode,'home');
    await tap('home-friends');await assertTopNavigation('friends');await tap('page-home');assert.equal((await read()).mode,'home');
    await tap('home-album');await assertTopNavigation('album');await tap('album-return');assert.equal((await read()).mode,'home');
    await tap('home-album');await tap('page-home');assert.equal((await read()).mode,'home');
    assert.equal(await stored(),before,`${tag} browsing and home navigation preserve formal save`);

    await tap('home-galaxy');await tap('star-6');await tap('menu');await tap('modal-galaxy');await tap('preview-route');await tap('level-60');
    assert.equal((await read()).previewing,true);assert.match((await read()).buttons.find(button=>button.id==='sample-route').label,/试玩/);
    await tap('menu');await tap('modal-home');
    const restored=await read();assert.equal(restored.mode,'home');assert.equal(restored.previewing,false);assert.equal(restored.level.id,5);assert.equal(restored.undoCount,1);
    assert.deepEqual(restored.pieces.find(piece=>piece.id==='A').placed,catalog.levels[4].solution.A);
    assert.equal(await stored(),before,`${tag} preview home restores formal save`);
    results.push({host,width,height,passed:true});await context.close();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,results,errors},null,2));
}finally{await browser.close();}
