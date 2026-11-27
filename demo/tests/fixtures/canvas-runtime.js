import {readFileSync} from 'node:fs';

// Shared Canvas and deterministic clock only; no host adapter or generated bundle.
function recordingContext(){
  const calls=[];
  const record=name=>(...args)=>calls.push([name,...args]);
  const context={calls};
  for(const name of ['setTransform','transform','clearRect','fillRect','strokeRect','drawImage','beginPath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','arc','ellipse','save','restore','translate','scale','rotate','rect','clip','setLineDash','strokeText'])context[name]=record(name);
  context.fillText=(value,...args)=>calls.push(['fillText',String(value),...args]);
  context.measureText=value=>({width:String(value).length*8});
  context.createLinearGradient=(...args)=>{calls.push(['createLinearGradient',...args]);return {addColorStop:record('addColorStop')};};
  context.createRadialGradient=context.createLinearGradient;
  context.createPattern=(image,repetition)=>{calls.push(['createPattern',image,repetition]);return {image,repetition};};
  return context;
}

export function harness(){
  const context=recordingContext(),canvas={width:0,height:0,getContext:type=>type==='2d'?context:null};
  const frames=new Map(),timers=new Map();let clock=0,nextFrame=1,nextTimer=1;
  const requestFrame=fn=>{const id=nextFrame++;frames.set(id,fn);return id;};
  const cancelFrame=id=>frames.delete(id);
  const setTimer=(fn,delay)=>{const id=nextTimer++;timers.set(id,{fn,at:clock+delay});return id;};
  const clearTimer=id=>timers.delete(id);
  function flushFrame(ms=16){clock+=ms;const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(clock);}
  function advanceTimers(ms){clock+=ms;const ready=[...timers.entries()].filter(([,timer])=>timer.at<=clock);for(const [id,timer]of ready){timers.delete(id);timer.fn();}}
  return {canvas,context,frames,timers,requestFrame,cancelFrame,setTimer,clearTimer,now:()=>clock,flushFrame,advanceTimers};
}

// Renderer stubs retain the dimensions of the maintained production resources.
export function loadRendererArt(renderer){
 const manifest=JSON.parse(readFileSync(new URL('../../../assets/art/journal-native/manifest.json',import.meta.url)));
 for(const asset of manifest.assets)renderer.setArtAsset(asset.id,{width:asset.width,height:asset.height});
 renderer.setArtStatus(Object.fromEntries([...manifest.assets.map(a=>[a.id,'ready']),['journal-font','ready'],['packing-font','ready'],['storybook-font','ready']]));
}
