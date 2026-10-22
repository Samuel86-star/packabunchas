// Read-only regression probe for the locally installed Devtools. No app/game files changed.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const archive='/Applications/wechatwebdevtools.app/Contents/Resources/app.asar';
const bytes=fs.readFileSync(archive), index=JSON.parse(bytes.subarray(16,16+bytes.readUInt32LE(12))), base=8+bytes.readUInt32LE(4);
const evidence=[];
function read(name){let entry=index;for(const part of name.split('/'))entry=entry.files[part];const b=bytes.subarray(base+Number(entry.offset),base+Number(entry.offset)+entry.size);evidence.push({path:archive+'!/'+name,sha256:crypto.createHash('sha256').update(b).digest('hex')});return b.toString();}
function load(source,dependencies){const exports={};const require=id=>id==='licia/lazyImport'?r=>r:dependencies[id];vm.runInNewContext(source,{exports,require,URL,URLSearchParams,console});return exports;}
const parserSource=read('js/7141d70a632001bdddb65e5d63d2ac25.js');
const parser=load(parserSource,{'licia/query':{parse:s=>Object.fromEntries(new URLSearchParams(s))}});
const incoming='http://127.0.0.1:63013/game/s0/_sessionId/simulator-app-session-s0/__WORKER__/worker.js?libName=WAAccelerateWorker.js';
const parsed=parser.parsedUrl(incoming,'game/s0/_sessionId/simulator-app-session-s0');
assert.equal(parsed.query.libName,'WAAccelerateWorker.js');
assert.equal(parsed.subPath,'__WORKER__/worker.js');
const service=read('js/8200c33fc6adfcc87f94ac822aa8ec4a.js');
const method=service.slice(service.indexOf('async serveGameAppservice(e,'),service.indexOf('async serveContextFrame('));
const receiver=vm.runInNewContext('({'+method+'})');
receiver.simulatorHttpService={address:'http://127.0.0.1:63013'};
receiver.buildProxyContext=async(req,url)=>({parsedUrl:new URL(url)});
receiver.goGameAppservice=async ctx=>ctx;
const context=await receiver.serveGameAppservice({},parsed,'simulator-app-session-s0');
assert.equal(context.parsedUrl.searchParams.get('libName'),null);
const builderSource=read('js/8fd55709f2317870f49b21a86699363d.js');
let extra;
const builder=load(builderSource,{
 './81c46357d80e2950788d08817f0c4ec5.js':{getCompiler:async()=>({})},
 './258957e74a072378e3d78e06fcb8d0ec.js':{default:async(project,config,options)=>{extra=options.extraLibName;return 'SDK worker bundle';}},
 './bbc40b04beebca136d5e82128424ed3f.js':{cacheify:()=>fn=>fn},
 './a9f50426039750b626634aa3647c583b.js':{CacheKey:{gameWorkerBundle:'probe'}},
 './8a1df50dfefa31f896a8ec05bb9dc17a.js':{notifyLargeFiles(){},notifyIgnoreFiles(){}},
 './2f24773d8968379364125e0c94dfcc35.js':{getWxConfig:async()=>({})},
 './ba35e99736ed1f3eac389e64b85cd0be.js':{getGameAppConfigCached:async()=>JSON.parse(fs.readFileSync('spikes/wechat-minigame/game.json'))},
 './f4a680da115bad4f9741adfe03a0b1f0.js':{PUBLIC_LIB_VERSION_CONST_MAP:{dev:'dev'}},
});
await assert.rejects(builder.getGameWorkerBundleCached({}, {extraLibName:context.parsedUrl.searchParams.get('libName')}),/worker path empty/);
assert.equal(await builder.getGameWorkerBundleCached({}, {extraLibName:parsed.query.libName}),'SDK worker bundle');
assert.equal(extra,'WAAccelerateWorker.js');
console.log(JSON.stringify({result:'PASS',incoming,parsed:JSON.parse(JSON.stringify(parsed)),rewritten:context.parsedUrl.href,withoutQuery:'worker path empty',withQuery:'SDK worker branch, no project workers required',scope:'Actual installed parser, serveGameAppservice method and builder; dependencies stubbed. Not a phone test.',evidence},null,2));
