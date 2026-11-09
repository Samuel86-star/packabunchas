import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.resolve(process.argv[2]??'/tmp/packabunchas-platform-smoke');
await mkdir(path.join(out,'web'),{recursive:true});await mkdir(path.join(out,'douyin'),{recursive:true});
for(const file of ['index.html','smoke.mjs','web-host.mjs'])await copyFile(path.join(root,file),path.join(out,'web',file));
const core=await readFile(path.join(root,'smoke.mjs'),'utf8'),host=await readFile(path.join(root,'tt-host.mjs'),'utf8');
// Only these two owned modules are bundled; no dependency installation or engine.
const bundle=[core,host].map(s=>s.replace(/^import .*;\n/gm,'').replace(/^export /gm,'')).join('\n')+'\nstartSmoke(ttHost(tt));\n';
await writeFile(path.join(out,'douyin/game.js'),bundle);
await writeFile(path.join(out,'douyin/game.json'),JSON.stringify({deviceOrientation:'portrait'},null,2));
await writeFile(path.join(out,'douyin/project.config.json'),JSON.stringify({description:'Isolated Canvas host smoke; no production save',setting:{es6:true}},null,2));
const n=2646,wav=Buffer.alloc(44+n*2);wav.write('RIFF');wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(44100,24);wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(1000*Math.sin(i*2*Math.PI*440/44100)*(1-i/n)),44+i*2);
await writeFile(path.join(out,'douyin/tone.wav'),wav);
execFileSync(process.execPath,['--check',path.join(out,'douyin/game.js')]);
const report={web:'source package; browser validation separate',douyin:'source bundle syntax checked; IDE/device not run',android:'not compiled',ios:'not compiled',sharedCoreSha256:createHash('sha256').update(core).digest('hex')};
await writeFile(path.join(out,'build-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({out,...report}));
