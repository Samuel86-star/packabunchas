import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {soundEvents} from './audio.js';
export async function exportLobbyVideo({capture,output,frames=1008,events=soundEvents,samples={}}){
if(!capture||!output)throw new Error('Usage: node export-mp4.mjs <capture-folder> <output-folder> [frames]');
const duration=frames/24,rate=24000;
await mkdir(output,{recursive:true});
const urls={...Object.fromEntries(['servo','joint','confirm','rail','cloth'].map(id=>[id,new URL('../../../assets/art/journal-source/home/handmade/working-dock/hero/audio/'+id+'.wav',import.meta.url)])),...samples};
const buffers=Object.fromEntries(await Promise.all(Object.entries(urls).map(async ([id,url])=>{
 const wav=await readFile(url);
 return [id,new Int16Array(wav.buffer,wav.byteOffset+44,(wav.length-44)/2)];
})));
function wavFile(samples){
 const wav=Buffer.alloc(44+samples.length*2);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);
 for(let i=0;i<samples.length;i++)wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),44+i*2);return wav;
}
const encode=args=>{const p=spawnSync(process.env.FFMPEG??'/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{encoding:'utf8'});if(p.status!==0)throw new Error(p.stderr);};
for(const visit of ['first','return']){
 const sound=new Float32Array(Math.ceil(duration*rate));
 for(const event of events(-1,duration,visit)){
  const offset=Math.round(event.at*rate),sample=buffers[event.id];for(let i=0;i<sample.length&&i+offset<sound.length;i++)sound[i+offset]+=sample[i]/32768*event.gain;
 }
 const wav=resolve(capture,visit+'-foley.wav');await writeFile(wav,wavFile(sound));
 encode(['-framerate','24','-i',resolve(capture,visit,'%04d.png'),'-i',wav,'-frames:v',String(frames),'-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart',resolve(output,'lobby-'+visit+'-visit-320.mp4')]);
}
encode(['-i',resolve(output,'lobby-first-visit-320.mp4'),'-i',resolve(output,'lobby-return-visit-320.mp4'),'-filter_complex','[0:v][1:v]hstack=inputs=2[v];[0:a][1:a]join=inputs=2:channel_layout=stereo[a]','-map','[v]','-map','[a]','-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',resolve(output,'lobby-first-return-320.mp4')]);
console.log(JSON.stringify({frames,duration,fps:24,individual:[320,568],comparison:[640,568],audio:'Same scene event schedule and procedural foley assets as interactive preview'}));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [capture,output,frames='1008']=process.argv.slice(2);await exportLobbyVideo({capture,output,frames:Number(frames)});
}
