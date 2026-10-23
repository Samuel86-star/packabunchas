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
   const {orient}=await import('/demo/core.js'),{cellContourCommands}=await import('/demo/render.js'),{paintCrewSample}=await import('/demo/crew-l-sample.js'),{paintFamilyMaterial}=await import('/demo/crew-family-materials.js');
   const {LINKED_CAMPAIGN_LEVELS}=await import('/demo/linked-campaign-data.js');
   const key=c=>c.map(p=>p.join(',')).sort().join(';'),canonical=p=>p.color[0]+[0,1,2,3].map(r=>key(orient(p.cells,r))).sort()[0];
   const pieces=[...new Map(LINKED_CAMPAIGN_LEVELS.flatMap(l=>l.pieces).map(p=>[canonical(p),p])).values()],checks=[];
   for(const piece of pieces)for(let r=0;r<4;r++)for(const u of [18,31]){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=300;
    const c=canvas.getContext('2d'),cells=orient(piece.cells,r);c.globalAlpha=.5;
    const shape=cellContourCommands(cells,u),painted=paintCrewSample(c,piece,cells,shape,u,{selected:true})||paintFamilyMaterial(c,piece,cells,shape,u,{selected:true});
    for(let y=0;y<3;y++)for(let x=0;x<3;x++){
     const alpha=c.getImageData((x+.5)*u,(y+.5)*u,1,1).data[3],occupied=cells.some(p=>p[0]===x&&p[1]===y);
     checks.push({id:piece.id,r,u,x,y,painted,alpha,occupied,restoredAlpha:c.globalAlpha});
    }
   }
   return checks;
  });
  for(const p of pixels){assert(p.painted);assert.equal(p.restoredAlpha,.5);assert(p.occupied?p.alpha>=120&&p.alpha<250:p.alpha===0,JSON.stringify(p));}
  for(let r=0;r<4;r++){await page.screenshot({path:`${out}/${width}-${r}.png`,fullPage:true});await page.locator('#turn').click();}
  const partners=await page.locator('#partner option').count();assert.equal(partners,10);
  for(let i=0;i<partners;i++){
   await page.locator('#partner').selectOption(String(i));assert.equal(await page.evaluate(()=>render_material_sample_state().partner),i);
   await page.locator('#after').screenshot({path:`${out}/${width}-partner-${i}.png`});
  }
  await page.locator('#actual').click();assert.equal(await page.evaluate(()=>render_material_sample_state().enlarged),false);
  await page.locator('#selected').check();assert.equal(await page.evaluate(()=>render_material_sample_state().selected),true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`${out}/${width}-actual-selected.png`,fullPage:true});await page.close();
 }
 assert.deepEqual(errors,[]);
 const report={passed:true,viewports:2,partnerVariants:10,rosterOrientations:8,pixelChecks:1440,errors};
 await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
