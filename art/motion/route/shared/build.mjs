// Procedural source rasterization only. No reference screenshot is read for production.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../../..');
const prefix='art/motion/route/shared/',origin='http://shared-node.test';
const hash=b=>createHash('sha256').update(b).digest('hex');
const write=(name,obj)=>fs.writeFile(path.join(dir,name),JSON.stringify(obj,null,2)+'\n');
const parts=['check','checkLight','lockShadow','lockShackle','lockBody'];
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.route(origin+'/**',async route=>{
  const file=path.resolve(root,'.'+new URL(route.request().url()).pathname);
  if(!file.startsWith(root+path.sep))return route.fulfill({status:403,body:''});
  try{await route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.mjs')?'text/javascript':'text/html'});}
  catch{await route.fulfill({status:404,body:''});}
 });
 await page.goto(origin+'/'+prefix+'preview.html');
 const image=await page.evaluate(async parts=>{
  const {createNodeArtwork}=await import('./source.mjs');
  const canvas=Object.assign(document.createElement('canvas'),{width:256,height:64}),ctx=canvas.getContext('2d');
  for(const [i,key]of parts.entries()){ctx.save();ctx.translate(i*50+24,24);ctx.scale(2,2);createNodeArtwork(ctx)[key](0,0);ctx.restore();}
  return canvas.toDataURL();
 },parts);
 await fs.writeFile(path.join(dir,'shared_node.png'),Buffer.from(image.split(',')[1],'base64'));
 await fs.writeFile(path.join(dir,'shared_node.atlas'),'shared_node.png\nsize: 256,64\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\npma: false\n'+parts.map((p,i)=>`${p}\n  bounds: ${i*50},0,48,48\n  offsets: 0,0,48,48\n  rotate: false\n`).join(''));
 const slotBone={check:'check_anchor',checkLight:'check_anchor',lockShadow:'lock_anchor',lockShackle:'lock_shackle',lockBody:'lock_anchor'};
 const alpha=(values)=>values.map(([frame,value])=>({time:frame/30,value}));
 function pose(check,lock){return Object.fromEntries(parts.map(p=>[p,{alpha:alpha([[0,p==='check'?check:p==='checkLight'?0:lock]])}]));}
 const checkSlots=pose(1,0);checkSlots.checkLight={alpha:alpha([[0,0],[5,.40],[10,0]])};
 const unlockSlots=pose(0,0);for(const p of parts.filter(p=>p.startsWith('lock')))unlockSlots[p]={alpha:alpha([[0,1],[4,1],[10,0]])};
 const skeleton={skeleton:{spine:'4.2.00',x:0,y:-68,width:72,height:68,images:'images/',audio:'',fps:30},
  bones:[{name:'root'},{name:'check_anchor',parent:'root',x:45.4,y:-40.2},{name:'lock_anchor',parent:'root',x:46,y:-44},{name:'lock_shackle',parent:'lock_anchor'}],
  slots:parts.map(p=>({name:p,bone:slotBone[p],attachment:p,color:'ffffff00'})),
  skins:[{name:'default',attachments:Object.fromEntries(parts.map(p=>[p,{[p]:{type:'region',path:p,width:48,height:48}}]))}],
  animations:{node_check_reveal:{slots:checkSlots},node_unlock:{slots:unlockSlots,bones:{lock_shackle:{translate:[{time:0,x:0,y:0},{time:4/30,x:0,y:2.4},{time:10/30,x:0,y:2.4}]}}},stable_complete:{slots:pose(1,0)},stable_locked:{slots:pose(0,1)},stable_available:{slots:pose(0,0)}}};
 await write('shared_node.json',skeleton);
 // Editor import uses independent region images, retaining bone/slot/timeline editability.
 await fs.mkdir(path.join(dir,'images'),{recursive:true});
 const regions=await page.evaluate(async parts=>{
  const {createNodeArtwork}=await import('./source.mjs');return Object.fromEntries(parts.map(key=>{const c=Object.assign(document.createElement('canvas'),{width:48,height:48}),ctx=c.getContext('2d');ctx.translate(24,24);ctx.scale(2,2);createNodeArtwork(ctx)[key](0,0);return[key,c.toDataURL()];}));
 },parts);
 for(const [key,data]of Object.entries(regions))await fs.writeFile(path.join(dir,'images',key+'.png'),Buffer.from(data.split(',')[1],'base64'));
 await write('shared_node.import.json',skeleton);
 const files=['source.mjs','shared_node.json','shared_node.import.json','shared_node.atlas','shared_node.png',...parts.map(p=>'images/'+p+'.png')];
 await write('manifest.json',{key:'shared_node',status:'pending',native_source_delivered:false,editor_version:null,json_format:'4.2',runtime:'repository Spine Canvas 4.2.119',source:'demo/tools/packing-route-recompose/route-preview.js: hangingLock/statusLatch/check',raster_scale:2,root_anchor:'badge centre; native pixels, Y up',display_scale:.5,check_anchor_display_px:[22.7,20.1],lock_anchor_display_px:[23,22],maximum_shackle_lift_display_px:1.2,atlas_size_px:[256,64],required_animations:['node_check_reveal','node_unlock'],static_animations:['stable_complete','stable_locked','stable_available'],files:Object.fromEntries(await Promise.all(files.map(async f=>[f,{sha256:hash(await fs.readFile(path.join(dir,f)))}])))});
 await write('ledger-patch.json',{shared_node:{status:'pending',source_gap:'无既有共用原生工程；本机未发现 Spine Editor。已交可编辑 JSON 导入源、4.2 运行导出及实播证据，仍缺真实编辑器保存的 .spine 与编辑器版本核验。',source_file:null,skeleton_file:prefix+'shared_node.json',atlas_file:prefix+'shared_node.atlas',atlas_pages:[prefix+'shared_node.png'],required_animations:['node_check_reveal','node_unlock'],editor_version:null,evidence:prefix+'evidence/playback-checks.json'}});
 console.log(JSON.stringify({built:'shared_node',native_source:false,atlas:[256,64],animations:Object.keys(skeleton.animations)}));
}finally{await browser.close();}
