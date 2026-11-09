import {PHASE_ONE_ROUTE} from './route-data.js';

const prefixes={packing:'P',bridge:'B',signal:'S',jigsaw:'J',convoy:'C'};
export function createRouteCatalog(input){
  if(!Array.isArray(input)||!input.length)throw Error('Empty route');
  const seen=new Set();
  const entries=Object.freeze(input.map((item,index)=>{
    const match=/^(packing|bridge|signal|jigsaw|convoy):(\d{2})$/.exec(item?.id??'');
    if(!match||Number(match[2])<1||item.kind!==match[1]||seen.has(item.id)||item.globalNo!==index+1||!Number.isInteger(item.chapterId)||item.chapterId<1||item.localId!==prefixes[item.kind]+match[2])throw Error('Invalid route identity or order');
    if(['packing','convoy'].includes(item.kind)?item.sourceId!==item.id:item.sourceId!==null)throw Error('Invalid source identity');
    seen.add(item.id);return Object.freeze({...item});
  }));
  const byId=new Map(entries.map(e=>[e.id,e]));
  const firstUnfinished=cleared=>entries.find(e=>cleared?.[e.id]!==true)??null;
  // Unlock state only: a future dispatcher must also require an implemented level.
  const isUnlocked=(id,save)=>byId.has(id)&&(save?.cleared?.[id]===true||firstUnfinished(save?.cleared)?.id===id||(save?.current?.id===id&&!save.current.complete&&save.current.resumeOnly===true));
  const continuation=save=>save?.current&&!save.current.complete&&isUnlocked(save.current.id,save)?byId.get(save.current.id):firstUnfinished(save?.cleared);
  return Object.freeze({entries,get:id=>byId.get(id)??null,firstUnfinished,isUnlocked,continuation});
}
export const phaseOneCatalog=createRouteCatalog(PHASE_ONE_ROUTE);

const friendSources=[4,8,12,16,19,25];
const cardSources=[[3,6,9,12],[15,18,21,24],[26,27,29,30],[33,36,38,40],[42,45,48,50],[53,55,58,60]];
export const packingId=n=>`packing:${String(n).padStart(2,'0')}`;
// Derived collection ownership has no award side effects and cannot duplicate rewards.
export function collectionProgress(cleared){
  return {
    friends:friendSources.map(packingId).filter(id=>cleared?.[id]===true),
    postcards:cardSources.map((sources,index)=>{
      const fragments=sources.map(packingId),collected=fragments.filter(id=>cleared?.[id]===true);
      return {id:index+1,fragments,collected,complete:collected.length===fragments.length};
    }),
  };
}
