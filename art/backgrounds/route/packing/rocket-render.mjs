/** Render fresh editable SVG geometry at its native target dimensions.
 * Usage: node rocket-render.mjs /absolute/path/to/playwright/index.mjs
 * Never loads concept art or existing raster pixels.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../../../..');
const {chromium}=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'playwright');
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({deviceScaleFactor:1});
 const manifest=JSON.parse(await fs.readFile(path.join(dir,'rocket-manifest.json'),'utf8'));
 for(const a of manifest.layers) {
  const source=path.isAbsolute(a.svg_file)?a.svg_file:path.join(root,a.svg_file);
  const target=path.isAbsolute(a.export_file)?a.export_file:path.join(root,a.export_file);
  await page.setViewportSize({width:a.size_px[0],height:a.size_px[1]});
  await page.setContent('<style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block}</style>'+await fs.readFile(source,'utf8'));
  await page.screenshot({path:target,omitBackground:true});
  a.sha256=createHash('sha256').update(await fs.readFile(target)).digest('hex');
 }
 manifest.source_sha256=createHash('sha256').update(await fs.readFile(path.join(dir,'rocket-source.svg'))).digest('hex');
 manifest.render={engine:'Chromium / Playwright',deviceScaleFactor:1,scale_raster:1,source_raster_images:0};
 await fs.writeFile(path.join(dir,'rocket-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log('Rendered native PNG layers; SHA-256 manifest updated. Refresh the keyed ledger and evidence after a re-export.');
} finally {await browser.close();}
