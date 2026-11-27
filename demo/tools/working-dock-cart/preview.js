import {createTrack,cartPose,activeProgress} from './rig.js';
import {createCartRenderer} from './render.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/cart/',import.meta.url);
const field=id=>document.getElementById(id),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const params=new URLSearchParams(location.search),sizes={320:568,390:844,430:932};
if(params.get('view')==='stage')document.body.classList.add('only');
if(sizes[params.get('size')])field('size').value=params.get('size');
let elapsed=Number(params.get('at')??0),paused=params.has('at'),last=0,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
field('reduce').checked=reduced;
async function image(name){const i=new Image();i.src=new URL(name+'?revision=continuous-cart',source);await i.decode();return i;}
try{
  const response=await fetch(new URL('source/model.json',source),{cache:'no-store'});if(!response.ok)throw new Error('小车配置未加载');const config=await response.json();
  const [scene,foreground,...textures]=await Promise.all(['scene.png','foreground.png',...Object.values(config.materials)].map(image));
  const materials=Object.fromEntries(Object.keys(config.materials).map((name,i)=>[name,textures[i]]));
  const track=createTrack(config),draw=createCartRenderer(config,materials),full=Object.assign(document.createElement('canvas'),{width:941,height:1672}),f=full.getContext('2d');
  function paint(){
    const w=Number(field('size').value),view=field('view').value,detail=view!=='phone';
    const [x,y,cw,ch]=detail?config.detailCrop:[0,0,941,1672],scale=w/941*(view==='large'?3:1);
    const width=detail?Math.round(cw*scale):w,height=detail?Math.round(ch*scale):sizes[w];
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;field('stage').style.setProperty('--width',width+'px');}
    f.clearRect(0,0,941,1672);f.drawImage(scene,0,0,941,1672);
    let metrics=null;const progress=reduced ? .2 : activeProgress(elapsed,config);
    if(progress!==null){const pose=cartPose(track,config,progress);metrics=draw(f,pose,{debug:field('debug').checked});}
    f.drawImage(foreground,0,0);
    if(field('debug').checked){
      f.lineWidth=1;for(const side of [-1,1]){f.strokeStyle=side<0?'#3de7ee':'#ffe383';f.beginPath();for(let i=0;i<=300;i++){const r=track.rail(i/300*track.total,side);const p=[r[0],r[1]*config.projection.groundTilt];if(i)f.lineTo(...p);else f.moveTo(...p);}f.stroke();}
    }
    ctx.fillStyle='#142236';ctx.fillRect(0,0,width,height);
    if(detail)ctx.drawImage(full,x,y,cw,ch,0,0,width,height);else{const h=1672*w/941,top=Math.max(0,(height-h)*.43);ctx.drawImage(full,0,top,w,h);}
    field('time').value=elapsed%config.timing.cycle;field('clock').value=(elapsed%config.timing.cycle).toFixed(2)+' 秒';field('play').textContent=paused?'继续':'暂停';
    document.body.dataset.progress=progress===null?'':progress.toFixed(5);globalThis.cartMetrics=metrics;
  }
  field('play').onclick=()=>{paused=!paused;paint();};field('restart').onclick=()=>{elapsed=0;paused=false;paint();};
  field('time').oninput=()=>{paused=true;elapsed=field('time').valueAsNumber;paint();};
  for(const id of ['size','view','debug'])field(id).onchange=paint;
  field('reduce').onchange=()=>{reduced=field('reduce').checked;paint();};
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{reduced=e.matches;field('reduce').checked=reduced;paint();});
  document.addEventListener('visibilitychange',()=>{last=0;});
  function tick(stamp){if(last&&!paused&&!reduced&&!document.hidden){elapsed+=Math.min(.06,(stamp-last)/1000)*Number(field('speed').value);paint();}last=stamp;requestAnimationFrame(tick);}
  globalThis.cartPreview={seek(seconds){elapsed=seconds;paused=true;paint();},config,track,sourceCanvas:full};
  paint();field('status').textContent='独立小样 · 前后轮轴与车身连续转向';document.body.dataset.ready='true';requestAnimationFrame(tick);
}catch(error){field('status').textContent='小样加载失败：'+error.message;console.error(error);}
