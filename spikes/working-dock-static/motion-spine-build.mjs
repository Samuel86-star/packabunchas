// Rebuild with an existing esbuild 0.25.12 installation. Normal scene builds
// verify and copy the checked-in derivative and need no extra dependency.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const upstream='demo/tools/working-dock-hero/vendor/spine-canvas.mjs';
const names=['TextureAtlas','CanvasTexture','SkeletonJson','AtlasAttachmentLoader','Skeleton','SkeletonRenderer','Physics','MixBlend','MixDirection'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function nativeSpine(){
 const [source,output,metadata]=await Promise.all([readFile(path.join(root,upstream)),readFile(path.join(here,'motion-spine-runtime.js'),'utf8'),readFile(path.join(here,'motion-spine-runtime.json'),'utf8').then(JSON.parse)]);
 if(digest(source)!==metadata.sourceSha256||digest(output)!==metadata.sha256)throw Error('Native Spine source changed; regenerate motion-spine-runtime with motion-spine-build.mjs');
 return output;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const esbuild=await import(process.env.DOCK_ESBUILD_MODULE??'esbuild');
 if(esbuild.version!=='0.25.12')throw Error('Use esbuild 0.25.12 for the recorded native Spine derivative');
 const result=await esbuild.build({stdin:{contents:`export {${names.join(',')}} from './${upstream}'`,resolveDir:root},bundle:true,format:'cjs',platform:'neutral',target:'es2020',minify:true,write:false});
 const output='// Spine Canvas 4.2.119; derived with esbuild 0.25.12. See motion-spine-LICENSE.\n'+result.outputFiles[0].text;
 await writeFile(path.join(here,'motion-spine-runtime.js'),output);
 await writeFile(path.join(here,'motion-spine-runtime.json'),JSON.stringify({upstream,version:'4.2.119',license:'demo/tools/working-dock-hero/vendor/LICENSE',build:{tool:'esbuild',version:esbuild.version,target:'es2020',exports:names},sourceSha256:digest(await readFile(path.join(root,upstream))),sha256:digest(output),bytes:Buffer.byteLength(output)},null,2)+'\n');
 console.log('Native Spine: '+Buffer.byteLength(output)+' bytes');
}
