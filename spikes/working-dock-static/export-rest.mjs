// Repaint the optional native scene at its starting pose when the art/rig changes.
// Run after building the isolated legacy preview. Exports scenery at master size.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const built=new URL('./preview/',import.meta.url);
const require=createRequire(new URL('motion-scene.js',built));
const files=require('./tests/dock-modules.json').filter(name=>name.startsWith('motion-'));
const sources=Object.fromEntries(await Promise.all(files.map(async name=>[name,await readFile(new URL(name,built),'utf8')])));
const textures=['dock-assets/stage.jpg',...Object.values(require('./motion-assets.js'))];
const images=Object.fromEntries(await Promise.all(textures.map(async name=>[
  name,'data:image/'+(name.endsWith('.jpg')?'jpeg':'png')+';base64,'+await readFile(new URL(name,built),'base64'),
])));
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});
try{
  const page=await browser.newPage();
  const png=await page.evaluate(async({sources,images})=>{
    const modules=new Map(),bitmaps=new Map();
    function load(name){
      if(!modules.has(name)){
        const mod={exports:{}};modules.set(name,mod);
        new Function('module','exports','require',sources[name])(mod,mod.exports,id=>load(id.slice(2)));
      }
      return modules.get(name).exports;
    }
    function image(path){
      if(!bitmaps.has(path)){
        const img=new Image();img.src=images[path];bitmaps.set(path,img.decode().then(()=>img));
      }
      return bitmaps.get(path);
    }
    const make=({width,height})=>Object.assign(document.createElement('canvas'),{width,height});
    const canvas=make({width:941,height:1672}),ctx=canvas.getContext('2d');
    const scene=await load('motion-scene.js').createMotionScene({wx:{createOffscreenCanvas:make},image});
    ctx.drawImage(await image('dock-assets/stage.jpg'),0,0);
    scene.draw(ctx,0,'first');
    return canvas.toDataURL('image/png').split(',')[1];
  },{sources,images});
  const output=process.argv[2]??fileURLToPath(new URL('../../assets/art/journal-source/loading/brass-compass/dock-rest.jpg',import.meta.url));
  execFileSync('python3',['-c',`import io,sys
from PIL import Image
Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB').save(sys.argv[1],quality=92,subsampling=1,optimize=True)`,output],{input:Buffer.from(png,'base64')});
}finally{await browser.close();}
