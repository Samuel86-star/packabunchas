import {waitForResources} from './resource-ready.mjs';
// Direct built-runtime adapter inventory (historical journal home, not game.js dock boot).
// Real Canvas and isolated saves; no modification of player progress.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
const out=process.env.ART_OUTPUT??'/tmp/packabunchas-art-final';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();const report=[];const errors=[];
try{for(const [width,height] of [[390,844],[320,568]]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;for(let id=1;id<=60;id++)save.cleared[id]=true;
 await page.addInitScript(save=>localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save)),save);
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:8767')+'/spikes/wechat-minigame/tests/browser-harness.html');
 await waitForResources(page);
 const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 const tap=async id=>{if(id.startsWith('level-')){for(let n=0;n<24;n++){const state=await read();if(state.buttons.some(b=>b.id===id))break;const target=state.route.points.find(p=>p.l.id===Number(id.slice(6)));await tap(target.y<state.route.top+22?'route-up':'route-down');}}await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);const pt=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(pt.x,pt.y);await waitForResources(page);await page.evaluate(()=>advanceTime(350));await waitForResources(page);};
  const browseChapter=async id=>{let current=(await read()).journey.chapterId;while(current!==id){current+=Math.sign(id-current);await tap('chapter-'+current);}};
 const shot=async name=>{await page.evaluate(()=>advanceTime(1000));await waitForResources(page);await page.screenshot({path:`${out}/${width}-${name}.png`});const s=await read();report.push({width,height,name,mode:s.mode,modal:s.modal,buttons:s.buttons.map(b=>b.id)});};
 await shot('home');await tap('menu');await shot('settings-home');await tap('modal-dismiss');
 await tap('home-route');await browseChapter(1);await shot('route-1');await tap('level-4');await shot('play-4');await tap('hint');await shot('hint-4');await tap('hint-collapse');
 await tap('menu');await shot('settings-play');await tap('modal-rules');await shot('rules');await tap('teaching-collapse');await tap('menu');await tap('modal-restart-confirm');await shot('restart');await tap('modal-0');await tap('modal-resume');await tap('back');await tap('page-home');
 await tap('home-route');await browseChapter(5);await shot('route-5');await tap('level-48');await shot('play-48');await tap('hint');await shot('hint-48');await tap('back');await tap('page-home');
 await tap('home-route');await browseChapter(6);await shot('route-6');await tap('level-52');await tap('hint');await shot('hint-52');await tap('back');await tap('page-home');
 await tap('home-album');await shot('album-1');for(const id of [1,2,3]){await tap('album-card-'+id);await shot('postcard-'+id);await tap('scene-back');}await tap('album-next');await shot('album-2');for(const id of [4,5,6]){await tap('album-card-'+id);await shot('postcard-'+id);await tap('scene-back');}await tap('page-home');
 await tap('home-friends');
 while(!(await read()).buttons.find(b=>b.id==='friend-prev').disabled)await tap('friend-prev');
 for(let i=0;i<catalog.friends.length;i++){
  const level=(await read()).journey.selectedFriendLevel;
  await shot(level===4?'friends':'friends-'+level);
  if(level===16){await tap('memory-16');await shot('arrival');await tap('journey-next');}
  if(i<catalog.friends.length-1)await tap('friend-next');
 }

 await context.close();}
}finally{await fs.writeFile(out+'/report.json',JSON.stringify({report,errors},null,2));await browser.close();}
if(errors.length)throw new Error(errors.join('\n'));
console.log(JSON.stringify({screens:report.length,errors,out}));
