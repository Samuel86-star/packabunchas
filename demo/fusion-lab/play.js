import {game as warehouse} from './warehouse.js';
import {game as windowGame} from './window.js';
import {game as breakfast} from './breakfast.js';
import {game as supply} from './supply.js';
import {game as workshop} from './workshop.js';
import {game as salvage} from './salvage.js';
import {game as synthesis} from './synthesis.js';
import {game as imaging} from './imaging.js';
import {game as stockroom} from './stockroom.js';
import {game as repair} from './repair.js';
import {game as relic} from './relic.js';
import {game as race} from './race.js';
import {game as gravity} from './gravity.js';
import {game as phase} from './phase.js';
import {game as forge} from './forge.js';
import {game as probes} from './probes.js';
import {game as picking} from './picking.js';
import {game as program} from './program.js';
import {game as habitat} from './habitat.js';
import {game as hexnet} from './hexnet.js';
import {game as atlas} from './atlas.js';
import {game as optics} from './optics.js';
import {game as assembly} from './assembly.js';
import {game as signal} from './signal.js';
import {game as bridge} from './bridge.js';
import {createSession,applyAction,undoSession} from './session.js';

const games={warehouse,window:windowGame,breakfast,supply,workshop,salvage,synthesis,imaging,stockroom,repair,relic,race,gravity,phase,forge,probes,picking,program,habitat,hexnet,atlas,optics,assembly,signal,bridge},$=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),assets={},sessions={};
const params=new URLSearchParams(location.search),isolated=params.get('test')==='1';
const SAVE='packabunchas-fusion-lab:1'+(isolated?':test':'');
let id=games[params.get('id')]?params.get('id'):'warehouse',selected=null,regions=[],down=null,message='',saveError=false,saveCorrupted=false,previewFrame=0,boardVisible=false;
// A corrupted save is never silently overwritten: pause writing, keep the bad
// bytes in place, and offer an explicit clear-and-restart in the footer.
try{const saved=JSON.parse(localStorage.getItem(SAVE)||'null');if(saved?.version===1)for(const [key,value]of Object.entries(saved.sessions||{})){if(games[key]&&value&&Array.isArray(value.history)&&value.state&&Number.isInteger(value.moves)){const state=games[key].restore?games[key].restore(value.state):value.state;games[key].complete(state);sessions[key]={...value,state};}}}catch{saveCorrupted=true;}
const game=()=>games[id],session=()=>sessions[id]??=(createSession(game()));
let testClockOffset=0,lastClockSave=0;
const clockNow=()=>Date.now()+testClockOffset;
function syncClocks(paint=true){
 let changed=false,phaseChanged=false;
 for(const [key,ses]of Object.entries(sessions)){const g=games[key];if(!g.clock||ses.state.phase!=='running')continue;const next=g.tick(ses.state,clockNow());if(next===ses.state)continue;const phase=next.phase!==ses.state.phase;sessions[key]={...ses,state:next};changed=true;phaseChanged ||= phase;if(key===id){if(phase){down=null;render();}else if(paint){$('status').textContent=g.status(next);if(!down)draw();}}}
 if(changed&&(phaseChanged||clockNow()-lastClockSave>=1000)){lastClockSave=clockNow();persist();}
}

function persist(){if(saveCorrupted){$('save-status').textContent='检测到损坏的试玩存档，已暂停自动保存以免覆盖；可继续试玩。';$('save-clear').hidden=false;return;}try{localStorage.setItem(SAVE,JSON.stringify({version:1,sessions}));saveError=false;}catch{saveError=true;}$('save-status').textContent=saveError?'浏览器暂不能保存，请保持本页打开':(game().clock?'个人记录已保存 · 比赛开始后离开仍计时':'试玩进度已独立保存 · 免费撤销 · 无计时');}
function draw(){
 const g=game(),s=session().state;canvas.width=720;canvas.height=g.height*2;ctx.setTransform(2,0,0,2,0,0);
 ctx.clearRect(0,0,360,g.height);ctx.fillStyle='#eeddbb';ctx.beginPath();ctx.roundRect(5,3,350,g.height-6,18);ctx.fill();
 if(assets.paper){ctx.save();ctx.clip();ctx.globalAlpha=.6;ctx.drawImage(assets.paper,5,3,350,g.height-6);ctx.restore();}
 regions=g.draw(ctx,s,{selected,assets})||[];
}
function drawPreview(){
 previewFrame=0;if(!down?.to)return;draw();
 const e={selected,hit:down.hit,drop:hit(down.to),from:down.from,to:down.to,path:down.path,drag:true};
 const proposal=game().pointer(session().state,e),action=proposal?.action;
 const result=action?game().reduce(session().state,{...action,now:clockNow()}):null,changed=result&&(game().clock?JSON.stringify(result.state.pieces)!==JSON.stringify(session().state.pieces):result.state!==session().state);
 const legal=changed&&result.previewValid!==false;
 if(changed){
  ctx.clearRect(0,0,360,game().height);ctx.fillStyle='#eeddbb';ctx.fillRect(5,3,350,game().height-6);
  if(assets.paper)ctx.drawImage(assets.paper,5,3,350,game().height-6);
  // Preview uses the real reducer but never writes history, budget or save.
  game().draw(ctx,result.state,{selected:proposal.selected??selected,assets});
  game().feedback?.(down.previewState??session().state,result.state);down.previewState=result.state;
 }
 const marked=game().marker?.(ctx,{state:session().state,preview:changed?result.state:null,selected:proposal.selected??selected,hit:down.hit,from:down.from,to:down.to,action,legal});
 if(!marked){ctx.save();ctx.strokeStyle=legal?'#7b7650':'#b4785e';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(down.to.x,down.to.y,15,0,Math.PI*2);ctx.stroke();ctx.restore();}
}
function render(){
 const g=game(),s=session().state,complete=g.complete(s);
 document.title=g.title+' · 星际任务册';$('title').textContent=g.title;$('kicker').textContent=g.kicker;$('goal').textContent=g.goal;
 $('instructions').replaceChildren(...g.instructions.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
 $('status').textContent=g.status(s);$('message').textContent=message||g.instructions[0];$('undo').disabled=g.canUndo?!g.canUndo(s):!session().history.length;
 $('restart').textContent=g.resetText??(g.clock?'重新比赛（保留最佳）':'重新开始本题');$('reset-confirm').querySelector('p').textContent=g.resetConfirm??(g.clock?'结束当前比赛并从第一轮重来？个人最佳记录会保留。':'重新开始会清除本题的试摆。其他任务保留。');$('finish').querySelector('strong').textContent=g.clock?'本场结束。':'这一程，完成了。';
 $('finish').hidden=!complete;$('finish-copy').textContent=g.finish??({warehouse:'暖炉回到温室，伙伴终于有了暖和的角落。',window:'星图接起来了，夜晚可以透过这扇窗看星星。',breakfast:'物资、育苗架和两位伙伴都安顿好了。早餐开始。'})[id];
 const regular=[],quick=[];
 for(const c of g.controls(s,selected)){const b=document.createElement('button');b.id='action-'+c.id;b.textContent=c.label;b.disabled=!!c.disabled;b.onclick=()=>{if(c.input){const value=window.prompt(c.prompt??'为作品命名',c.value??'');if(value!==null)dispatch({...c.action,value});}else dispatch(c.action);};if(c.wide)b.className='wide';
  const fast=selected&&(c.quick??(id==='warehouse'?/^(key-turn|key-flip|key-install|ring-|slide-)/.test(c.id):/^(rotate|flip|return)$/.test(c.id)));
  (fast?quick:regular).push(b);
 }
 $('controls').replaceChildren(...regular);$('controls').hidden=!regular.length;
 $('quick-controls').replaceChildren(...quick);$('quick-controls').hidden=!quick.length;$('quick-controls').style.gridTemplateColumns=`repeat(${Math.min(3,quick.length)||1},minmax(0,1fr))`;syncQuickControls();
 for(const b of document.querySelectorAll('[data-game]'))b.setAttribute('aria-pressed',String(b.dataset.game===id));
 draw();
}
function syncQuickControls(){const floating=boardVisible&&!$('quick-controls').hidden;$('quick-controls').classList.toggle('floating',floating);document.body.classList.toggle('has-quick-controls',floating);}
new IntersectionObserver(entries=>{boardVisible=entries[0].isIntersecting;syncQuickControls();},{rootMargin:'0px 0px -80px 0px'}).observe(canvas);
function dispatch(action,previewState){if(!action)return;syncClocks(false);const before=session().state,out=applyAction(game(),session(),game().clock?{...action,now:clockNow()}:action,{limit:200});sessions[id]=out.session;game().feedback?.(previewState??before,out.session.state);message=out.message||'已调整，可以继续试。';persist();render();}
function switchGame(next){if(!games[next])return;syncClocks(false);game().suspendFeedback?.();persist();id=next;selected=null;down=null;message='';$('reset-confirm').hidden=true;$('help').open=false;const u=new URL(location.href);u.searchParams.set('id',id);history.replaceState(null,'',u);render();persist();}
const point=e=>{const b=canvas.getBoundingClientRect();return{x:(e.clientX-b.left)*360/b.width,y:(e.clientY-b.top)*game().height/b.height};};
const hit=p=>[...regions].reverse().find(r=>r.contains?r.contains(p.x,p.y):p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)?.id??null;
canvas.addEventListener('pointerdown',e=>{if(e.button!==0||down)return;game().beginGesture?.();const p=point(e);down={pointer:e.pointerId,from:p,hit:hit(p),path:[p]};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.pointer)return;const p=point(e);if(Math.hypot(p.x-down.path.at(-1).x,p.y-down.path.at(-1).y)<2)return;if(down.path.length<5000)down.path.push(p);if(Math.hypot(p.x-down.from.x,p.y-down.from.y)<6&&!down.to)return;down.to=p;if(!previewFrame)previewFrame=requestAnimationFrame(drawPreview);});
canvas.addEventListener('pointerup',e=>{if(!down||down.pointer!==e.pointerId)return;const start=down;down=null;const p=point(e),drag=!!start.to||Math.hypot(p.x-start.from.x,p.y-start.from.y)>6;const result=game().pointer(session().state,{selected,hit:start.hit,drop:hit(p),from:start.from,to:p,path:[...start.path,p],drag})||{};if('selected'in result)selected=result.selected;if(result.action)dispatch(result.action,start.previewState);else{message=result.message??(selected?'已选中。可以拖动，或使用下方操作。':game().instructions[0]);render();}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);});
canvas.addEventListener('pointercancel',()=>{down=null;draw();});canvas.addEventListener('lostpointercapture',()=>{down=null;draw();});
window.addEventListener('blur',()=>{if(down){down=null;draw();}});
$('save-clear').onclick=()=>{try{localStorage.removeItem(SAVE);}catch{}location.reload();};
document.addEventListener('visibilitychange',()=>{syncClocks();if(document.hidden){down=null;game().suspendFeedback?.();draw();persist();}});
for(const b of document.querySelectorAll('[data-game]'))b.onclick=()=>switchGame(b.dataset.game);
$('undo').onclick=()=>{syncClocks(false);sessions[id]=game().undoSession?game().undoSession(session(),clockNow()):undoSession(session());selected=null;message=game().clock?'已撤销摆放，计时继续，操作仍记入回放。':'已撤销，物件、连接和操作次数一起恢复。';persist();render();};
$('hint').onclick=()=>{message=game().hint(session().state);render();};
$('restart').onclick=()=>{$('reset-confirm').hidden=false;$('reset-confirm').scrollIntoView({block:'nearest'});};
$('reset-no').onclick=()=>{$('reset-confirm').hidden=true;};
$('reset-yes').onclick=()=>{sessions[id]=game().reset?{state:game().reset(session().state),history:[],moves:0}:createSession(game());selected=null;message='重新开始，慢慢试。';$('reset-confirm').hidden=true;persist();render();};
$('rules').onclick=()=>{$('help').open=true;$('help').scrollIntoView({block:'center',behavior:'smooth'});};
$('next').onclick=()=>{const ids=Object.keys(games);switchGame(ids[(ids.indexOf(id)+1)%ids.length]);$('title').scrollIntoView({block:'center'});};
document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.();}if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();$('undo').click();}});
window.render_game_to_text=()=>{syncClocks(false);return JSON.stringify({id,coordinateSystem:'canvas logical width360; origin top-left; x right, y down',height:game().height,state:session().state,selected,complete:game().complete(session().state),undo:session().history.length,dropped:session().dropped||0,moves:session().moves,message,saveCorrupted,regions:regions.map(({contains,...r})=>r),...(game().describe?.(session().state)||{})});};
window.advanceTime=(ms=0)=>{if(isolated&&Number.isFinite(ms)&&ms>0)testClockOffset+=ms;syncClocks();draw();};
setInterval(()=>syncClocks(),250);
// Ambient life is a visual phase only: no timers, resources or undo entries.
setInterval(()=>{if(document.hidden||!game().animate||down)return;const next=game().reduce(session().state,{type:'step'});if(next.state!==session().state){sessions[id]={...session(),state:next.state};draw();}},2000);
window.addEventListener('pagehide',()=>{syncClocks(false);persist();});
for(const [key,path]of Object.entries({sky:'../../assets/art/journal-source/play/handmade/watercolor-sky.png',paper:'../../assets/art/journal-native/crumpled-paper.jpg',mint:'../../assets/art/journal-source/album/handmade/mint-postcard.png'})){const im=new Image();im.onload=()=>{assets[key]=im;draw();};im.src=path;}
document.fonts.ready.then(draw);syncClocks(false);render();persist();
