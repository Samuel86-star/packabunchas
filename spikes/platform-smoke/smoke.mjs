export const SMOKE_KEY='packabunchas.platform-smoke.v1';
export const WIDTH=320,HEIGHT=480;
// A transport probe only: no production game state, assets, rewards or navigation.
export function startSmoke(host){
 const state={x:80,y:180,drag:null,commits:0,hidden:false,audio:'idle',storage:'ready'};
 let blocked=false,epoch=0;
 try{
  const raw=host.getItem(SMOKE_KEY);
  if(raw){const saved=JSON.parse(raw);if(saved?.version!==1||!['x','y','commits'].every(k=>Number.isSafeInteger(saved[k]))||saved.x<0||saved.x>WIDTH-48||saved.y<0||saved.y>HEIGHT-48||saved.commits<0)throw Error('invalid save');Object.assign(state,{x:saved.x,y:saved.y,commits:saved.commits});}
 }catch{blocked=true;state.storage='read-blocked';}
 const draw=()=>{
  const c=host.context;c.fillStyle='#f2e5cc';c.fillRect(0,0,WIDTH,HEIGHT);
  c.fillStyle='#594632';c.font='18px sans-serif';c.fillText('Canvas host smoke',20,40);
  c.font='12px sans-serif';c.fillText('Drag the square. Reload keeps its position.',20,68);
  c.fillStyle=state.drag?'#aa7546':'#607e81';c.fillRect(state.drag?.x??state.x,state.drag?.y??state.y,48,48);
  c.fillStyle='#594632';c.fillText(`commits: ${state.commits} / storage: ${state.storage}`,20,400);
  c.fillText(`audio: ${state.audio}`,20,424);
 };
 const cancel=()=>{state.drag=null;draw();};
 const input=(type,p)=>{
  if(state.hidden)return;
  if(type==='cancel'){cancel();return;}
  if(type==='start'){
   if(state.drag){cancel();return;}
   if(p.x<state.x||p.x>state.x+48||p.y<state.y||p.y>state.y+48)return;
   state.drag={id:p.id,dx:p.x-state.x,dy:p.y-state.y,x:state.x,y:state.y};
   const started=epoch;
   Promise.resolve(host.playAudio()).then(status=>{if(epoch===started&&!state.hidden){state.audio=status;draw();}},()=>{if(epoch===started){state.audio='unavailable';draw();}});
  }
  if(!state.drag||state.drag.id!==p.id)return;
  if(type==='move'||type==='end'){
   state.drag.x=Math.max(0,Math.min(WIDTH-48,Math.round(p.x-state.drag.dx)));
   state.drag.y=Math.max(0,Math.min(HEIGHT-48,Math.round(p.y-state.drag.dy)));
  }
  if(type==='end'){
   const {x,y}=state.drag;state.drag=null;
   if(x!==state.x||y!==state.y){state.x=x;state.y=y;state.commits++;
    if(!blocked)try{host.setItem(SMOKE_KEY,JSON.stringify({version:1,x,y,commits:state.commits}));state.storage='saved';}catch{state.storage='write-failed';}
   }
  }
  draw();
 };
 const hide=()=>{epoch++;state.hidden=true;state.drag=null;host.pauseAudio();state.audio='paused';draw();};
 const show=()=>{state.hidden=false;draw();};
 host.bind({input,hide,show});draw();
 return {inspect:()=>JSON.parse(JSON.stringify(state)),dispose(){epoch++;host.pauseAudio();host.unbind();state.drag=null;}};
}
