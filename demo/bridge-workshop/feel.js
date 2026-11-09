import {createSound} from '../sound.js';
// Every hand-made decision gets a tick: a material sound from the shared engine
// plus a short haptic pulse. A 3D puzzle feels handled because nothing is silent.
export function createFeel(){
 let sound=null,ctx=null,dead=false;
 const ensure=()=>{
  if(dead)return null;
  if(sound)return sound;
  try{
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!AC)return null;
   ctx=new AC();
   sound=createSound({createContext:()=>ctx,onError:()=>{dead=true;}});
   sound.setEnabled(true);
  }catch{dead=true;sound=null;}
  return sound;};
 const tick=kind=>{const s=ensure();if(!s)return;try{s.activate();s.play(kind);}catch{}};
 const buzz=ms=>{try{navigator.vibrate?.(ms);}catch{}};
 return{
  pick(){tick('pick');buzz(8);},
  rotate(){tick('rotate');buzz(6);},
  drop(){tick('drop');buzz(14);},
  reject(){tick('reject');buzz([14,45,14]);},
  hint(){tick('hint');buzz(8);},
  win(){tick('full');buzz([20,60,20]);},
  ui(){tick('ui');buzz(5);},
  setEnabled(v){const s=ensure();if(s)s.setEnabled(!!v);},
  destroy(){try{ctx?.close?.();}catch{}}};
}
