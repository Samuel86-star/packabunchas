// Record the legacy compass-to-dock handoff on the Canvas host. Only the local HTTP
// responses are delayed/faulted. Screen state, touch delivery and time stay live.
import assert from 'node:assert/strict';
import {PACKING_CAMPAIGN as catalog} from '../../../demo/packing-campaign.js';
import {newAttempt} from '../../../demo/core.js';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const root=fileURLToPath(new URL('../../working-dock-static/preview/',import.meta.url)),out=path.resolve(process.argv[2]);
const {default:needleLayout}=await import('../../working-dock-static/preview/arrival-layout.js');
const temp=await mkdtemp(path.join(tmpdir(),'compass-record-'));
await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{
  try{
    const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    assert(file.startsWith(path.resolve(root)+path.sep));
    if(file===path.join(root,'game.js')){
      res.setHeader('Content-Type','text/javascript');
      return res.end("require('./dock-legacy.js').startDock({wx,canvas:wx.createCanvas(),requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,compassArrival:true});");
    }
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.ttf':'font/ttf','.png':'image/png','.jpg':'image/jpeg'})[path.extname(file)]??'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});
  for(const [name,retry,width,height] of [['normal',false,320,568],['retry',true,320,568],['standard',true,390,844]]){
    const capture=width===320,size={width,height};
    const context=await browser.newContext({viewport:size,deviceScaleFactor:1,hasTouch:true,isMobile:true});
    const page=await context.newPage(),errors=[],counts={};
    page.on('pageerror',e=>errors.push(e.message));
    let saved;
    if(retry){
      const record=catalog.loadSave({getItem:()=>null},catalog).save;
      for(const level of catalog.levels.slice(0,23))record.cleared[level.id]=true;
      record.current=newAttempt(catalog.levels[23]);saved=JSON.stringify(record);
      await page.addInitScript(([key,raw])=>localStorage.setItem(key,raw),[catalog.saveKey,saved]);
    }
    // Observe actual Canvas paint and start recording after the near frame is
    // decoded. This cuts only the browser harness initialization before boot.
    await page.addInitScript(({record,layout})=>{
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,text=proto.fillText;
      window.labels=[];window.arrivalFrames=[];window.needlePaints=[];
      let dockPainted=false,windowSample,angle=0;
      function sampleWindow(ctx){
        const w=ctx.canvas.width,h=ctx.canvas.height;
        return [[.3,.2],[.73,.23],[.5,.26]].flatMap(([x,y])=>
          Array.from(ctx.getImageData(Math.floor(w*x),Math.floor(h*y),1,1).data));
      }
      proto.fillText=function(label,...args){
        if(['正在进入船坞','船坞暂未载入','正在重试'].includes(label))
          window.needlePaints.push({label,angle,dockPainted});
        if(['正在进入船坞','船坞暂未载入','正在重试'].includes(label)&&window.labels.at(-1)?.label!==label)
          window.labels.push({label,at:performance.now()});
        return text.call(this,label,...args);
      };
      proto.drawImage=function(img,...args){
        const result=draw.call(this,img,...args);
        if(this.canvas.id==='canvas'&&String(img.src).endsWith('/dock-assets/rest.jpg'))dockPainted=true;
        if(this.canvas.id==='canvas'&&String(img.src).endsWith('/arrival-assets/porthole.jpg')){
          if(args[1]>=layout.frameHeight){
            const col=Math.round((args[0]-2*args[4]+layout.tileX)/layout.tileWidth);
            const row=Math.round((args[1]-2*args[5]+layout.tileY-layout.frameHeight)/layout.tileHeight);
            angle=col+row*(layout.plateWidth/layout.tileWidth)+layout.minAngle;
          }
          if(args[0]!==0||args[1]!==0)return result;
          angle=0;
          if(!dockPainted)windowSample=sampleWindow(this);
          else if(window.handoffDelta===undefined&&windowSample){
            const incoming=sampleWindow(this);
            window.handoffDelta=Math.max(...incoming.map((v,i)=>Math.abs(v-windowSample[i])));
          }
          if(this.globalAlpha<1)window.arrivalFrames.push([performance.now(),this.globalAlpha]);
          if(record&&!window.capture){
            const stream=this.canvas.captureStream(30),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:3500000}),chunks=[];
            rec.ondataavailable=e=>chunks.push(e.data);
            window.capture=new Promise(resolve=>rec.onstop=async()=>{
              const b=new Uint8Array(await new Blob(chunks).arrayBuffer());
              let str='';for(let i=0;i<b.length;i+=8192)str+=String.fromCharCode(...b.subarray(i,i+8192));
              resolve(btoa(str));stream.getTracks().forEach(t=>t.stop());
            });
            rec.start();window.stopCapture=()=>rec.stop();
          }
        }
        return result;
      };
    },{record:capture,layout:needleLayout});
    // Each delayed request still decodes the real packaged file via wx.createImage.
    await page.route('**/dock-assets/*',async route=>{
      const file=new URL(route.request().url()).pathname.split('/').at(-1);
      if(!['rest.jpg','parts.png','margins.jpg'].includes(file))return route.continue();
      counts[file]=(counts[file]??0)+1;
      await delay(({'rest.jpg':660,'parts.png':1800,'margins.jpg':1150})[file]);
      if(retry&&file==='parts.png'&&counts[file]===1)return route.fulfill({status:503,body:'Test: entrance atlas temporarily unavailable'});
      return route.continue();
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production');
    const latest=label=>page.waitForFunction(label=>window.labels.at(-1)?.label===label,label);
    if(retry){
      await latest('船坞暂未载入');
      await page.screenshot({path:path.join(temp,name+'-failed.png')});
      await delay(750);
      const k=Math.min(width/941,height/1672),x=width/2,y=(height-1672*k)*.43+462*1672*k/568;
      await page.touchscreen.tap(x,y);
      await latest('正在重试');
      await page.touchscreen.tap(x,y);
      await page.screenshot({path:path.join(temp,name+'-retrying.png')});
    }
    await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.filter(b=>/^dock-(convoy|packing|bridge|chart|signal)$/.test(b.id)).length===5);
    await delay(1250);
    const evidence=await page.evaluate(()=>({labels:window.labels,poses:window.needlePaints,frames:window.arrivalFrames,handoffDelta:window.handoffDelta,home:JSON.parse(render_game_to_text()).homeLobby}));
    const posesFor=label=>evidence.poses.filter(p=>!p.dockPainted&&p.label===label).map(p=>p.angle);
    const normal=posesFor('正在进入船坞');
    assert.equal(normal[0],0);assert(Math.max(...normal)>=16,'visible turn before handoff');
    const exit=evidence.poses.filter(p=>p.dockPainted).map(p=>p.angle);
    assert.deepEqual([...new Set(exit)],[evidence.poses.filter(p=>!p.dockPainted).at(-1).angle],'same pose throughout the single fade');
    if(retry){
      const frozen=posesFor('船坞暂未载入'),recal=posesFor('正在重试');
      assert(frozen.every(value=>value===normal.at(-1)));
      assert.equal(recal[0],frozen.at(-1));assert(Math.min(...recal)<=recal[0]-8);
      assert.equal(recal.at(-1),17);
    }
    assert.deepEqual(evidence.labels.map(x=>x.label),retry?['正在进入船坞','船坞暂未载入','正在重试']:['正在进入船坞']);
    assert.equal(evidence.handoffDelta,0,'first overlay preserves the last visible window');
    assert(evidence.frames.length>=2,'actual partial-opacity frames');
    assert.equal(evidence.home.recommended,!retry);
    if(retry){
      assert.equal(evidence.home.focus,'packing');assert.equal(evidence.home.level,24);
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),catalog.saveKey),saved);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(counts,{'parts.png':retry?2:1,'rest.jpg':1,'margins.jpg':1});
    if(capture){
      const base64=await page.evaluate(()=>{window.stopCapture();return window.capture;});
      const raw=path.join(temp,name+'.webm');await writeFile(raw,Buffer.from(base64,'base64'));
      execFileSync('ffmpeg',['-y','-v','error','-i',raw,'-an','-vf','fps=30','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path.join(out,'adapter-'+name+'-320.mp4')]);
    }
    await page.screenshot({path:path.join(temp,name+'-home.png')});
    console.log(name,counts,'transition:',evidence.frames.length,'partial frames',Math.round(evidence.frames.at(-1)[0]-evidence.frames[0][0]),'ms');
    await context.close();
  }
  // Hold the clean animation stage past entry. Compare the fully exposed dock
  // to the first genuine live draw, including an elongated phone's window.
  for(const [width,height,fail] of [[320,568,false],[390,844,false],[320,568,true]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    try{
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      let release;
      const gate=new Promise(resolve=>{release=resolve;});
      await page.route('**/dock-assets/stage.jpg',async route=>{
        await gate;
        return fail?route.fulfill({status:503,body:'Optional motion offline'}):route.continue();
      });
      await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production&clock=manual');
      await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-convoy'));
      const ids=['signal','chart','bridge','packing','convoy'].map(id=>'dock-'+id);
      const before=await page.evaluate(()=>{
        const c=document.querySelector('#canvas');
        window.restPixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        return JSON.parse(render_game_to_text());
      });
      for(const id of ids)assert(before.buttons.some(b=>b.id===id));
      assert.equal(before.homeLobby.motion.ready,false);
      await delay(650);release();
      await page.waitForFunction(fail=>{
        const motion=JSON.parse(render_game_to_text()).homeLobby.motion;
        return fail?!!motion.error:motion.ready;
      },fail);
      if(fail){
        const {left,top,scale}=before.homeLobby.scene;
        await page.touchscreen.tap(left+690*scale,top+1300*scale);
        await page.waitForFunction(()=>JSON.parse(render_game_to_text()).dockRouteId==='convoy');
      }else{
        const samples=await page.evaluate(()=>{
          const c=document.querySelector('#canvas'),ctx=c.getContext('2d'),s=JSON.parse(render_game_to_text()).homeLobby.scene;
          const regions={full:[0,0,c.width,c.height]};
          for(const [key,[x,y,w,h]] of Object.entries({
            sky:[90,26,760,230],bridge:[520,500,200,112],berth:[70,775,495,266],water:[40,1480,760,160],
          }))regions[key]=[s.left+x*s.scale,s.top+y*s.scale,w*s.scale,h*s.scale].map(Math.floor);
          if(s.top>2)regions.crown=[0,0,c.width,Math.floor(s.top)];
          const baseline=window.restPixels;
          return [0,1,300].map(ms=>{
            advanceTime(ms);
            const state=JSON.parse(render_game_to_text()).homeLobby.motion;
            const pixels=ctx.getImageData(0,0,c.width,c.height).data,stats={};
            for(const [key,[x,y,w,h]] of Object.entries(regions)){
              let bias=0,diff=0,tileChange=0;
              const columns=Math.ceil(w/4),tiles=new Float64Array(columns*Math.ceil(h/4));
              for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
                const p=4*(j*c.width+i),dr=pixels[p]-baseline[p],dg=pixels[p+1]-baseline[p+1],db=pixels[p+2]-baseline[p+2];
                const luma=.2126*dr+.7152*dg+.0722*db;
                diff+=Math.abs(dr)+Math.abs(dg)+Math.abs(db);bias+=luma;
                tiles[Math.floor((j-y)/4)*columns+Math.floor((i-x)/4)]+=luma;
              }
              for(const sum of tiles)tileChange+=Math.abs(sum);
              stats[key]={meanAbs:diff/(3*w*h),lumaShift:bias/(w*h),tileChange:tileChange/(w*h)};
            }
            return {seconds:state.seconds,stats};
          });
        });
        assert.equal(samples[0].seconds,0);
        assert.equal(samples[0].stats.full.meanAbs,0,'attaching optional motion must preserve every displayed pixel');
        assert.equal(samples[1].seconds,.001);
        console.log(width+'×'+height,'first live draw',JSON.stringify(samples[1].stats));
        assert(samples[1].stats.full.meanAbs<2.5,'visible whole-frame change at the first actual movement');
        for(const {stats} of samples.slice(1))for(const [area,sample] of Object.entries(stats)){
          assert(Math.abs(sample.lumaShift)<1,area+' changes exposure');
          // A flattened JPEG and several scaled native layers sample fine cloth
          // differently. Compare local light over 4×4 display pixels as well.
          assert(sample.tileChange<2,area+' changes local lighting or alignment: '+sample.tileChange);
        }
      }
      assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
  // Read the same reduced-motion preference as the game, including on boot
  // before the dock controller exists. Hold the required atlas long enough
  // that a disregarded setting would have produced a visible compass stroke.
  const quiet=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  try{
    const page=await quiet.newPage();
    const entry=catalog.loadSave({getItem:()=>null},catalog).save;
    entry.reducedMotion=true;
    const raw=JSON.stringify(entry);
    await page.addInitScript(([key,save,artHeight])=>{
      localStorage.setItem(key,save);
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
      window.quietCompass={frames:0,turns:0,fades:0};
      proto.drawImage=function(img,...args){
        if(this.canvas.id==='canvas'&&String(img.src).endsWith('/arrival-assets/porthole.jpg')){
          window.quietCompass.frames++;
          if(args[1]>=artHeight)window.quietCompass.turns++;
          if(this.globalAlpha<1)window.quietCompass.fades++;
        }
        return draw.call(this,img,...args);
      };
    },[catalog.saveKey,raw,needleLayout.frameHeight]);
    let release;
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route('**/dock-assets/parts.png',async route=>{await gate;await route.continue();});
    await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production');
    await page.waitForFunction(()=>window.quietCompass.frames>0);await delay(1850);release();
    await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-convoy'));
    const {turns,fades}=await page.evaluate(()=>window.quietCompass);
    assert.equal(turns,0);assert.equal(fades,0);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),catalog.saveKey),raw);
    console.log('stored reduced motion: parked needle, direct arrival, original save retained');
  }finally{await quiet.close();}
  console.log('Source captures:',temp);
}finally{await browser?.close();server.close();}
