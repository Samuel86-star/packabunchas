// Only prepares a patch in /tmp. Does not modify the installed application.
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=process.argv.includes('--from-backup')
 ? '/Users/maerun/Library/Application Support/CodexBackups/wechat-devtools-sdk-console-20261022-2609231/Contents/Resources/app.asar'
 : '/Applications/wechatwebdevtools.app/Contents/Resources/app.asar';
const modulePath='js/ec47af446e9b00662a56ff4e03114ca8.js';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const archive=fs.readFileSync(app),headerText=archive.subarray(16,16+archive.readUInt32LE(12)).toString();
const index=JSON.parse(headerText),entry=index.files.js.files[modulePath.split('/')[1]],start=8+archive.readUInt32LE(4)+Number(entry.offset);
const source=archive.subarray(start,start+entry.size).toString();
assert.equal(sha(source),'72a85bafc0572da92e11b0cf94871530c0157f00c6f834c009df0a8cc26e54e1','Only the audited module version is supported');
const begin=source.indexOf('[e.default.DISPLAY_TYPES.CODECHECKER_CONSOLE]:'),end=source.indexOf('[e.default.DISPLAY_TYPES.SHOW_MINIAPP_MESSAGE]:',begin);
const old=source.slice(begin,end);
const msg='\\`${o.msg}\\`',type='\\`${o.consoleType}\\`';
assert.equal(old.split(msg).length-1,6);assert.equal(old.split(type).length-1,4);
const patch=old.replaceAll(msg,'${JSON.stringify(String(o.msg))}').replaceAll(type,'${JSON.stringify(String(o.consoleType))}');
// Use shorter, equivalent generated whitespace so the ASAR module size and every file offset stay unchanged.
const compact=patch.replaceAll('\\n    ','\\n').replaceAll('\\n      ','\\n').replaceAll('\\n        ','\\n');
let replacement=source.slice(0,begin)+compact+source.slice(end);
assert.ok(Buffer.byteLength(replacement)<=entry.size);
replacement+=' '.repeat(entry.size-Buffer.byteLength(replacement));
function load(s){
 const exports={},requests=[];
 const deps={
  './d9456d78bca59f40a85f1293c91e163d.js':{default:{DISPLAY_TYPES:new Proxy({}, {get:(_,key)=>key})}},
  './d2d45076086982bd799c7ffcbe61b97e.js':{executeScript:(target,code)=>requests.push(code)},
 };
 const require=id=>id==='licia/lazyImport'?r=>r:deps[id]||{};
 vm.runInNewContext(s,{exports,require,Date,JSON});
 return {generate(type,data){exports.default({},type,data);return requests.pop();}};
}
const original=load(source),fixed=load(replacement);
const captured=fs.readFileSync('demo/validation/sdk-preview-diagnosis/injected-console-5.js','utf8');
const announcement=captured.split('console.warn(`')[1].split('`)\n')[0];
assert.throws(()=>new vm.Script(original.generate('CODECHECKER_CONSOLE',{msg:announcement})),/missing \) after argument list/);
const messages=[announcement,'普通公告：欢迎来到星际拼客',"quotes: ' \" ` backslash \\ newline\nCR\r",'${globalThis.__injected = true}', 'line\u2028separator\u2029end',undefined];
let cases=0;
for(const type of ['CODECHECKER_CONSOLE','CODECHECKER_COMPILE_CONSOLE'])for(const consoleType of ['warning','error',undefined])for(const msg of messages){
 const code=fixed.generate(type,{msg,consoleType,simulatorBeginTime:123});const calls=[];
 const context={window:{},console:Object.fromEntries(['warn','error','log','group','groupEnd'].map(k=>[k,(...args)=>calls.push([k,...args])]))};
 new vm.Script(code).runInNewContext(context);
 const level=consoleType==='warning'?'warn':consoleType==='error'?'error':'log';
 const printed=calls.filter(c=>['warn','error','log'].includes(c[0]));
 assert.deepEqual(printed,[[level,String(msg)]]);assert.equal(context.__injected,undefined);cases++;
}
const patchedHash=sha(replacement),newHeader=headerText.replaceAll(entry.integrity.hash,patchedHash);
assert.equal(headerText.split(entry.integrity.hash).length-1,2);assert.equal(Buffer.byteLength(newHeader),Buffer.byteLength(headerText));
const result=Buffer.from(archive);Buffer.from(newHeader).copy(result,16);Buffer.from(replacement).copy(result,start);
// Check every other archive byte remains identical; the only changed ranges are the header and this module.
assert.ok(result.subarray(16+Buffer.byteLength(headerText),start).equals(archive.subarray(16+Buffer.byteLength(headerText),start)));
assert.ok(result.subarray(start+entry.size).equals(archive.subarray(start+entry.size)));
fs.writeFileSync('/tmp/wechat-sdk-console-fixed.asar',result);
fs.writeFileSync('/tmp/wechat-sdk-console-before.js',source);fs.writeFileSync('/tmp/wechat-sdk-console-after.js',replacement);
console.log(JSON.stringify({result:'PASS',cases,modulePath,originalModuleSha256:sha(source),patchedModuleSha256:patchedHash,originalArchiveSha256:sha(archive),patchedArchiveSha256:sha(result),archiveBytes:result.length,changes:'CODECHECKER_CONSOLE and CODECHECKER_COMPILE_CONSOLE string serialization only; same module size, all other file bodies unchanged'},null,2));
