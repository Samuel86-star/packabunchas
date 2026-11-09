import {WIDTH,HEIGHT} from './smoke.mjs';
// This adapter is tested against an injected API double; actual tt runtime is
// an explicit pending check until the Douyin IDE / device is available.
export function ttHost(api,audioPath='tone.wav'){
 const canvas=api.createCanvas(),info=api.getSystemInfoSync(),ratio=info.pixelRatio||1;
 const width=info.windowWidth,height=info.windowHeight;
 canvas.width=width*ratio;canvas.height=height*ratio;
 const context=canvas.getContext('2d');context.scale(canvas.width/WIDTH,canvas.height/HEIGHT);
 let audio;const listeners=[];
 const on=(name,fn)=>{api['on'+name](fn);listeners.push(()=>api['off'+name]?.(fn));};
 return {context,getItem:key=>api.getStorageSync(key),setItem:(key,value)=>api.setStorageSync(key,value),
  playAudio(){if(!api.createInnerAudioContext)return 'unavailable';audio??=api.createInnerAudioContext();audio.src=audioPath;audio.play();return 'requested';},
  pauseAudio(){audio?.pause();},
  bind({input,hide,show}){
   for(const [name,type] of [['TouchStart','start'],['TouchMove','move'],['TouchEnd','end']])on(name,e=>{for(const p of e.changedTouches??[])input(type,{id:p.identifier,x:p.clientX*WIDTH/width,y:p.clientY*HEIGHT/height});});
   on('TouchCancel',()=>input('cancel'));on('Hide',hide);on('Show',show);
  },unbind(){listeners.splice(0).forEach(off=>off());audio?.destroy();},
 };
}
