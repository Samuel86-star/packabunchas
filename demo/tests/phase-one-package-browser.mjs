import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, realpath, stat, mkdir, writeFile} from 'node:fs/promises';
import {resolve, extname, sep, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

// Serve only the generated tree. Neither repository fallback nor SPA fallback
// can hide a missing dynamic import, image or incorrect deployment-relative URL.
const root=await realpath(resolve(process.env.SLICE_PACKAGE_DIR??'/tmp/packabunchas-phase-one'));
const output=resolve(process.env.SLICE_SCREEN_DIR??'/tmp/packabunchas-phase-one-browser');
assert(!output.startsWith(root+sep)&&output!==root,'Screenshots must stay outside the package');
await mkdir(output,{recursive:true});
const prefix='/preview/phase-one-build/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2'};
const missing=[];
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  let path=resolve(root,pathname.slice(prefix.length)||'index.html');
  if(!path.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  if((await stat(path)).isDirectory())path=join(path,'index.html');
  const canonical=await realpath(path);
  if(!canonical.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  const bytes=await readFile(canonical);
  res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream','cache-control':'no-store'});res.end(bytes);
 }catch{
  missing.push(req.url);res.writeHead(404);res.end();
 }
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin=`http://127.0.0.1:${server.address().port}`,deployment=origin+prefix;
try{
 // Verify that the package's top-level entry works before exercising all five
 // games through the same regression suite used against repository sources.
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(deployment);
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).ready);
  assert.equal(new URL(page.url()).pathname,prefix+'demo/phase-one/');
 }finally{await browser.close();}
 const suites=[
  {name:'five-station',script:'phase-one-slice-browser.mjs',env:{SLICE_URL:deployment+'demo/phase-one/',SLICE_SCREEN_DIR:output}},
  {name:'opening-sixteen-and-practice',script:'phase-one-opening-browser.mjs',env:{OPENING_URL:deployment+'demo/phase-one/opening.html',OPENING_SCREEN_DIR:join(output,'opening')}},
 ];
 for(const suite of suites){
  const script=fileURLToPath(new URL(suite.script,import.meta.url));
  const exitCode=await new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[...process.execArgv,script],{stdio:'inherit',env:{...process.env,...suite.env,SLICE_REQUIRE_PREFIX:deployment}});
   child.once('error',reject);child.once('exit',(code,signal)=>resolve(signal?1:code));
  });
  assert.equal(exitCode,0,`Packaged ${suite.name} browser regression failed`);
 }
 assert.deepEqual(missing,[],'Package server received missing file requests');
 const report={packageRoot:root,deploymentPrefix:prefix,suites:suites.map(s=>s.name),screenshots:output,missingRequests:missing,passed:true,nativeDevice:false};
 await writeFile(join(output,'package-verification.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
