/** Rebuild the eight P2 exports and deterministic visual proof.
 * PLAYWRIGHT_MODULE may point to an installed playwright/index.mjs.
 * Run from repository root: node art/ui/route/packing/build.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=process.cwd(), dir='art/ui/route/packing', prefix=dir+'/';
const server=http.createServer(async(req,res)=>{try {const p=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0])); if(!p.startsWith(root+'/'))throw Error('path');res.setHeader('Content-Type',p.endsWith('.mjs')?'text/javascript':'text/html');res.end(await fs.readFile(p));} catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.goto(`http://127.0.0.1:${server.address().port}/${prefix}proof.html`);
 const result=await page.evaluate(async()=>{
  const {createPackingRenderer}=await import('./source.mjs');
  const {createLegacyReference}=await import('./evidence/legacy-reference.mjs');
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const exports={}, measurements={}, comparisons=[];
  function raster(key,draw){
   const c=canvas(600,700),ctx=c.getContext('2d');ctx.translate(240,240);ctx.scale(2,2);draw(createPackingRenderer(ctx));
   const rgba=ctx.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=-1,y1=-1;
   for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(rgba[(y*c.width+x)*4+3]){x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1);}
   x0-=1;y0-=1;x1+=1;y1+=1;
   const w=x1-x0+1,h=y1-y0+1,cut=canvas(w,h);cut.getContext('2d').drawImage(c,x0,y0,w,h,0,0,w,h);
   measurements[key]={size_px:[w,h],anchor_px:[240-x0,240-y0],recompose_rect_px:[x0-240,y0-240,w,h]};
   exports[key]=cut.toDataURL();return cut;
  }
  const assets=[['badge_trim_hinge',r=>r.drawHinge(0,0)],['badge_trim_latch',r=>r.drawLatch(0,0)],['badge_trim_rivet',r=>r.drawRivet(0,0)],['badge_trim_checkpoint_key',r=>r.drawCheckpointKey(0,0)],['path_reached_rail',r=>r.drawRail(0,0,58.5,112.56,true)],['path_locked_rail',r=>r.drawRail(0,0,58.5,112.56,false)],['path_reached_joint',r=>r.drawJoint(0,0,0,true,false)],['path_locked_joint',r=>r.drawJoint(0,0,0,false,false)]];
  for(const [key,draw] of assets)raster(key,draw);
  const proof=canvas(1040,740),pc=proof.getContext('2d');pc.fillStyle='#e8decb';pc.fillRect(0,0,1040,740);pc.font='20px sans-serif';pc.fillStyle='#473526';pc.fillText('P2 editable drawing / legacy geometry comparison',20,30);
  pc.font='14px sans-serif';pc.fillText('Left: legacy reference   Right: production source.  2x raster; no screenshot pixels in exports.',20,55);
  for(const [index,state] of ['done','current','locked','section'].entries()){
   let row=[];
   for(const variant of [0,1]){
    const c=canvas(160,160),ctx=c.getContext('2d');ctx.translate(80,80);ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';
    if(!variant){const r=createLegacyReference(ctx);r.mountingTabs(0,0,r.finishGradient(0,0,30,r.hatch[state].collar),state==='locked'||state==='section');for(const a of [.25,.75,1.25,1.75])r.fastener(26.45*Math.cos(Math.PI*a),26.45*Math.sin(Math.PI*a),state==='locked'||state==='section');if(state==='section')r.sectionMarks(0,0);}
    else{const r=createPackingRenderer(ctx);r.drawHinge(0,0,state);r.drawLatch(0,0,state);r.drawRivets(0,0,state);if(state==='section')r.drawCheckpointKey(0,0);}
    row.push(ctx.getImageData(0,0,160,160).data);pc.drawImage(c,20+index*250+variant*105,95,100,100);
   }
   const changed=row[0].reduce((s,v,i)=>s+(v!==row[1][i]),0);const maxDelta=row[0].reduce((s,v,i)=>Math.max(s,Math.abs(v-row[1][i])),0);comparisons.push({kind:'badge',state,changed_channels:changed,max_channel_delta:maxDelta});pc.fillText(state+' / changed channels: '+changed,20+index*250,220);
  }
  for(const [index,key] of ['path_reached_rail','path_locked_rail','path_reached_joint','path_locked_joint'].entries()){
   const im=new Image();im.src=exports[key];await im.decode();pc.drawImage(im,35+index*250,290);pc.fillText(key,20+index*250,600);
  }
  pc.fillText('Source preserves hinge/latch back layer; rivets/checkpoint front layer. Shared discs intentionally omitted.',20,660);
  pc.fillText('PNG badges: done material sample. Editable source provides all 4 approved states. Path JSON: both materials.',20,690);
  for(const width of [390,320])for(const reached of [true,false])for(const kind of ['rail','joint']){
   const dx=width*.15,dy=width===390?112.56:92.4,row=[];
   for(const variant of [0,1]){
    const c=canvas(240,320),ctx=c.getContext('2d');ctx.translate(40,40);ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';
    if(!variant){const r=createLegacyReference(ctx);if(kind==='rail')r.legacyRail(0,0,dx,dy,reached);else r.joiningShoe(dx/2,dy/2,1.5*dx/(.765*dy),reached,false);}
    else{const r=createPackingRenderer(ctx);if(kind==='rail')r.drawRail(0,0,dx,dy,reached);else r.drawJoint(dx/2,dy/2,1.5*dx/(.765*dy),reached,false);}
    row.push(ctx.getImageData(0,0,c.width,c.height).data);
   }
   comparisons.push({kind,width,reached,changed_channels:row[0].reduce((s,v,i)=>s+(v!==row[1][i]),0),max_channel_delta:row[0].reduce((s,v,i)=>Math.max(s,Math.abs(v-row[1][i])),0)});
  }
  return {exports,measurements,comparisons,proof:proof.toDataURL()};
 });
 if(result.comparisons.some(c=>c.changed_channels!==0))throw new Error('P2 reproduction differs from legacy geometry');
 const writePng=async(file,data)=>fs.writeFile(file,Buffer.from(data.split(',')[1],'base64'));
 for(const [key,data] of Object.entries(result.exports))if(key.startsWith('badge_'))await writePng(prefix+key+'.png',data);
 await writePng(prefix+'evidence/p2-components-proof.png',result.proof);
 const geom={coordinate_space:'path_segment_2x',pixel_scale:2,reference_viewport:[390,844],start:[0,0],end:[117,225.12],control_points:[[0,110.3088],[117,114.8112]],rise_fraction:0.49,rail_offsets_x:[-9.3,9.3],glint_offset_x:-0.84,stroke_widths:{shadow:34.2,bed:30.4,inner_bed:22.2,groove:11.1,rail:4.8,glint:1.44},shadow_offset:[0,2],cap:'round',join:'round',endpoint_rule:'Use adjacent approved viewport node centers multiplied by 2. Same geometry for copper and iron; preserve sign of dx.',joint_midpoint_fraction:0.5,joint_rotation_rule:'-atan(1.5 * dx / (0.765 * dy)); local long axis crosses track tangent'};
 const manifest={pixel_scale:2,draw_units:'viewport_css_px',source_file:prefix+'source.mjs',png_state:'done; source renderer provides done/current/locked/section',png_placement:'drawImage at (parent + recompose_rect_px.xy / 2), dimensions size_px / 2; no width/720 scaling',source_sha256:createHash('sha256').update(await fs.readFile(prefix+'source.mjs')).digest('hex'),assets:{}};
 const patch={};
 for(const [key,m] of Object.entries(result.measurements)){
  const rail=key.endsWith('_rail'),reached=key.includes('reached'),pathKey=key.startsWith('path_');
  const exportFile=prefix+key+(pathKey?'.json':'.png');
  if(pathKey){const data={key,...m,geometry:rail?geom:{coordinate_space:'path_segment_2x',pixel_scale:2,unrotated_size:[40.4,16.8],anchor:[0,0],rivet_centers:[[-13.8,.8],[13.8,.8]],rotation_rule:geom.joint_rotation_rule},material:rail?{shadow:'rgba(68,48,37,.52)',bed:reached?'#af825a':'#746e66',inner_bed:reached?'#876145':'#605b55',groove:reached?'#674937':'#494641',rail:reached?'#c29764':'#74726b',glint:reached?[[0,'#d6ac77'],[.34,'#f0ca8f'],[.61,'#dcb17b'],[.82,'#ebc58c'],[1,'#d6aa74']]:'#918b80'}:{opacity:reached?.94:.82,body:reached?'#8d6a49':'#65615a',upper:reached?'#b58e62':'#7c7770',highlight:reached?'#e2bb87':'#a19b8c',slot:reached?'#704c34':'#48443f',slot_insert:reached?'#d6a46a':null,powered_insert:reached?'#f5d4a0':null},renderer:prefix+'source.mjs',draw_method:rail?'drawRail':'drawJoint',reached};await fs.writeFile(exportFile,JSON.stringify(data,null,2)+'\n');}
  const layers=key.includes('hinge')?['drawHinge']:key.includes('latch')?['drawLatch','drawCurrentLatch']:key.includes('rivet')?['drawRivet','drawRivets']:key.includes('checkpoint')?['sectionMarks']:rail?['guidePath','drawRail']:['joiningShoe','fastener'];
  patch[key]={source_file:prefix+'source.mjs',source_layers:layers,...m,export_file:exportFile,sha256:createHash('sha256').update(await fs.readFile(exportFile)).digest('hex'),evidence:prefix+'evidence/component-checks.json',status:'pending',source_gap:'可编辑源、2×导出和量实已齐；待整页双尺寸静态回拼及共用正式资产替换复验。'};
  manifest.assets[key]={...patch[key],placement_space:pathKey?'path_segment_2x':'badge_2x'};
 }
 await fs.writeFile(prefix+'manifest.json',JSON.stringify(manifest,null,2)+'\n');
 await fs.writeFile(prefix+'ledger-patch.json',JSON.stringify(patch,null,2)+'\n');
 await fs.writeFile(prefix+'evidence/component-checks.json',JSON.stringify({browser:await browser.version(),comparisons:result.comparisons,measured_exports:Object.keys(patch)},null,2)+'\n');
 console.log(JSON.stringify({exports:Object.keys(patch),measurements:result.measurements,comparisons:result.comparisons}));
}finally{await browser.close();server.close();}
