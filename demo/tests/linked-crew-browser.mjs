import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.LINKED_OUT??'/tmp/crew-lab',browser=await chromium.launch(),errors=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height]of [[960,900],[375,812]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8766/demo/crew-material-lab.html');
  await page.waitForFunction(()=>window.render_material_sample_state?.().status.every(x=>x==='ready'));
  const pixels=await page.evaluate(async()=>{
   const {orient}=await import('/demo/core.js'),{cellContourCommands}=await import('/demo/render.js'),{paintCrewSample}=await import('/demo/crew-l-sample.js');
   const piece={color:['#cdbbff','#9173ce'],cells:[[0,0],[1,0],[0,1],[0,2]]},checks=[];
   for(let r=0;r<4;r++){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=300;
    const c=canvas.getContext('2d'),cells=orient(piece.cells,r),u=64;c.globalAlpha=.5;
    const painted=paintCrewSample(c,piece,cells,cellContourCommands(cells,u),u,{selected:true});
    for(let y=0;y<3;y++)for(let x=0;x<3;x++){
     const alpha=c.getImageData((x+.5)*u,(y+.5)*u,1,1).data[3],occupied=cells.some(p=>p[0]===x&&p[1]===y);
     checks.push({r,x,y,painted,alpha,occupied,restoredAlpha:c.globalAlpha});
    }
   }
   return checks;
  });
  for(const p of pixels){assert(p.painted);assert.equal(p.restoredAlpha,.5);assert(p.occupied?p.alpha>=120&&p.alpha<250:p.alpha===0,JSON.stringify(p));}
  for(let r=0;r<4;r++){await page.screenshot({path:`${out}/${width}-${r}.png`,fullPage:true});await page.locator('#turn').click();}
  await page.locator('#actual').click();assert.equal(await page.evaluate(()=>render_material_sample_state().enlarged),false);
  await page.locator('#selected').check();assert.equal(await page.evaluate(()=>render_material_sample_state().selected),true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`${out}/${width}-actual-selected.png`,fullPage:true});await page.close();
 }
 assert.deepEqual(errors,[]);
 const report={passed:true,viewports:2,orientations:8,pixelChecks:72,errors};
 await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
