import {writeFile} from 'node:fs/promises';
const rate=24000,duration=6.2,count=Math.round(duration*rate),wav=Buffer.alloc(44+count*2);
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40);
let seed=7861,low=0,slow=0;
for(let i=0;i<count;i++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;const t=i/rate,n=seed/2147483648-1;
 low+=.10*(n-low);slow+=.012*(n-slow);
 const e=Math.sin(Math.PI*t/duration)**2;
 const value=e*(.32*(low-slow)+.07*Math.sin(2*Math.PI*(65*t+1.2*t*t))+.045*Math.sin(2*Math.PI*(97*t-.7*t*t))+.012*e*Math.sin(2*Math.PI*530*t));
 wav.writeInt16LE(Math.round(value*32767),44+i*2);
}
await writeFile(new URL('../../../assets/art/journal-source/home/handmade/working-dock/transit/voyage.wav',import.meta.url),wav);
await writeFile(new URL('../../../assets/art/journal-source/home/handmade/working-dock/transit/source/audio.json',import.meta.url),JSON.stringify({origin:'Original deterministic synthesis; no external recordings',sampleRate:rate,duration,character:'Soft filtered air, slow low resonances and restrained high partial; envelope begins and ends at zero'},null,2)+'\n');
