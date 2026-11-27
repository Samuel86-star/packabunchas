import test from 'node:test';
import assert from 'node:assert/strict';
import {createArrival,loadDockResources} from '../arrival.js';
import {paintPlate} from '../arrival-needle.js';
import {harness} from './runtime-harness.mjs';
import layout from '../arrival-layout.js';
import outdoor from '../arrival-outdoor.js';

const viewport={width:320,height:568,insetLeft:0,insetRight:0,pixelRatio:1};
async function needleFixture(reduced=false){
  const h=harness({windowInfo:{windowWidth:320,windowHeight:568,pixelRatio:1}});
  const screen=createArrival({...h,arrivalNow:h.now},async file=>({file}),()=>reduced);
  await Promise.resolve();
  function renderedAngle(){
    // The offset between source and destination identifies the pose that was
    // actually blitted, including the pixel-aligned slices during handoff.
    const draws=h.context.calls.filter(([fn,img])=>fn==='drawImage'&&img.file==='porthole.jpg');
    const lastStart=draws.findLastIndex(row=>row[2]===0&&row[3]===0);
    const cell=draws.slice(lastStart).find(row=>row[3]>=layout.frameHeight);
    if(!cell)return 0;
    const col=Math.round((cell[2]-2*cell[6]+layout.tileX)/layout.tileWidth);
    const row=Math.round((cell[3]-2*cell[7]+layout.tileY-layout.frameHeight)/layout.tileHeight);
    return col+row*(layout.plateWidth/layout.tileWidth)+layout.minAngle;
  }
  function tap(){for(const name of ['TouchStart','TouchEnd'])h.event(name,{changed:[{id:4,x:160,y:462}]});}
  return {h,screen,renderedAngle,tap};
}

test('retry retains decoded images and ignores a timed-out atlas from the first attempt',async()=>{
  let late,atlasCalls=0,packageCalls=0,fontCalls=0;
  const progress=[];
  const materials=await loadDockResources({
    timeout:20,loadPackage:()=>++packageCalls,loadFont:()=>{fontCalls++;return 'Dock';},
    image:file=>file!=='parts.png'?file:++atlasCalls===1?new Promise(resolve=>{late=resolve;}):'second atlas',
    screen:{progress:(n,total)=>progress.push([n,total]),waitForRetry:()=>late('late atlas')},
  });
  assert.equal(materials.parts,'second atlas');
  assert.deepEqual([packageCalls,atlasCalls,fontCalls],[1,2,1]);
  assert.deepEqual(progress,Array.from({length:5},(_,i)=>[i+1,5]));
});

test('a failed package retries before fonts or textures are requested',async()=>{
  let attempts=0,clicks=0,decodes=0;
  await loadDockResources({loadPackage(){if(++attempts<3)throw Error('offline');},
    image:()=>++decodes,loadFont:()=>'Dock',
    screen:{progress(){},waitForRetry(){assert.equal(decodes,0);clicks++;}},
  });
  assert.deepEqual([attempts,clicks,decodes],[3,2,3]);
});

test('a boot retry keeps its successful packages while retrying a failed one',async()=>{
  let core=0,signs=0,texture=0;
  const states=[];
  await loadDockResources({
    files:{base:'base.jpg'},
    packages:[['core',()=>++core],['signs',()=>{if(++signs===1)throw Error('offline');}]],
    image:()=>++texture,
    loadFont:()=>'Dock',
    screen:{progress:(done,total)=>states.push([done,total]),waitForRetry(){assert.equal(texture,0);}},
  });
  assert.deepEqual([core,signs,texture],[1,2,1]);
  assert.deepEqual(states,[[1,4],[2,4],[3,4],[4,4]]);
});

test('the outdoor retry shares the painted location and keeps a 44px small-screen hit band',async()=>{
  const h=harness({windowInfo:{windowWidth:320,windowHeight:568,pixelRatio:1}});
  const screen=createArrival(h,async file=>({file}),()=>false,outdoor);
  await Promise.resolve();
  let retries=0;
  const resumed=screen.waitForRetry().then(()=>retries++);
  const button=h.context.calls.filter(([action,image])=>action==='drawImage'&&image.file==='retry.png').at(-1);
  assert.deepEqual(button.slice(2),[179,996,362,96]);
  const y=1044*568/1280;
  const tap=(x,y)=>{for(const type of ['TouchStart','TouchEnd'])h.event(type,{changed:[{id:1,x,y}]});};
  tap(160,y+23);
  await Promise.resolve();
  assert.equal(retries,0);
  tap(160,y+21.8);
  await resumed;
  assert.equal(retries,1);
  assert(h.context.calls.some(([action,image])=>action==='drawImage'&&image.file==='retry-disabled.png'));
  screen.detach();
});

test('the leather button ignores a drag off, a duplicate tap and a release after detach',async()=>{
  const h=harness({windowInfo:{windowWidth:320,windowHeight:568,pixelRatio:1}});
  const screen=createArrival(h,async()=>({}));await Promise.resolve();
  let resumes=0;
  const resumed=screen.waitForRetry().then(()=>resumes++);
  const event=(type,y)=>h.event(type,{changed:[{id:7,x:160,y}]});
  event('TouchStart',462);event('TouchMove',499);event('TouchEnd',462);
  await Promise.resolve();assert.equal(resumes,0);
  for(let i=0;i<2;i++){event('TouchStart',462);event('TouchEnd',462);}
  await resumed;assert.equal(resumes,1);
  assert(h.context.calls.some(([fn,msg])=>fn==='fillText'&&msg==='正在重试'));
  screen.detach();event('TouchEnd',462);
  assert.equal(screen.overlay(h.context,{},true),false);
});

test('waiting aligns once, suspends its clock in background and sleeps on the berth bearing',async()=>{
  const {h,screen,renderedAngle}=await needleFixture();
  assert.equal(renderedAngle(),0);assert.equal(h.frames.size,0);
  h.advanceTimers(800);h.trigger('Hide');h.advanceTimers(6000);h.trigger('Show');
  h.advanceTimers(199);assert.equal(renderedAngle(),0);assert.equal(h.frames.size,0);
  h.advanceTimers(1);h.flushFrame(280);
  const half=renderedAngle();assert(half>5&&half<17);
  h.trigger('Hide');h.advanceTimers(5000);h.trigger('Show');assert.equal(renderedAngle(),half);
  h.flushFrame(190);assert.equal(renderedAngle(),19);
  h.flushFrame(230);assert.equal(renderedAngle(),17);assert.equal(h.frames.size+h.timers.size,0);
  screen.detach();
});

test('failure freezes the visible pose; a second failure and a mid-stroke success keep their angle',async()=>{
  const {h,screen,renderedAngle,tap}=await needleFixture();
  h.advanceTimers(1000);h.flushFrame(320);
  const interrupted=renderedAngle();assert(interrupted>7&&interrupted<19);
  const first=screen.waitForRetry();h.advanceTimers(3000);
  assert.equal(renderedAngle(),interrupted);assert.equal(h.frames.size+h.timers.size,0);
  tap();await first;assert.equal(renderedAngle(),interrupted);
  h.flushFrame(160);assert.equal(renderedAngle(),interrupted-12);
  const second=screen.waitForRetry();tap();await second;h.flushFrame(385);
  const beforeExit=renderedAngle();assert(beforeExit>0&&beforeExit<17);
  screen.detach();assert.equal(h.frames.size+h.timers.size,0);
  assert(screen.overlay(h.context,viewport,false));assert.equal(renderedAngle(),beforeExit);
  h.advanceTimers(150);assert(screen.overlay(h.context,viewport,false));assert.equal(renderedAngle(),beforeExit);
  h.advanceTimers(150);assert.equal(screen.overlay(h.context,viewport,false),false);
});

test('retry recalibrates a settled bearing; both fast boot and reduced motion keep the needle parked',async()=>{
  const slow=await needleFixture();slow.h.advanceTimers(1750);
  assert.equal(slow.renderedAngle(),17);const retry=slow.screen.waitForRetry();slow.tap();await retry;
  slow.h.flushFrame(160);assert.equal(slow.renderedAngle(),5);
  slow.h.flushFrame(440);assert.equal(slow.renderedAngle(),17);slow.screen.detach();
  const fast=await needleFixture();fast.h.advanceTimers(190);fast.screen.detach();
  assert.equal(fast.h.frames.size+fast.h.timers.size,0);assert.equal(fast.renderedAngle(),0);
  const quiet=await needleFixture(true);quiet.h.advanceTimers(1100);
  const failed=quiet.screen.waitForRetry();quiet.tap();await failed;
  quiet.h.advanceTimers(2200);assert.equal(quiet.h.frames.size+quiet.h.timers.size,0);
  assert.equal(quiet.renderedAngle(),0);quiet.screen.detach();
  assert.equal(quiet.screen.overlay(quiet.h.context,viewport,true),false);
});

test('the cockpit reaches all four screen edges and the bridge keeps its dock coordinates during the fade',()=>{
  // The first two viewports have the exact aspect ratios of the Mate and iPhone reports.
  for(const [width,height,insetLeft,insetRight] of [[315,680,0,0],[320,693.5,0,0],
    [320,568,0,0],[320,800,8,0],[500,620,0,6]]){
    const v={width,height,pixelRatio:2};
    const scale=Math.min((width-insetLeft-insetRight)/941,height/1672);
    const g={w:941*scale,h:1672*scale,x:(width-941*scale+insetLeft-insetRight)/2,y:(height-1672*scale)*.43};
    for(const [angle,opacity] of [[0,1],[17,.5]]){
      const {context}=harness();
      paintPlate(context,{},layout,angle,opacity,g,v);
      const draws=context.calls.filter(row=>row[0]==='drawImage');
      function samples(x,y){
        return draws.filter(([, , , , , ,left,top,w,h])=>x>=left&&x<left+w&&y>=top&&y<top+h);
      }
      for(const x of [.25,width/2,width-.25])for(const y of [.25,height/2,height-.25]){
        const hits=samples((x-g.x)*320/g.w,(y-g.y)*568/g.h);
        assert.equal(hits.length,1,'uncovered or twice-painted material at '+[width,height,x,y]);
      }
      const [lamp]=samples(206,195);
      const [, ,srcX,srcY,srcW,srcH,dstX,dstY,dstW,dstH]=lamp;
      assert(Math.abs(srcX+(206-dstX)*srcW/dstW-layout.plateX-412)<1e-6);
      assert(Math.abs(srcY+(195-dstY)*srcH/dstH-layout.plateY-390)<1e-6);
    }
  }
});
