// Production exports only: source artwork stays intact. Requires the local HTTP server and Playwright.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {tmpdir,homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
let sharp;try{sharp=require(process.env.SHARP_PATH||'sharp');}catch{sharp=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
import { createHash } from 'node:crypto';
const root = new URL('../../', import.meta.url);
const output = new URL(
  'assets/art/journal-source/starport-convoy/runtime/',
  root,
);
const base = process.env.CONVOY_ORIGIN || 'http://127.0.0.1:8777/';
const inputs = [
  'play-single',
  'home-ui',
  'friends-ui',
  'settings-panel',
  'cabin-complete',
  'washes',
].map((name) => ({ name, path: `assets/art/journal-native/${name}.png` }));
// The formal journal package retired these atlases. Recreate only the
// convoy export input from retained originals using the authored old recipe.
// No obsolete PNG is copied back into any production resource directory.
Object.assign(inputs.find(a=>a.name==='play-single'),{path:'assets/art/journal-source/play/handmade/single-ui.png',prepare:{width:941,height:1672,maxEdge:1024,keepRegions:[[300,65,340,90],[160,435,620,370],[325,872,294,56],[0,988,941,417],[25,1456,293,146]]}});
Object.assign(inputs.find(a=>a.name==='cabin-complete'),{path:'assets/art/journal-source/play/handmade/cabin-complete.png',prepare:{maxEdge:768}});
// The convoy still uses the former blank button/plaque layout. Recreate its
// input from that retained source, never from the independently updated lobby.
Object.assign(inputs.find(a=>a.name==='home-ui'),{path:'assets/art/journal-source/home/handmade/ui-components.png',prepare:{width:941,height:1672,maxEdge:960,keepRegions:[[130,35,680,270],[66,286,814,650],[60,950,825,265],[26,1225,890,390]]}});
async function exportInput(input){
  if(!input.prepare)return null;
  const directory=await mkdtemp(path.join(tmpdir(),'convoy-art-'));
  try{
    const source=fileURLToPath(new URL(input.path,root)),spec=input.prepare;let image=sharp(source);
    if(spec.keepRegions){const layers=[];for(const [left,top,width,height]of spec.keepRegions)layers.push({input:await sharp(source).extract({left,top,width,height}).png().toBuffer(),left,top});image=sharp(await sharp({create:{width:spec.width,height:spec.height,channels:4,background:'#0000'}}).composite(layers).png().toBuffer());}
    const scaled=path.join(directory,'scaled.png'),encoded=path.join(directory,'export.png');
    await image.resize({width:spec.maxEdge,height:spec.maxEdge,fit:'inside',withoutEnlargement:true}).png().toFile(scaled);
    execFileSync('pngquant',['--quality=45-85','--nofs','--speed=3','--strip','--force','--output',encoded,scaled],{stdio:'pipe'});
    return 'data:image/png;base64,'+(await readFile(encoded)).toString('base64');
  }finally{await rm(directory,{recursive:true,force:true});}
}
// Only the round navigation control is used from this large atlas.
Object.assign(
  inputs.find((a) => a.name === 'friends-ui'),
  { crop: [232, 1374, 112, 112], width: 112 },
);
inputs.push(
  {
    name: 'boat-hull',
    path: 'assets/art/journal-source/starport-convoy/boat-hull.png',
    crop: [69, 144, 1342, 790],
    width: 256,
  },
  {
    name: 'cargo-crate',
    path: 'assets/art/journal-source/starport-convoy/cargo-crate.png',
    crop: [105, 94, 1044, 1083],
    width: 192,
  },
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const manifest = [];
try {
  const page = await browser.newPage();
  await page.goto(new URL('demo/starport-convoy/', base).href);
  for (const input of inputs) {
    console.log(input.name);
    const prepared=await exportInput(input);
    const encoded = await page.evaluate(
      async ({ input, base, prepared }) => {
        const image = new Image();
        image.src = prepared || new URL(input.path, base).href;
        await image.decode();
        const crop = input.crop || [0, 0, image.width, image.height];
        const canvas = document.createElement('canvas');
        canvas.width = input.width || image.width;
        canvas.height = Math.round((canvas.width * crop[3]) / crop[2]);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, ...crop, 0, 0, canvas.width, canvas.height);
        return {
          data: canvas.toDataURL('image/webp', 0.92).split(',')[1],
          width: canvas.width,
          height: canvas.height,
        };
      },
      { input, base, prepared },
    );
    const bytes = Buffer.from(encoded.data, 'base64'),
      source = await readFile(new URL(input.path, root));
    await writeFile(new URL(input.name + '.webp', output), bytes);
    manifest.push({
      ...input,
      file: input.name + '.webp',
      width: encoded.width,
      height: encoded.height,
      bytes: bytes.length,
      sourceSha256: createHash('sha256').update(source).digest('hex'),
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  await writeFile(
    new URL('manifest.json', output),
    JSON.stringify(
      {
        method:
          'Chromium Canvas export, WebP quality 0.92; source art unchanged',
        assets: manifest,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify(
      {
        images: manifest.length,
        bytes: manifest.reduce((n, a) => n + a.bytes, 0),
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
