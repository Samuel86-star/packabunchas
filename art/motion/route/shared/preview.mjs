import * as spine from '../../../../demo/tools/working-dock-hero/vendor/spine-canvas.mjs';
const image=new Image();image.src='./shared_node.png';await image.decode();
const atlas=new spine.TextureAtlas(await fetch('./shared_node.atlas').then(r=>r.text()));
for(const page of atlas.pages)page.setTexture(new spine.CanvasTexture(image));
const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(await fetch('./shared_node.json').then(r=>r.json()));
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d');
const renderer=new spine.SkeletonRenderer(ctx);
const width=Number(new URLSearchParams(location.search).get('width'))===320?320:390,height=width===320?568:844;
canvas.width=width*2;canvas.height=height*2;canvas.style.width=width+'px';canvas.style.height=height+'px';
const skeleton=new spine.Skeleton(data);
function apply(name,time){skeleton.setToSetupPose();data.findAnimation(name).apply(skeleton,-1,time,false,[],1,spine.MixBlend.replace,spine.MixDirection.mixIn);skeleton.updateWorldTransform(spine.Physics.none);}
function badge(x,y,kind){ctx.save();ctx.translate(x,y);const gradient=ctx.createLinearGradient(-20,-28,20,28);gradient.addColorStop(0,'#e3c695');gradient.addColorStop(1,'#765338');ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,29.2,0,Math.PI*2);ctx.fill();ctx.fillStyle=kind==='complete'?'#ecdbb7':kind==='locked'?'#626459':'#904e2d';ctx.beginPath();ctx.arc(0,0,22.1,0,Math.PI*2);ctx.fill();ctx.fillStyle=kind==='complete'?'#392819':'#f6e9ce';ctx.font='24px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(kind==='complete'?'17':'19',0,0);ctx.restore();}
function drawAt(name,time,x,y,scale=1){apply(name,time);ctx.save();ctx.translate(x,y);ctx.scale(.5*scale,-.5*scale);renderer.draw(skeleton);ctx.restore();}
let selected='node_check_reveal',frame=0,playing=false,start=0;
function stableFor(name){return name==='node_check_reveal'?'stable_complete':name==='node_unlock'?'stable_available':name;}
function draw(name=selected,f=frame){selected=name;frame=f;ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,width,height);ctx.fillStyle='#e9dfca';ctx.fillRect(0,0,width,height);ctx.fillStyle='#40382d';ctx.font='14px system-ui';ctx.fillText(`${name} · F${f.toFixed(1)} / 30 fps`,12,28);ctx.font='12px system-ui';ctx.fillText('实际尺寸 · 盘面为局部定位示意',12,51);badge(width/2,115,name.includes('check')||name==='stable_complete'?'complete':name==='stable_locked'?'locked':'available');drawAt(name,f/30,width/2,115);ctx.fillStyle='#40382d';ctx.fillText('4× 放大 · 挂件保持原挂点',12,193);drawAt(name,f/30,width/2-90,220,4);ctx.fillText('下方：静态完成 / 静态锁定 / 已可玩',12,420);for(const [i,state]of ['stable_complete','stable_locked','stable_available'].entries()){const x=65+i*(width-130)/2;badge(x,468,i===0?'complete':i===1?'locked':'available');drawAt(state,0,x,468);}apply(name,f/30);document.querySelector('#time').textContent=`F${f.toFixed(1)}`;return snapshot();}
function snapshot(){return{animation:selected,frame,viewport:{width,height},bones:skeleton.bones.map(b=>({name:b.data.name,x:b.x,y:b.y})),slots:skeleton.slots.map(s=>({name:s.data.name,alpha:s.color.a})),native_source:false,production_client:false};}
function cancel(){playing=false;return draw(stableFor(selected),0);}
function tick(now){if(!playing)return;const f=Math.min(10,(now-start)*30/1000);draw(selected,f);if(f<10)requestAnimationFrame(tick);else playing=false;}
function play(name){selected=name;if(document.querySelector('#reduce').checked||matchMedia('(prefers-reduced-motion: reduce)').matches){return cancel();}playing=true;start=performance.now();requestAnimationFrame(tick);}
for(const button of document.querySelectorAll('[data-animation]'))button.onclick=()=>play(button.dataset.animation);
document.querySelector('#interrupt').onclick=cancel;document.querySelector('#reduce').onchange=cancel;
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
window.sharedNode={draw,cancel,play,snapshot,ready:true};draw();
