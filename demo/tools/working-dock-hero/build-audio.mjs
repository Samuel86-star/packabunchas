import {writeFile,mkdir} from 'node:fs/promises';
const base=new URL('../../../assets/art/journal-source/home/handmade/working-dock/hero/audio/',import.meta.url);
await mkdir(base,{recursive:true});
const rate=24000;
const settings={servo:{duration:.7},joint:{duration:.23},confirm:{duration:.65},rail:{duration:.7},cloth:{duration:.18}};
for(const [id,{duration}]of Object.entries(settings)){
  let seed=103;const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
  let low=0;const length=Math.ceil(duration*rate),wav=Buffer.alloc(44+length*2);
  wav.write('RIFF',0);wav.writeUInt32LE(36+length*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(length*2,40);
  for(let i=0;i<length;i++){
    const t=i/rate,n=noise();low+=.065*(n-low);let v=0;
    if(id==='servo')v=(.2*Math.sin(2*Math.PI*(96*t+20*t*t))+.14*low)*Math.sin(Math.PI*t/duration)**2;
    if(id==='joint')v=(Math.sin(2*Math.PI*176*t)*.32+low*.5)*Math.exp(-27*t)*Math.min(1,t/.004);
    if(id==='confirm')v=(Math.sin(2*Math.PI*523.25*t)*.22+Math.sin(2*Math.PI*784.88*t)*.13)*Math.exp(-6*t)*Math.min(1,t/.018);
    if(id==='rail')v=Array.from({length:5},(_,k)=>{const d=t-k*.12;return d<0?0:low*.8*Math.exp(-d*65)+Math.sin(d*2*Math.PI*105)*.12*Math.exp(-d*55);}).reduce((a,b)=>a+b,0);
    if(id==='cloth')v=(low*.9+Math.sin(2*Math.PI*78*t)*.15)*Math.sin(Math.PI*t/duration)**2*Math.exp(-10*t);
    wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2);
  }
  await writeFile(new URL(id+'.wav',base),wav);
}
await writeFile(new URL('../source/audio.json',base),JSON.stringify({origin:'Original deterministic procedural foley, generated locally; no external recordings',sampleRate:rate,settings},null,2)+'\n');
