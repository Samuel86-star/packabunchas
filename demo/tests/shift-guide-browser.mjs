import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {TRANSFER_CAMPAIGN as preview} from '../transfer-campaign.js';
import {PRODUCTION_CAMPAIGN as production} from '../production-campaign.js';
import {newAttempt,orient} from '../core.js';
import {freshSave} from '../storage.js';
const out=process.env.SHIFT_OUT??'/tmp/shift-guide',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767',browser=await chromium.launch({headless:true}),checks=[],errors=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const native of [true,false])for(const [width,height]of (native?[[320,480],[320,568],[375,667],[390,844]]:[[320,480],[390,844]]))for(const id of [52,53]){
  const catalog=native?production:preview,level=catalog.levels.find(l=>l.id===id),save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;save.reducedMotion=false;if(native)for(let i=1;i<id;i++)save.cleared[i]=true;
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage(),cdp=await context.newCDPSession(page),tag=`${native?'native':'web'}-${width}x${height}-L${id}`;
  await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));const p=CanvasRenderingContext2D.prototype,clear=p.clearRect,text=p.fillText,image=p.drawImage;
   window.ink=[];window.paint=[];
   const bounds=(c,x,y,w,h)=>{const m=c.getTransform(),d=devicePixelRatio,pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([x,y])=>({x:(m.a*x+m.c*y+m.e)/d,y:(m.b*x+m.d*y+m.f)/d}));return {x:Math.min(...pts.map(p=>p.x)),y:Math.min(...pts.map(p=>p.y)),right:Math.max(...pts.map(p=>p.x)),bottom:Math.max(...pts.map(p=>p.y))};};
   p.clearRect=function(...args){window.ink=[];window.paint=[];return clear.apply(this,args);};
   p.fillText=function(t,x,y,max){window.ink.push(t);const m=this.measureText(t),w=Math.min(m.width,max??Infinity),left=this.textAlign==='center'?x-w/2:this.textAlign==='right'?x-w:x;window.paint.push({kind:'text',text:t,...bounds(this,left,y-m.actualBoundingBoxAscent,w,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)});return text.call(this,t,x,y,...(max===undefined?[]:[max]));};
   p.drawImage=function(img,...args){const a=args.length===8?args.slice(4):args.length===4?args:[...args,img.width,img.height];window.paint.push({kind:'image',src:img.src??'',...bounds(this,...a)});return image.call(this,img,...args);};},{key:native?'packabunchas.rescue.wechat.v1':catalog.saveKey,save});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?sample=transfer60'));
  const ready=()=>page.waitForFunction(native=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready')&&(!native||nativeMaterialsReady()&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue')),native);await ready();
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const screen=async p=>{const v=native?await page.evaluate(()=>wechatViewport()):(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const press=async id=>{const b=(await read()).buttons.find(b=>b.id===id);assert(b&&!b.disabled,tag+' '+id);const p=await screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  const shot=async name=>page.screenshot({path:`${out}/${tag}-${name}.png`});
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  const intersects=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
  const mirror=async(finger)=>{
   const vp=native?await page.evaluate(()=>wechatViewport()):(await read()).viewport,box=await page.locator('canvas').boundingBox(),ink=await page.evaluate(()=>window.paint);
   const index=ink.findIndex(p=>p.kind==='text'&&p.y>vp.offsetY+30&&p.bottom<vp.offsetY+58),note=ink[index];assert(note,tag+' automatic drag cue');
   assert(note.x>=0&&note.right<=box.width&&note.y>=vp.offsetY,tag+' safe cue');
   assert(!ink.slice(index+1).some(p=>p.kind==='image'&&/crew-family|crew-l-sample/.test(p.src)&&intersects(p,note)),tag+' body cannot paint over cue');
   if(finger)assert(!intersects(note,{x:finger.x-box.x-28,right:finger.x-box.x+28,y:finger.y-box.y-22,bottom:finger.y-box.y+54}),tag+' 56x76 finger clears cue');
  };
  if(native)await press('home-continue');assert.equal((await read()).guide.button,'hold-1');await shot('start');
  await press('hold-0');assert.equal((await read()).guide.button,id===52?'hold-1':'hold-0');await shot('wrong-lock');
  await press(id===52?'hold-1':'hold-0');let s=await read();assert.equal(s.heldCabin,id===52?1:null);assert.equal(s.hint,null);assert.equal(s.assisted,false);assert.equal(s.guide.stage,'shift-step');
  const labels=await page.evaluate(()=>window.ink);assert(labels.includes(id===52?'单独转':'联动转'));if(id===52)assert(labels.includes('保持'));else assert.equal(labels.filter(t=>t==='联动转').length,2);await shot('after-lock');
  await press('undo');assert.equal((await read()).guide.button,id===52?'hold-1':'hold-0');await press(id===52?'hold-1':'hold-0');
  await page.reload();await ready();if(native)await press('home-continue');else await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='hint'));assert.equal((await read()).guide.stage,'shift-step');
  let steps=0;
  while((await read()).mode==='play'&&steps<30){
   s=await read();let step=s.guide?.stage==='shift-step'?s.guide.hint:null;
   if(!step){await press('hint');s=await read();step=s.hint;}assert.equal(step?.status,'ready');
   if(step.button){
    const before=s;await press(step.button);const after=await read();if(steps===(id===52?0:1)){
     assert.equal(after.guide.stage,'done');assert.deepEqual(after.cabinMotion.groups.map(g=>g.index),id===52?[0]:[0,1]);
     if(id===52)assert.deepEqual(after.pieces.find(p=>p.id==='B').placed,before.pieces.find(p=>p.id==='B').placed);
    }await page.evaluate(()=>advanceTime(600));
   }else{
    const p=s.pieces.find(p=>p.id===step.id),[cx,cy]=p.cells[0],b=s.level.geometry,from=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    const [tx,ty]=step.type==='place'?orient(level.pieces.find(p=>p.id===step.id).cells,step.pose.r)[0]:[0,0],to=await screen(step.type==='place'?{x:b.x+(step.pose.x+tx+.5)*b.u,y:b.y+(step.pose.y+ty+.5)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2});
    const drag=async()=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});await page.waitForTimeout(30);for(let k=1;k<=5;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*k/5,y:from.y+(to.y-from.y)*k/5,id:1}]});await page.waitForTimeout(30);}};
    if(id===53&&steps===0){
     // Automatic teaching must be just as safe as explicit help, even when the
     // player grabs the far end, sweeps over the latches, or picks the wrong heavy.
     const [ex,ey]=[...p.cells].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0],end=await screen({x:p.view.x+(ex+.7)*p.view.u,y:p.view.y+(ey+.7)*p.view.u});
     await touch('touchStart',end);await touch('touchMove',{x:width/2,y:90});assert.equal((await read()).drag?.id,p.id);await mirror();await shot('automatic-overshoot');await touch('touchCancel');assert.equal((await read()).guide.hint.id,p.id);
     const other=s.pieces.find(q=>q.heavy&&q.id!==p.id),[ox,oy]=other.cells[0],wrong=await screen({x:other.view.x+(ox+.5)*other.view.u,y:other.view.y+(oy+.5)*other.view.u});
     await touch('touchStart',wrong);await touch('touchMove',{x:wrong.x-20,y:wrong.y-20});assert((await page.evaluate(()=>window.ink)).includes('这一步要拖动①伙伴'));await mirror();await shot('automatic-wrong-partner');await touch('touchCancel');assert.deepEqual((await read()).pieces,s.pieces);
    }
    await drag();if(id===53&&steps===0){assert.equal((await read()).hint,null);assert((await page.evaluate(()=>window.ink)).includes('✓ 已对齐，松手放下'));await mirror(to);
     await page.evaluate(p=>{const el=document.createElement('div');el.id='finger';el.style.cssText=`position:fixed;pointer-events:none;left:${p.x-28}px;top:${p.y-22}px;width:56px;height:76px;border-radius:28px;background:#404b50e8;color:white;font:10px sans-serif;text-align:center;padding-top:30px;box-sizing:border-box`;el.textContent='模拟手指';document.body.append(el);},to);
     await shot('guided-drag');await page.locator('#finger').evaluate(el=>el.remove());await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(30);assert.equal((await read()).guide.hint.id,step.id);await drag();}
    if(step.type==='place')assert.deepEqual((await read()).preview?.pose,step.pose);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));
    assert.deepEqual((await read()).pieces.find(p=>p.id===step.id).placed,step.type==='place'?step.pose:null);if(id===53&&steps===0){assert.equal((await read()).guide.button,'turn-cabin');assert.equal((await read()).assisted,false);assert(!(await page.evaluate(()=>window.ink)).some(t=>['①','②'].includes(t)),'landing clears old drag markers');await shot('ready-to-turn');
     await press('undo');assert.equal((await read()).guide.hint.id,p.id);assert((await page.evaluate(()=>window.ink)).includes('②'));await shot('undo-loading');
     await drag();await touch('touchEnd');assert.equal((await read()).guide.button,'turn-cabin');
     await press('hint');assert.equal((await read()).hint.button,'turn-cabin');assert(!(await page.evaluate(()=>window.ink)).some(t=>['①','②'].includes(t)));await shot('immediate-next-hint');
    }
   }steps++;
  }
  assert.equal((await read()).mode,'launch');checks.push({native,width,height,id,steps});console.log('passed',tag,steps);await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:checks.length===12&&!errors.length,checks,errors},null,2));await browser.close();}
