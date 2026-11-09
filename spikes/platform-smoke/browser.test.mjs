import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const root=path.dirname(fileURLToPath(import.meta.url)),files=new Set(['index.html','smoke.mjs','web-host.mjs']);
const server=createServer(async(req,res)=>{const file=(req.url??'/').split('?')[0].slice(1)||'index.html';if(!files.has(file)){res.writeHead(404).end();return;}try{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':'text/javascript');res.end(await readFile(path.join(root,file)));}catch{res.writeHead(500).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
const out=process.env.SMOKE_REPORT_DIR??'/tmp/packabunchas-platform-smoke';await mkdir(out,{recursive:true});
const errors=[],results=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 const url=`http://127.0.0.1:${server.address().port}/`;await page.goto(url);await page.waitForFunction(()=>!!window.platformSmoke);
 const read=()=>page.evaluate(()=>window.platformSmoke.inspect());
 await page.evaluate(()=>localStorage.setItem('packabunchas.rescue.stage-a.v1','untouched'));
 const cdp=await context.newCDPSession(page);
 async function touch(type,x,y){const box=await page.locator('canvas').boundingBox();await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:box.x+x*box.width/320,y:box.y+y*box.height/480,id:1}]});}
 await touch('touchStart',100,200);await touch('touchMove',160,260);await touch('touchEnd');
 assert.equal((await read()).x,140);assert.equal((await read()).commits,1);
 await page.waitForFunction(()=>window.platformSmoke.inspect().audio==='running');results.push('real-CDP-touch-and-WebAudio-resume');
 assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.stage-a.v1')),'untouched');results.push('isolated-storage-key');
 await page.reload();await page.waitForFunction(()=>!!window.platformSmoke);assert.equal((await read()).x,140);assert.equal((await read()).commits,1);results.push('real-page-reload');
 await touch('touchStart',160,260);await touch('touchMove',210,310);
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal((await read()).drag,null);assert.equal((await read()).audio,'paused');
 await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await touch('touchEnd');assert.equal((await read()).commits,1);results.push('injected-background-event-cancels-pending-drag');
 await touch('touchStart',160,260);await touch('touchMove',200,300);await touch('touchCancel');assert.equal((await read()).commits,1);results.push('real-CDP-touch-cancel');
 await page.screenshot({path:path.join(out,'canvas-smoke.png')});
 await page.evaluate(()=>localStorage.setItem('packabunchas.platform-smoke.v1','{broken'));await page.reload();await page.waitForFunction(()=>!!window.platformSmoke);assert.equal((await read()).storage,'read-blocked');await touch('touchStart',100,200);await touch('touchMove',160,260);await touch('touchEnd');assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.platform-smoke.v1')),'{broken');results.push('corrupt-smoke-save-preserved');
 assert.deepEqual(errors,[]);
 const report={passed:true,browser:await browser.version(),viewport:'390x844',results,errors,limits:['Desktop Chromium mobile viewport, not Android WebView or iOS WKWebView','Background event injected; real OS suspend not verified','WebAudio running state verified; audible output not human-checked','No Douyin IDE/device run']};
 await writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
