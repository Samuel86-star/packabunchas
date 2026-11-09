import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt,orient} from '../core.js';
import {freshSave} from '../storage.js';

// Exercise the built WeChat input adapter and real Canvas, with isolated saves.
const out=process.env.RELAY_SMALL_OUT??'/tmp/relay-native-small',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767';
const browser=await chromium.launch({headless:true}),checks=[],errors=[],occlusions=[];
await fs.mkdir(out,{recursive:true});
const sizes=process.env.SMALL_QUICK?[[320,480]]:[[320,480],[320,568],[375,667],[390,844]];
const ids=(process.env.LEVEL_IDS??'41,42,43,44,45,46,47,48,49,50').split(',').map(Number);
try{
 for(const [width,height]of sizes)for(const id of ids){
  const level=catalog.levels.find(l=>l.id===id),save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;save.reducedMotion=false;
  for(let k=1;k<id;k++)save.cleared[k]=true;
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage(),cdp=await context.newCDPSession(page),tag=`${width}x${height}-L${id}`;
  await page.addInitScript(save=>{
   localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
   const proto=CanvasRenderingContext2D.prototype,clear=proto.clearRect,text=proto.fillText,image=proto.drawImage;
   window.paint=[];
   proto.clearRect=function(...args){window.paint=[];return clear.apply(this,args);};
   function bounds(c,x,y,w,h){const m=c.getTransform(),d=devicePixelRatio,pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([x,y])=>({x:(m.a*x+m.c*y+m.e)/d,y:(m.b*x+m.d*y+m.f)/d}));return {x:Math.min(...pts.map(p=>p.x)),y:Math.min(...pts.map(p=>p.y)),right:Math.max(...pts.map(p=>p.x)),bottom:Math.max(...pts.map(p=>p.y))};}
   proto.fillText=function(s,x,y,...args){const m=this.measureText(s),w=m.width,left=this.textAlign==='center'?x-w/2:this.textAlign==='right'?x-w:x;window.paint.push({kind:'text',text:s,...bounds(this,left,y-m.actualBoundingBoxAscent,w,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)});return text.call(this,s,x,y,...args);};
   proto.drawImage=function(img,...args){const a=args.length===8?args.slice(4):args.length===4?args:[...args,img.width,img.height];window.paint.push({kind:'image',src:img.src??'',...bounds(this,...a)});return image.call(this,img,...args);};
  },save);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready'&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));
  const vp=await page.evaluate(()=>wechatViewport()),read=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),paint=()=>page.evaluate(()=>window.paint);
  const screen=p=>({x:vp.offsetX+p.x*vp.scale,y:vp.offsetY+p.y*vp.scale});
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...screen(p),id:1}]:[]});await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  const press=async name=>{await waitForResources(page);const b=(await read()).buttons.find(b=>b.id===name);assert(b&&!b.disabled,`${tag} ${name}`);const p=screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  const shot=async name=>{if(height===480||[48,50].includes(id))await page.screenshot({path:`${out}/${tag}-${name}.png`});};
  const inspectMirror=async(name,finger)=>{
   const ink=await paint(),index=ink.findIndex(p=>p.kind==='text'&&p.y>vp.offsetY+30&&p.bottom<vp.offsetY+58),note=ink[index];assert(note,`${tag} drag mirror`);
   assert(note.y>=vp.insetTop&&note.right<=width&&note.x>=0,`${tag} safe mirror`);
   if(finger)assert(note.bottom+4<screen(finger).y-22,`${tag} mirror clears 56x76 finger`);
   const cover=ink.slice(index+1).filter(p=>p.kind==='image'&&/crew-family|crew-l-sample/.test(p.src)&&p.x<note.right&&p.right>note.x&&p.y<note.bottom&&p.bottom>note.y);
   if(cover.length){occlusions.push({tag,name,note,cover});await shot(name+'-occluded');}
  };
  await press('home-continue');const initial=await read(),b=initial.level.geometry,t=initial.tray.interior;
  assert.equal(initial.level.id,id);assert(b.u*vp.scale>=29,`${tag} board cells`);
  for(const p of initial.pieces.filter(p=>!p.placed&&!p.locked)){assert(p.view.x>=t.x&&p.view.x+p.view.w<=t.x+t.w+.01);assert(p.view.y>=t.y&&p.view.y+p.view.h<=t.y+t.h+.01);assert(p.view.u*vp.scale>=16);}
  for(const name of ['undo','rotate','hint']){const key=initial.buttons.find(b=>b.id===name);assert(key.h*vp.scale>=43.9);assert(screen({x:key.x,y:key.y+key.h}).y<=height-vp.insetBottom);assert(key.y>=t.y+t.h);}
  // Hint contours and numbered badges must leave both corner icons readable.
  const turnIconPixels=side=>page.evaluate(({x,y})=>{
   const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),d=devicePixelRatio,r=Math.round(11*d),cx=Math.round(x*d),cy=Math.round(y*d),data=c.getImageData(cx-r,cy-r,r*2,r*2).data,out=[];
   for(let yy=0;yy<r*2;yy++)for(let xx=0;xx<r*2;xx++)if((xx-r)**2+(yy-r)**2<r*r){const i=(yy*r*2+xx)*4;out.push(...data.slice(i,i+3));}return out;
  },screen({x:b.x+(side?b.w:0),y:b.y}));
  await shot('start');const steps=[];let stressed=false;
  for(let n=0;n<30&&(await read()).mode==='play';n++){
   const idleIcons=await Promise.all([0,1].map(turnIconPixels));
   await press('hint');const state=await read(),h=state.hint;assert.equal(h?.status,'ready');
   assert(!(await paint()).some(p=>p.kind==='text'&&/^✓ (已换到|第1位|两位重型)/.test(p.text)),'old landing message yields');
   await shot(`${n}-hint`);
   for(const side of [0,1])assert.deepEqual(await turnIconPixels(side),idleIcons[side],`${tag} step ${n}: hint must clear ${side?'right':'left'} rotation icon`);
   if(h.button){await press(h.button);await page.evaluate(()=>advanceTime(600));}
   else{
    const p=state.pieces.find(p=>p.id===h.id),[cx,cy]=[...p.cells].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0],from={x:p.view.x+(cx+.7)*p.view.u,y:p.view.y+(cy+.7)*p.view.u};
    const targetCells=h.type==='place'?orient(level.pieces.find(q=>q.id===p.id).cells,h.pose.r):p.cells,[tx,ty]=[...targetCells].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0];
    const to=h.type==='place'?{x:b.x+(h.pose.x+tx+.7)*b.u,y:b.y+(h.pose.y+ty+.7)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2};
    if(p.heavy&&!stressed){
     // Grab its lower/end cell and sweep too high, then cancel and retry.
     await touch('touchStart',from);await touch('touchMove',{x:195,y:60/vp.scale});assert((await read()).drag);await inspectMirror(`${n}-overshoot`);await shot(`${n}-overshoot`);await touch('touchCancel');assert.deepEqual((await read()).hint,h);assert.deepEqual((await read()).pieces,state.pieces);stressed=true;
     const other=state.pieces.find(q=>q.heavy&&q.id!==p.id);
     if(other){const [x,y]=other.cells[0],start={x:other.view.x+(x+.5)*other.view.u,y:other.view.y+(y+.5)*other.view.u};await touch('touchStart',start);await touch('touchMove',{x:start.x+20,y:start.y+15});assert((await paint()).some(p=>p.text==='这一步要拖动①伙伴'));await touch('touchCancel');}
    }
    await touch('touchStart',from);
    for(let k=1;k<=6;k++)await touch('touchMove',{x:from.x+(to.x-from.x)*k/6,y:from.y+(to.y-from.y)*k/6});
    assert.equal((await read()).drag?.id,p.id);await inspectMirror(`${n}-ready`,to);
    if(h.type==='place'){assert.deepEqual((await read()).preview?.pose,h.pose);assert((await paint()).some(p=>p.text==='✓ 已对齐，松手放下'));}
    if(p.heavy){
     await page.evaluate(p=>{const el=document.createElement('div');el.id='finger';el.style.cssText=`position:fixed;pointer-events:none;left:${p.x-28}px;top:${p.y-22}px;width:56px;height:76px;border-radius:28px;background:#404b50e8;color:white;font:10px sans-serif;text-align:center;padding-top:30px;box-sizing:border-box`;el.textContent='模拟手指';document.body.append(el);},screen(to));
     await shot(`${n}-finger`);await page.locator('#finger').evaluate(el=>el.remove());
    }
    await touch('touchEnd');const after=await read();assert.deepEqual(after.pieces.find(q=>q.id===p.id).placed,h.type==='place'?h.pose:null);assert.equal(after.hint,null);
    if(after.landing?.milestone)await shot(`${n}-landed`);
   }
   steps.push({type:h.type,id:h.id,button:h.button});
  }
  assert.equal((await read()).mode,'launch');checks.push({width,height,id,viewport:vp,boardCell:b.u*vp.scale,steps});console.log('passed',tag,steps.length);await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(occlusions,[],'dragged companions must not paint over the primary cue');
}finally{await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:checks.length===sizes.length*ids.length&&!errors.length&&!occlusions.length,checks,errors,occlusions},null,2));await browser.close();}
