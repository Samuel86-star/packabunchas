import {IDLE_START,PERIOD} from './motion.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/hero/audio/',import.meta.url);
export function soundEvents(start,end,visit){
  const events=[],arm=visit==='return'?6.3:.55;
  const add=(at,id,gain)=>{if(at>start&&at<=end)events.push({at,id,gain});};
  for(const offset of [arm,...Array.from({length:Math.max(0,Math.floor((end-IDLE_START)/PERIOD)+1)},(_,n)=>IDLE_START+8+n*PERIOD)]){
    add(offset,'servo',.28);add(offset+1.6,'joint',.2);add(offset+2.2,'confirm',.22);
    if(visit==='first')add(offset+2.86,'cloth',.28);
  }
  if(visit==='return'){add(.43,'rail',.35);add(2.08,'joint',.28);add(2.18,'confirm',.16);}
  for(let n=Math.max(0,Math.floor((start-IDLE_START)/PERIOD));IDLE_START+n*PERIOD<=end;n++){
    add(IDLE_START+n*PERIOD+.08,'rail',.35);add(IDLE_START+n*PERIOD+1.72,'joint',.28);
    if(visit==='return')add(IDLE_START+n*PERIOD+1.82,'confirm',.16);
  }
  return events.sort((a,b)=>a.at-b.at);
}
export async function createSceneSound(audio,{events=soundEvents,samples={}}={}){
  const urls={...Object.fromEntries(['servo','joint','confirm','rail','cloth'].map(id=>[id,new URL(id+'.wav',source)])),...samples};
  const buffers=Object.fromEntries(await Promise.all(Object.entries(urls).map(async ([id,url])=>{
    const response=await fetch(url);if(!response.ok)throw new Error('声音素材未加载');
    return [id,await audio.decodeAudioData(await response.arrayBuffer())];
  })));
  let previous=null,oldVisit;
  function play(id,amount){const sound=audio.createBufferSource(),gain=audio.createGain();sound.buffer=buffers[id];gain.gain.value=amount;sound.connect(gain).connect(audio.destination);sound.start();}
  return {press(){play('cloth',.45);},tick(now,visit,active){
    if(previous!==null&&oldVisit===visit&&active&&now>=previous&&now-previous<.16)for(const event of events(previous,now,visit))play(event.id,event.gain);
    previous=now;oldVisit=visit;
  }};
}
