import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
const dest=process.env.DOCK_CART_CAPTURE??'/tmp/dock-cart-review';await mkdir(dest,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:500,height:1000},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const session=await page.context().newCDPSession(page);await session.send('Network.enable');await session.send('Network.setCacheDisabled',{cacheDisabled:true});
  await page.goto('http://127.0.0.1:8774/demo/tools/working-dock-cart/?view=stage&size=320&at=0');
  await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.querySelector('#status').textContent.includes('失败'));
  assert.equal(await page.locator('body').getAttribute('data-ready'),'true',JSON.stringify(errors));
  const metrics=await page.evaluate(()=>{
    const c=cartPreview.sourceCanvas,ctx=c.getContext('2d');
    const read=time=>{cartPreview.seek(time);return ctx.getImageData(0,0,c.width,c.height).data;};
    const base=read(0),samples=[read(.5),read(1.6),read(2.7),read(3.69)];
    function changes(a,b,[x,y,w,h]){let n=0;for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){const i=(row*c.width+col)*4;if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>4)n++;}return n;}
    const props=[[150,330,160,80],[630,370,180,80],[680,640,180,100],[150,1110,250,100],[590,1230,260,130],[100,805,290,110]];
    const stable=props.map(box=>Math.max(...samples.map(sample=>changes(base,sample,box))));
    const hiddenStart=changes(base,samples[0],[600,790,341,640]),hiddenEnd=changes(base,samples[3],[600,790,341,640]);
    const moving=changes(base,samples[1],[650,850,291,440]);
    return {stable,hiddenStart,hiddenEnd,moving};
  });
  assert.ok(metrics.stable.every(n=>n===0),JSON.stringify(metrics));assert.equal(metrics.hiddenStart,0);assert.equal(metrics.hiddenEnd,0);assert.ok(metrics.moving>300);
  for(const [time,name]of [[1.2,'side'],[1.85,'bend'],[2.65,'near'],[3.3,'behind-sign']]){await page.evaluate(t=>cartPreview.seek(t),time);await page.locator('canvas').screenshot({path:resolve(dest,name+'-320.png')});}
  for(const size of ['390','430']){await page.locator('#size').selectOption(size,{force:true});await page.evaluate(()=>cartPreview.seek(2.65));await page.locator('canvas').screenshot({path:resolve(dest,'near-'+size+'.png')});}
  await page.locator('#size').selectOption('320',{force:true});await page.locator('#reduce').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
  const calm=await page.locator('canvas').evaluate(c=>c.toDataURL());await page.evaluate(()=>cartPreview.seek(22));assert.equal(await page.locator('canvas').evaluate(c=>c.toDataURL()),calm);await page.locator('#reduce').evaluate(el=>{el.checked=false;el.dispatchEvent(new Event('change'));});
  const frames=Number(process.env.DOCK_CART_FRAMES??0);
  if(frames)for(const view of ['phone','large']){
    await page.locator('#view').selectOption(view,{force:true});const dir=resolve(dest,view);await mkdir(dir,{recursive:true});
    for(let frame=0;frame<frames;frame++){
      const png=await page.evaluate(t=>{cartPreview.seek(t);return document.querySelector('canvas').toDataURL().split(',')[1];},frame/30);
      await writeFile(resolve(dir,`${String(frame).padStart(4,'0')}.png`),Buffer.from(png,'base64'));
    }
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({metrics,frames,scope:'independent cart only',captures:dest}));
}finally{await browser.close();}
