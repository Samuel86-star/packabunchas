import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const repository=new URL('../../',import.meta.url);
const audit=new URL('docs/maintenance/repo-cleanup-audit.md',repository);
const archiveTag='archive-before-godot-only-cleanup';
const protectedCommit='1ffe6ed0738535a13dd0589fcb707c0a04e70511';
// Reachable history retains the original catalogues and the later relocation maps.
// Neither tree contains all media from the separately recorded protection commit.
const original='6a34c0a108251c4b13d9999b937a67ace4bab3f3';
export const relocated='a0b59ce4f3bc496b767e59b4106d324e7923fe37';
const index=await fs.readFile(audit,'utf8');
assert(index.includes(protectedCommit),'missing protection commit in the cleanup audit');
const anchors=new Map([...index.matchAll(/<a id="(archive-\d+)"><\/a>`([^`]+)` \| `([^`]+)`/g)]
 .filter(([,id,file,ref])=>ref===archiveTag).map(([,id,file])=>[file,id]));
const run=promisify(execFile);
async function git(...args){
 const {stdout}=await run('git',args,{cwd:repository,encoding:'buffer',maxBuffer:32*1024*1024,timeout:10000});
 return stdout;
}

async function resolveCommit(ref){
 try{return (await git('rev-parse','--verify','--quiet',ref+'^{commit}')).toString().trim();}
 catch(error){if(error.code===1&&!error.stderr?.length)return null;throw error;}
}
const tagged=await resolveCommit('refs/tags/'+archiveTag);
if(tagged)assert.equal(tagged,protectedCommit,'unexpected protection tag target');
export const protectedSource=tagged||await resolveCommit(protectedCommit);

function pathOf(url){
 const path=relative(fileURLToPath(repository),fileURLToPath(url)).replaceAll('\\','/');
 assert(!path.startsWith('../'),path);
 return path;
}
export function archiveLink(url,locations,base){
 const path=pathOf(url),anchor=anchors.get(path);
 assert(anchor,'missing archive entry for '+path);
 const link=new URL('#'+anchor,audit).href;
 if(locations){
  const location=locations[path];
  assert.equal(location?.path,path);
  assert.equal(location.ref,archiveTag,path);
  assert.equal(new URL(location.index,base).href,link,path);
 }
 return link;
}

export function snapshot(url,ref=original){
 return git('cat-file','blob',ref+':'+pathOf(url));
}
export async function snapshotJSON(url,ref){
 return JSON.parse(await snapshot(url,ref));
}
export function checkBytes(bytes,{sha256,width,height,bytes:length},file){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,file);
 if(length!==undefined)assert.equal(bytes.length,length,file);
 if(width!==undefined)assert.equal(bytes.readUInt32BE(16),width,file);
 if(height!==undefined)assert.equal(bytes.readUInt32BE(20),height,file);
}

export async function retiredFile(url){
 try{return await fs.readFile(url);}
 catch(error){
  if(error.code!=='ENOENT')throw error;
  return protectedSource?snapshot(url,protectedSource):null;
 }
}

// Only explicitly retired media may be verified by catalogue when the original
// protection commit is unavailable. Missing active files and Git errors must fail.
export function retiredMedia(t){
 let missing=0;
 t.after(()=>{if(missing)t.diagnostic(`${missing} retired files checked by record only (original bytes unavailable)`);});
 return async (url,record)=>{
  const path=pathOf(url);
  // The two home sheets have no recorded digest, only a width requirement.
  const sheet=/^docs\/review\/home\/design-atlas\/(states|sizes)-sheet\.png$/.test(path);
  if(!sheet)assert.match(record.sha256,/^[a-f0-9]{64}$/,path);
  const bytes=await retiredFile(url);
  if(!bytes){missing++;return;}
  if(sheet)assert.equal(bytes.readUInt32BE(16),record.width,path);
  else checkBytes(bytes,record,path);
 };
}
