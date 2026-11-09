// Generated from demo/image-resources.js by build.mjs. Do not edit.
// One visible resource set for the phase-one lab and other Promise image hosts.
// This owns image references, not filesystem/browser download caches.
function createResources({manifest,load,release=image=>image?.close?.(),onChange=()=>{}}) {
  let generation=0,destroyed=false,desired=[],entries=new Map();
  const dispose=image=>{if(image!==undefined&&image!==null)release(image);};
  function status(){
    const ready=desired.filter(id=>entries.get(id)?.state==='ready');
    const failed=desired.filter(id=>entries.get(id)?.state==='failed');
    const bytes=ready.reduce((sum,id)=>{const item=entries.get(id),spec=manifest[id];return sum+(item.image.width||spec.width||0)*(item.image.height||spec.height||0)*4;},0);
    return {phase:destroyed?'destroyed':failed.length?'failed':ready.length===desired.length?'ready':'loading',ready:ready.length,total:desired.length,progress:desired.length?ready.length/desired.length:1,failed,ids:[...desired],residentCount:ready.length,decodedRGBABytes:bytes};
  }
  function changed(){if(!destroyed)onChange(status());}
  function start(id){
    const entry={state:'loading',image:null,error:null,promise:null};entries.set(id,entry);
    // Call load synchronously so native hosts can start their current image batch
    // immediately. Promise completion is still always asynchronous.
    let request;try{request=load({...manifest[id],id});}catch(error){request=Promise.reject(error);}
    entry.promise=Promise.resolve(request).then(image=>{
      if(!image)throw Error(`No image returned for ${id}`);
      if(destroyed||entries.get(id)!==entry){dispose(image);return;}
      entry.image=image;entry.state='ready';changed();
    }).catch(error=>{
      if(destroyed||entries.get(id)!==entry)return;
      entry.state='failed';entry.error=error;changed();
    });
    return entry;
  }
  async function enter(ids){
    if(destroyed)return {ok:false,stale:true};
    if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!Object.hasOwn(manifest,id)))return {ok:false,error:Error('Unknown resource id')};
    const next=[...new Set(ids)],same=next.length===desired.length&&next.every((id,i)=>id===desired[i]);
    if(!same){
      generation++;desired=next;
      for(const [id,entry]of entries)if(!desired.includes(id)){entries.delete(id);dispose(entry.image);}
    }
    const ticket=generation;
    for(const id of desired)if(!entries.has(id))start(id);
    changed();
    await Promise.all(desired.map(id=>entries.get(id).promise));
    if(destroyed||ticket!==generation)return {ok:false,stale:true};
    const failed=desired.find(id=>entries.get(id).state==='failed');
    return failed?{ok:false,error:entries.get(failed).error}:{ok:true};
  }
  function retry(){
    if(destroyed)return Promise.resolve({ok:false,stale:true});
    for(const id of desired)if(entries.get(id)?.state==='failed')entries.delete(id);
    return enter(desired);
  }
  function destroy(){
    if(destroyed)return;destroyed=true;generation++;
    for(const entry of entries.values())dispose(entry.image);
    entries.clear();desired=[];
  }
  return {enter,retry,get:id=>entries.get(id)?.state==='ready'?entries.get(id).image:undefined,status,destroy};
}

module.exports={createResources};
