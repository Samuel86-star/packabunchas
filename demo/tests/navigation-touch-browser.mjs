import {waitForResources} from './resource-ready.mjs';
// Real built Canvas rendering and touch checks, with explicit system-capsule fixtures.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
const output=process.env.NAV_OUTPUT??'/tmp/packabunchas-navigation-touch';await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch(),errors=[],results=[];
const devices=[[320,480,20,24,224,0],[320,568,20,24,224,0],[360,640,24,28,264,0],[375,667,20,26,279,0],[390,844,47,51,294,34],[320,480,20,24,154,0],[320,568,20,24,140,0]];
try{for(const [width,height,status,top,left,bottom] of devices){
 const tag=`${width}-${height}-${left}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(`${tag}: ${e}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
 const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;
 const device={windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,statusBarHeight:status,safeArea:{top:status,left:0,right:width,bottom:height-bottom}},menuButton:{top,bottom:top+32,left,right:width-8,height:32,width:width-8-left}};
 await page.addInitScript(({device,save})=>{
  window.__wechatTestDevice=device;localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
  const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,clear=proto.clearRect;
  proto.clearRect=function(...args){window.__paintText=[];return clear.apply(this,args);};
  proto.fillText=function(label,x,y,...args){
   const m=this.measureText(label),t=this.getTransform(),ratio=device.windowInfo.pixelRatio;
   const dx=this.textAlign==='center'?-m.width/2:this.textAlign==='right'?-m.width:0;
   (window.__paintText??=[]).push({label,font:this.font,fontPx:parseFloat(this.font.match(/([\d.]+)px/)[1])*t.a/ratio,cx:(t.a*(x+dx+m.width/2)+t.e)/ratio,cy:(t.d*(y+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2)+t.f)/ratio});
   return fill.call(this,label,x,y,...args);
  };
 },{device,save});
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:8769')+'/spikes/wechat-minigame/tests/browser-harness.html');
 await waitForResources(page);
 // Test-only system chrome: visibly mark the real exclusion rectangle and consume taps.
 await page.evaluate(({left,top,width})=>{const capsule=document.createElement('div');capsule.textContent='••• │ ◉';capsule.id='test-system-capsule';Object.assign(capsule.style,{position:'fixed',left:left+'px',top:top+'px',width:width+'px',height:'32px',border:'1px solid #8aa7ad',borderRadius:'18px',background:'#052332',color:'white',font:'bold 16px/30px sans-serif',textAlign:'center',boxSizing:'border-box'});document.body.append(capsule);},{left,top,width:width-8-left});
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 const rect=async id=>page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();return {x:v.offsetX+b.x*v.scale,y:v.offsetY+b.y*v.scale,w:b.w*v.scale,h:b.h*v.scale,s:v.scale};},id);
 const tap=async(id,fx=.5,fy=.5)=>{await waitForResources(page);const b=await rect(id);await page.touchscreen.tap(b.x+Math.max(1,Math.min(b.w-1,b.w*fx)),b.y+Math.max(1,Math.min(b.h-1,b.h*fy)));await waitForResources(page);await page.evaluate(()=>advanceTime(1));};
 const shot=async name=>{await page.evaluate(()=>advanceTime(400));await waitForResources(page);await page.screenshot({path:`${output}/${tag}-${name}.png`});};
 const aligned=async(id,label,{home=false,toggle=false}={})=>{
  const b=await rect(id),text=await page.evaluate(label=>window.__paintText.findLast(t=>t.label===label),label);assert(text,`${tag} painted ${label}`);
  assert(text.fontPx>=13.9,`${tag} ${label} legible font ${text.fontPx}`);
  const cy=home?await page.evaluate(()=>wechatViewport().navigation.center):b.y+b.h/2;
  if(toggle){const value=await page.evaluate(({top,bottom})=>window.__paintText.findLast(t=>['开启','关闭'].includes(t.label)&&t.cy>=top&&t.cy<=bottom),{top:b.y,bottom:b.y+b.h});assert(value,`${tag} setting state`);assert(Math.abs(value.cy-cy)<1,`${tag} state and preference share a centered row`);}
  assert(Math.abs(text.cy-cy)<1,`${tag} ${label} vertical centring ${text.cy} vs ${cy}`);
  if(!toggle){const iconWidth=Math.min(17.5,14.5*392/396),expected=b.x+b.w/2+(home?25:(iconWidth+3.5)*(text.fontPx/16))/2;assert(Math.abs(text.cx-expected)<1,`${tag} ${label} icon+text group centring`);}
 };
 await shot('home');await tap('menu');await aligned('modal-music','音乐',{toggle:true});await aligned('modal-sound','音效',{toggle:true});await aligned('modal-motion','减少动态效果',{toggle:true});await shot('settings-home');await tap('modal-dismiss',1,0);
 for(const [entry,mode] of [['home-route','chapter'],['home-friends','friends'],['home-album','album']]){
  await tap(entry);assert.equal((await state()).mode,mode);
  assert.equal(await page.evaluate(()=>window.__paintText.some(t=>t.label==='首页')),false,'home is an icon-only control');
  const home=await rect('page-home'),menu=await rect('menu');assert(home.h>=43.99&&menu.h>=43.99);assert(home.x-menu.x-menu.w>=11.99);
  assert(Math.abs(home.w-home.h)<.01&&Math.abs(home.w-menu.w)<.01,'home and settings share square touch geometry');
  for(const b of [home,menu])assert(b.x+b.w<=left-12+.01||b.y>=top+38-.01,`${tag} capsule exclusion`);
  await shot(mode);await tap('menu',0,1);assert.equal((await state()).modal,'menu');await shot(`settings-${mode}`);await tap('modal-dismiss',0,1);await tap('page-home',1,1);assert.equal((await state()).mode,'home');
 }
 await tap('home-continue');
 const nav=await Promise.all(['menu','rules','back'].map(rect));
 for(let i=0;i<nav.length;i++){
  const b=nav[i];assert(b.w>=43.99&&b.h>=43.99);
  assert(b.x+b.w<=left-12+.01||b.y>=top+38-.01,`${tag} all three play controls clear capsule`);
  if(i)assert(b.x-nav[i-1].x-nav[i-1].w>=11.99);
 }
 await shot('play');const before=await state();
 await tap('rules',1,1);assert.equal((await state()).modal,'rules');await shot('rules');
 await tap('modal-close');assert.deepEqual((await state()).pieces,before.pieces);
 await tap('back',0,1);assert.equal((await state()).mode,'chapter');
 await tap('page-home');await tap('home-continue');await tap('menu');
 assert(!(await state()).buttons.some(b=>['modal-home','modal-chapter'].includes(b.id)));
 for(const [id,label] of [['modal-restart-confirm','重玩本关']])await aligned(id,label);
 await shot('settings-play');await tap('modal-restart-confirm');assert.equal((await state()).modal,'restart-confirm');
 await shot('restart');await tap('modal-close');assert.deepEqual((await state()).pieces,before.pieces);
 await tap('menu');await tap('modal-resume',1,1);assert.equal((await state()).modal,null);
 results.push({tag,passed:true,device});await context.close();
}assert.deepEqual(errors,[]);await fs.writeFile(`${output}/report.json`,JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results:results.map(r=>r.tag),errors,passed:true},null,2));}finally{await browser.close();}
