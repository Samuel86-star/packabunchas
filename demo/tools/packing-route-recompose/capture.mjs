import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../../../',import.meta.url));
const out=process.env.PACKING_EVIDENCE_DIR||path.join(root,'docs/review/route/packing');
await fs.mkdir(out,{recursive:true});
const origin='http://packing-recompose.test';
const errors=[],records=[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ttf':'font/ttf'};
const hashes={};
async function fixture(page){
 await page.route(origin+'/**',async route=>{
  const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
  const file=path.resolve(root,relative);
  if(!file.startsWith(root))return route.fulfill({status:403,body:''});
  try{const body=await fs.readFile(file);hashes[relative]=createHash('sha256').update(body).digest('hex');await route.fulfill({status:200,body,contentType:mime[path.extname(file)]||'application/octet-stream'});}
  catch(e){errors.push('Missing resource: '+relative);await route.fulfill({status:404,body:''});}
 });
 page.on('pageerror',e=>errors.push(e.message));
}
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage();await fixture(page);
  for(const scenario of [{name:'continue',query:''},{name:'depart',query:'&action=depart'},{name:'three-digits',query:'&count=124'},{name:'empty',query:'&stage=empty'},{name:'lights-off',query:'&stage=lights-off'},{name:'hatch-off',query:'&stage=hatch-off'},{name:'ramp-off',query:'&stage=ramp-off'},{name:'frame-off',query:'&stage=frame-off'}]){
   await page.goto(origin+'/demo/tools/packing-route-recompose/index.html?width='+width+scenario.query);
   await page.waitForFunction(()=>window.preview);
   const state=await page.evaluate(()=>JSON.parse(render_game_to_text()));
   assert(state.productionLayers.some(l=>l.key==='scene_tile'),'Production scene layer required');
   assert.equal(state.viewport.width,width);assert.equal(state.viewport.height,height);
   assert.equal(state.tileHeight,1731.5*width/720);
   assert.equal(state.navigation.titleCenter,(state.navigation.settingsInkRight+state.navigation.capsuleInkLeft)/2);
   const current=state.visible.find(n=>n.n===state.current);
   assert.equal(current.y,width===390?481:324);
   assert(Math.abs(current.x-width*.575)<1e-6);
   if(scenario.name==='continue'){
    for(const [n,x,y] of width===390?[[17,165.75,593.56],[18,224.25,481],[20,224.25,255.88]]:[[17,136,416.4],[18,184,324],[20,184,139.2]]){
     const node=state.visible.find(v=>v.n===n);assert(Math.abs(node.x-x)<.001&&Math.abs(node.y-y)<.001);
    }
    assert(state.hits.some(h=>h.id==='level-18'&&h.w===52&&h.h===52));
   }
   if(scenario.name==='depart')assert.equal(current.status,'出发');
   if(scenario.name==='three-digits')assert.equal(state.current,118);
   if(scenario.name==='empty')assert(state.productionLayers.every(l=>l.group==='scene'));
   if(scenario.name==='ramp-off')assert(!state.productionLayers.some(l=>l.key==='occluder_ramp'));
   if(scenario.name==='frame-off')assert(!state.productionLayers.some(l=>l.key==='occluder_hatch_frame'));
   if(scenario.name==='hatch-off')assert(!state.productionLayers.some(l=>l.key==='rocket_panel'));
   if(scenario.name==='lights-off')assert(!state.productionLayers.some(l=>l.group==='light'));
   const file=`${width}-${scenario.name}.png`;
   await page.screenshot({path:path.join(out,file)});
   await fs.writeFile(path.join(out,`${width}-${scenario.name}.json`),JSON.stringify(state,null,2)+'\n');
   records.push({file,viewport:{width,height},scenario:scenario.name,state_file:`${width}-${scenario.name}.json`});
   if(scenario.name==='continue'){
    await page.screenshot({path:path.join(out,`${width}-badge-detail.png`),clip:{x:Math.floor(width*.28),y:Math.floor(current.y-38),width:Math.ceil(width*.44),height:Math.ceil(Math.min(height-current.y+38,175))}});
    for(const seam of [1,2]){
     await page.evaluate(seam=>preview.moveCenter(seam-JSON.parse(render_game_to_text()).backgroundPhase),seam);
     const s=await page.evaluate(()=>JSON.parse(render_game_to_text()));
     assert(s.seams.some(v=>v.n===seam&&Math.abs(v.y-s.focusY)<.001));
     const file=`${width}-seam-${seam}.png`;await page.screenshot({path:path.join(out,file)});
     records.push({file,viewport:{width,height},scenario:'seam-'+seam,scroll:s.offset});
    }
   }
  }
  await context.close();
 }
 const tiles=await browser.newPage({viewport:{width:480,height:3463},deviceScaleFactor:1});await fixture(tiles);
 for(const stage of ['scene','full']){
  await tiles.goto(origin+'/demo/tools/packing-route-recompose/tiles.html?stage='+stage);
  await tiles.waitForFunction(()=>window.tileEvidence);
  const evidence=await tiles.evaluate(()=>tileEvidence);
  assert.equal(evidence.repeat,3);assert(evidence.keys.includes('scene_tile'));
  const file=stage+'-three-tiles.png';await tiles.screenshot({path:path.join(out,file)});
  await fs.writeFile(path.join(out,stage+'-three-tiles.json'),JSON.stringify(evidence,null,2)+'\n');
  records.push({file,scenario:'three-original-tiles',stage,viewport:{width:480,height:3463}});
 }
 await tiles.close();
 assert.deepEqual(errors,[]);
 const manifest={captured_at:new Date().toISOString(),host:'Chromium static layered Canvas preview',production_client:false,device_verified:false,git_head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),shared_ui:'PLACEHOLDER: approved legacy Canvas badge bases, green-gold check, locks, action tags, navigation, simulated capsule; no shared production handoff',source_sha256:hashes,errors,records};
 await fs.writeFile(path.join(out,'capture-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({out,images:records.length,errors}));
}finally{await browser.close();}
