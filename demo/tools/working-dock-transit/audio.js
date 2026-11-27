import {createSceneSound as createSound} from '../working-dock-hero/audio.js';
import {workStart,cartStart,PERIOD,CART_PERIOD,CART_JOINT,TRANSIT_PERIOD,transitStart} from './motion.js';
export const samples={voyage:new URL('../../../assets/art/journal-source/home/handmade/working-dock/transit/voyage.wav',import.meta.url)};
export function soundEvents(start,end,visit){
 const events=[];
 function repeats(first,period,id,gain){
  const next=Math.max(0,Math.floor((start-first)/period));
  for(let n=next;first+n*period<=end;n++){
   const at=first+n*period;if(at>start)events.push({at,id,gain});
  }
 }
 const work=workStart(visit),cart=cartStart(visit);
 repeats(work,PERIOD,'servo',.28);
 repeats(work+1.6,PERIOD,'joint',.2);
 repeats(work+2.2,PERIOD,'confirm',.22);
 if(visit==='first'&&work+2.86>start&&work+2.86<=end)events.push({at:work+2.86,id:'cloth',gain:.28});
 repeats(cart+.08,CART_PERIOD,'rail',.35);
 repeats(cart+CART_JOINT,CART_PERIOD,'joint',.28);
 if(visit==='return')repeats(cart+CART_JOINT+.10,CART_PERIOD,'confirm',.16);
 repeats(transitStart(visit)+1.2,TRANSIT_PERIOD,'voyage',.12);
 return events.sort((a,b)=>a.at-b.at);
}
export function createSceneSound(audio){return createSound(audio,{events:soundEvents,samples});}
