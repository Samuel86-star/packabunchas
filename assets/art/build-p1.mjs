// Main-package bootstrap only. sips/pngquant are build tools, not runtime dependencies.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertResourceBudget} from './resource-budget.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'p1');mkdirSync(out,{recursive:true});
const specs=[
 {id:'icon',source:'source/p1/icon.png',size:512},
 {id:'loading-plate',source:'source/loading/paper-ship.png',size:1280},
 {id:'loading-button',source:'journal-source/home/handmade/ui-components.png',size:600,crop:[265,825,950,60]},
];
const assets=[];
for(const spec of specs){
 const source=path.join(root,spec.source),target=path.join(out,spec.id+'.png'),scaled=target+'.scaled.png';
 if(spec.crop){const [h,w,y,x]=spec.crop;execFileSync('sips',['--cropToHeightWidth',String(h),String(w),'--cropOffset',String(y),String(x),source,'--out',scaled],{stdio:'pipe'});}
 execFileSync('sips',['-Z',String(spec.size),spec.crop?scaled:source,'--out',scaled],{stdio:'pipe'});
 execFileSync('pngquant',['--quality=70-100','--speed=1','--strip','--force','--output',target+'.tmp',scaled]);unlinkSync(scaled);
 const data=readFileSync(target+'.tmp'),width=data.readUInt32BE(16),height=data.readUInt32BE(20);
 assets.push({id:spec.id,file:spec.id+'.png',source:'../'+spec.source,width,height,bytes:data.length,decodedRGBABytes:width*height*4,sha256:createHash('sha256').update(data).digest('hex')});
}
const manifest={version:7,encoding:'sips crop/scale; pngquant 70–100; blank bootstrap art only',assets,totalBytes:assets.reduce((n,a)=>n+a.bytes,0),estimatedDecodedRGBABytes:assets.reduce((n,a)=>n+a.decodedRGBABytes,0)};
assertResourceBudget({imageBytes:manifest.totalBytes,decodedRGBABytes:manifest.estimatedDecodedRGBABytes});
for(const a of assets)renameSync(path.join(out,a.file+'.tmp'),path.join(out,a.file));
writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(`Bootstrap: ${manifest.totalBytes} B`);
