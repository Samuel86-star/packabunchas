import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {buildMotion} from './motion-build.mjs';
import {dockFrame} from '../../demo/tools/working-dock-transit/motion.js';
import {createTrack,cartPose} from '../../demo/tools/working-dock-cart/rig.js';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
test('native build preserves transit timing, original artwork and four-wheel geometry',async()=>{
 const pack=await mkdtemp(path.join(tmpdir(),'native-motion-test-'));
 try{
  const result=await buildMotion({root,pack,here}),require=createRequire(path.join(pack,'entry.cjs'));
  const native=require('./motion-timeline.js');
  assert((await stat(path.join(pack,'motion-spine.js'))).size<140000,'Native Spine must remain trimmed');
  assert.deepEqual(Object.keys(require('./motion-spine.js')).sort(),['TextureAtlas','CanvasTexture','SkeletonJson','AtlasAttachmentLoader','Skeleton','SkeletonRenderer','Physics','MixBlend','MixDirection'].sort());
  for(const visit of ['first','return'])for(const reduced of [false,true])for(let frame=0;frame<=1920;frame++)assert.deepEqual(native.dockFrame(frame/24,visit,reduced),dockFrame(frame/24,visit,reduced));
  const nativeCart=require('./motion-cart-rig.js'),config=require('./motion-data.js').cart;
  const a=createTrack(config),b=nativeCart.createTrack(config);
  for(let i=0;i<=100;i++)assert.deepEqual(nativeCart.cartPose(b,config,i/100),cartPose(a,config,i/100));
  for(const {name}of result.subpackages){
   const files=await readdir(path.join(pack,name));
   const bytes=(await Promise.all(files.map(async file=>(await stat(path.join(pack,name,file))).size))).reduce((a,b)=>a+b,0);assert(bytes<2*1024**2);
   for(const asset of JSON.parse(await readFile(path.join(pack,name,'manifest.json'))).filter(a=>!a.derived))assert.deepEqual(await readFile(path.join(pack,asset.target)),await readFile(path.join(root,asset.source)));
  }
  for(const module of result.modules){
   const source=await readFile(path.join(pack,module),'utf8');require('./'+module);
   assert(!/document\.|location\.|fetch\(|new Image\(|new URL\(/.test(source),module+' depends on browser globals');
  }
 }finally{await rm(pack,{recursive:true,force:true});}
});
