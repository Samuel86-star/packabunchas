import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const out=process.env.PACKING_SPINE_EVIDENCE_DIR||path.join(root,'art/motion/route/packing/evidence');
await fs.mkdir(out,{recursive:true});
const rawDir=await fs.mkdtemp(path.join(os.tmpdir(),'packing-spine-frames-'));
const origin='http://packing-spine.invalid',errors=[],hashes={},records=[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.atlas':'text/plain'};
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
try{
 for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  await page.route(origin+'/**',async route=>{
   const relative=new URL(route.request().url()).pathname.slice(1),file=path.resolve(root,relative);
   if(!file.startsWith(root+path.sep))return route.abort();
   try{const body=await fs.readFile(file);hashes[relative]=createHash('sha256').update(body).digest('hex');await route.fulfill({body,contentType:mime[path.extname(file)]||'application/octet-stream'});}
   catch(e){errors.push(`${relative}: ${e.message}`);await route.fulfill({status:404,body:''});}
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${origin}/demo/tools/packing-spine-preview/index.html?width=${width}&capture=1`);
  await page.waitForFunction(()=>window.packingSpinePreview);
  const cases=[];
  for(const [animation,frames,modules] of [['ambient_idle',[0,54,90,138,180],5],['packing_advance_module',[0,4,12,18],3],['packing_close_and_light',[0,12,19,26,34],5]]){
   for(const frame of frames)cases.push({name:`${animation}-f${frame}`,animation,frame,modules,powered:true});
  }
  cases.push({name:'unpowered-ambient-f90',animation:'ambient_idle',frame:90,modules:2,powered:false});
  cases.push({name:'interrupted-close-f12',animation:'packing_close_and_light',frame:12,modules:5,powered:true,interrupted:true});
  cases.push({name:'reduced-complete',animation:'packing_close_and_light',frame:0,modules:5,powered:true,reducedMotion:true});
  cases.push({name:'reduced-partial',animation:'packing_advance_module',frame:4,modules:2,powered:false,reducedMotion:true});
  for(const item of cases){
   const state=await page.evaluate(item=>packingSpinePreview.setPose({reducedMotion:false,interrupted:false,...item}),item);
   assert(state.slots.includes('window_warm')&&state.slots.includes('panel_01'));
   if(!item.powered)assert.equal(state.pose.windowAlpha,0);
   if(item.interrupted||item.reducedMotion){assert(state.pose.stable);assert.equal(state.pose.clipRotation,0);}
   const file=`${width}-${item.name}.png`;
   await page.screenshot({path:path.join(rawDir,file)});
   if(item.name==='ambient_idle-f90')await fs.copyFile(path.join(rawDir,file),path.join(out,`${width}-representative.png`));
   records.push({file,raw_file:path.join(rawDir,file),...state});
  }
  const initial=records.find(r=>r.file===`${width}-ambient_idle-f0.png`).pose;
  const end=records.find(r=>r.file===`${width}-ambient_idle-f180.png`).pose;
  assert.equal(initial.windowAlpha,end.windowAlpha);assert.equal(initial.berthAlpha,end.berthAlpha);
  const advance=records.filter(r=>r.file.startsWith(`${width}-packing_advance_module`));
  assert(Math.abs(advance[0].pose.hingeY-advance[3].pose.hingeY-4)<1e-6);
  const close=records.filter(r=>r.file.startsWith(`${width}-packing_close_and_light`));
  assert(Math.abs(close[2].pose.clipRotation)<1e-6);assert(Math.abs(close[2].pose.windowAlpha)<1e-6);assert(close[3].pose.windowAlpha>.15);
  await page.close();
 }
 assert.deepEqual(errors,[]);
 const result={captured_at:new Date().toISOString(),raw_frames:rawDir,git_head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),host:'Chromium, official Spine Canvas 4.2.119',production_client:false,device_verified:false,native_project:false,source_sha256:hashes,errors,records};
 await fs.writeFile(path.join(out,'capture-manifest.json'),JSON.stringify(result,null,2)+'\n');
 execFileSync('python3',[path.join(root,'demo/tools/packing-spine-preview/contact-sheets.py'),out],{stdio:'inherit'});
 console.log(JSON.stringify({out,rawDir,images:records.length,errors}));
}finally{await browser.close();}
