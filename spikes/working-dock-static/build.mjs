// Build the shared client with the production converter in an isolated tree.
import {mkdtemp,mkdir,copyFile,cp,readFile,writeFile,symlink,rename,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),native=path.join(root,'spikes/wechat-minigame');
const work=await mkdtemp(path.join(tmpdir(),'static-dock-client-')),pack=path.join(work,'spikes/wechat-minigame');
await mkdir(pack,{recursive:true});
for(const name of ['demo','assets','LICENSE'])await symlink(path.join(root,name),path.join(work,name));
for(const file of ['runtime.js','game.js','game.json','project.config.json','build.mjs'])await copyFile(path.join(native,file),path.join(pack,file));
await symlink(here,path.join(work,'spikes/working-dock-static'));
const projectPath=path.join(pack,'project.config.json');
const config=JSON.parse(await readFile(projectPath,'utf8'));
config.packOptions.ignore=config.packOptions.ignore.filter(({type,value})=>type!=='folder'||!value.startsWith('dock-motion-'));
await writeFile(projectPath,JSON.stringify(config,null,2)+'\n');
execFileSync(process.execPath,[path.join(pack,'build.mjs'),'--legacy-dock'],{stdio:'inherit'});
await copyFile(path.join(here,'fixture-boot.js'),path.join(pack,'fixture-boot.js'));
const modules=JSON.parse(await readFile(path.join(pack,'tests/dock-modules.json')));
const motionHash=createHash('sha256');
for(const file of ['dock-boot.js','dock-view.js',...modules.filter(name=>name.startsWith('motion-'))])motionHash.update(await readFile(path.join(pack,file)));
const dockBuild=motionHash.digest('hex').slice(0,6).toUpperCase();
await writeFile(path.join(pack,'game.js'),`const {startFixture}=require('./fixture-boot.js');
startFixture({wx,canvas:wx.createCanvas(),requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,dockBuild:'${dockBuild}'},wx.getLaunchOptionsSync?.().query?.dock||'first').catch(error=>wx.showModal({title:'船坞加载失败',content:String(error),showCancel:false}));
`);
await copyFile(path.join(native,'tests/browser-harness.html'),path.join(pack,'tests/browser-harness.html'));
await copyFile(path.join(here,'play.html'),path.join(pack,'tests/play.html'));
const output=path.join(here,'preview');
const staging=await mkdtemp(path.join(here,'preview.building-'));
const next=path.join(staging,'next'),prior=path.join(staging,'prior');
await cp(pack,next,{recursive:true});
let hadPrior=true;
try{await rename(output,prior);}catch(error){if(error.code!=='ENOENT')throw error;hadPrior=false;}
try{await rename(next,output);}catch(error){if(hadPrior)await rename(prior,output);throw error;}
await rm(staging,{recursive:true});
await rm(work,{recursive:true});
console.log('Isolated client: '+path.join(here,'preview'));
