import {WIDTH,HEIGHT} from './smoke.mjs';
export function webHost(win,canvas){
 const ratio=win.devicePixelRatio||1;canvas.width=WIDTH*ratio;canvas.height=HEIGHT*ratio;
 const context=canvas.getContext('2d');context.scale(ratio,ratio);
 let audio,callbacks;const listeners=[];
 const on=(target,event,fn)=>{target.addEventListener(event,fn);listeners.push(()=>target.removeEventListener(event,fn));};
 const point=e=>{const r=canvas.getBoundingClientRect();return {id:e.pointerId,x:(e.clientX-r.left)*WIDTH/r.width,y:(e.clientY-r.top)*HEIGHT/r.height};};
 return {context,getItem:key=>win.localStorage.getItem(key),setItem:(key,value)=>win.localStorage.setItem(key,value),
  async playAudio(){const Audio=win.AudioContext||win.webkitAudioContext;if(!Audio)return 'unavailable';audio??=new Audio();await audio.resume();const oscillator=audio.createOscillator(),gain=audio.createGain();gain.gain.value=.015;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.06);return audio.state;},
  pauseAudio(){audio?.suspend().catch(()=>{});},
  bind(next){callbacks=next;
   on(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);callbacks.input('start',point(e));});
   on(canvas,'pointermove',e=>callbacks.input('move',point(e)));
   on(canvas,'pointerup',e=>callbacks.input('end',point(e)));
   on(canvas,'pointercancel',()=>callbacks.input('cancel'));
   on(win,'blur',()=>callbacks.hide());on(win,'pagehide',()=>callbacks.hide());on(win,'focus',()=>callbacks.show());on(win,'pageshow',()=>callbacks.show());
   on(win.document,'visibilitychange',()=>win.document.hidden?callbacks.hide():callbacks.show());
  },unbind(){listeners.splice(0).forEach(off=>off());},
 };
}
