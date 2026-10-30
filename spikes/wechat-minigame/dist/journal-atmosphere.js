// Generated from demo/journal-atmosphere.js by build.mjs. Do not edit.
// Shared Canvas-only atmosphere: no DOM, extra timers or saved state; variation is seeded by event index.
const SCENES=new Set(['home','chapter','play','friends','album','postcard']);
const PAGES=new Set(['home','chapter','friends','album','postcard']);
const STARS=[[.31,.035],[.77,.055],[.53,.15],[.94,.18],[.08,.25],[.86,.30],[.16,.19],[.69,.22],[.38,.075],[.96,.39],[.045,.46],[.94,.56]];
// Landmarks measured on the approved 941×1672 watercolor source. These are
// the printed four-point stars, not new particles. Keep their pigment/edges.
const PRINTED_STARS=[[744,47,18,21],[177,190,16,20],[285,214,10,13],[814,250,11,14],[760,376,14,17],[374,422,7,9],[905,1427,9,14]];
const washes=new WeakMap(),particleBuffers=new WeakMap();
// One fixed set per rendering context, collected with that context. Pure
// frame callers still get independent snapshots unless they supply a buffer.
function particles(ctx){
 let buffer=particleBuffers.get(ctx);
 if(!buffer){buffer={printed:[],dust:[],sky:{stars:[],meteor:null}};particleBuffers.set(ctx,buffer);}
 return buffer;
}
function journalPrintedStars(time,w,h,sourceWidth=941,sourceHeight=1672,out=[]){
 const q=Math.max(w/sourceWidth,h/sourceHeight),iw=sourceWidth*q,ih=sourceHeight*q;
 for(let i=0;i<PRINTED_STARS.length;i++){
  const [x,y,rx,ry]=PRINTED_STARS[i],star=out[i]??(out[i]={});
  star.x=(w-iw)/2+x/941*iw;star.y=(h-ih)/2+y/1672*ih;
  star.rx=rx/941*iw;star.ry=ry/1672*ih;
  star.light=.5+.5*Math.sin(time/(610+i*38)+i*1.7);
 }return out;
}
function starPath(ctx,s){
 const {x,y,rx,ry}=s;
 ctx.beginPath();
 ctx.moveTo(x,y-ry);ctx.quadraticCurveTo(x+rx*.12,y-ry*.15,x+rx,y);
 ctx.quadraticCurveTo(x+rx*.12,y+ry*.15,x,y+ry);ctx.quadraticCurveTo(x-rx*.12,y+ry*.15,x-rx,y);
 ctx.quadraticCurveTo(x-rx*.12,y-ry*.15,x,y-ry);ctx.closePath();
}
function paintPrintedStars(ctx,time,w,h,image){
 const stars=journalPrintedStars(time,w,h,image?.width,image?.height,particles(ctx).printed);
 ctx.save();
 // One blend pass per mode. Switching the composite operation for every
 // printed star forced a driver flush per star, in every frame of every scene.
 ctx.globalCompositeOperation='multiply';ctx.fillStyle='#8e733e';
 for(const s of stars){starPath(ctx,s);ctx.globalAlpha=.65*(1-s.light);ctx.fill();}
 ctx.globalCompositeOperation='screen';ctx.fillStyle='#ffe4a0';
 for(const s of stars){starPath(ctx,s);ctx.globalAlpha=.45*s.light*s.light;ctx.fill();}
 ctx.restore();
}
const JOURNAL_FADE_MS=480;
function journalSkyActive(mode,reduced,modal){return SCENES.has(mode)&&!reduced&&!modal;}
function journalPageChange(from,to){return from!==to&&PAGES.has(from)&&PAGES.has(to);}
// One 1.6-second pigment gleam every 2.2 seconds, driven by the shared clock.
// Keep texture scale at 1:1; islands translate slightly without stretching their textures.
function journalDepartureFrame(time,enabled){
 if(!enabled)return {depth:0,sweep:0,gleam:0,dust:[]};
 const t=Math.max(0,time??0),phase=(t%2200)/1600;
 return {depth:.5-.5*Math.cos(2*Math.PI*t/4200),sweep:Math.min(1,phase),
  gleam:phase<1?Math.sin(Math.PI*phase)**1.5:0,
  dust:[0,1,2,3].map(i=>{
   const age=((t+i*970)%3800)/3800;
   return {x:[-.57,.54,-.38,.42][i]+Math.sin(age*Math.PI*2+i)*.025,
    y:[-.25,-.2,-.55,-.5][i]-age*.38,alpha:Math.sin(Math.PI*age)**2*.48,r:i%2?.7:1};
  })};
}
// Entry is time based, bounded and independent of scroll/input. A critically
// damped rise settles without overshoot. Rank only includes initially visible
// islands, so long chapters never create a long cascade or replay on scrolling.
function journalRouteNodeFrame(elapsed,rank,active,enabled){
 if(!enabled)return {y:0,alpha:1};
 const t=Math.max(0,elapsed??1200),p=Math.min(1,Math.max(0,(t-100-Math.min(5,Math.max(0,rank))*65)/700));
 const damp=x=>1-(1+7*x)*Math.exp(-7*x),rise=damp(p)/damp(1);
 // Different phases and 5.2–6.08s periods keep neighboring islands from
 // bobbing in unison. The current destination has a slightly clearer lift.
 const slot=((rank%5)+5)%5,period=active?4200:5200+slot*220;
 const bob=-(active?2.2:1.4)*Math.sin(t*Math.PI*2/period+rank*1.1);
 return {y:8*(1-rise)+bob,alpha:.25+.75*rise};
}
const ROUTE_DEPARTURE_MS=550;
// A monotone cubic ease-out: no spring overshoot or per-frame curve solver.
// Matrix coefficients are in logical coordinates; the renderer maps the sky
// into its full-screen coordinate system independently of the island layer.
function journalRouteCamera(camera,depth=1){
 if(!camera)return {scale:1,dx:0,dy:0};
 const t=Math.max(0,Math.min(1,camera.elapsed/ROUTE_DEPARTURE_MS)),ease=1-(1-t)**3;
 const scale=1+.10*ease*depth;
 return {scale,dx:(1-scale)*camera.focus.x+camera.drift.x*ease*depth,
  dy:(1-scale)*camera.focus.y+camera.drift.y*ease*depth};
}
// Scroll offsets are in physical pixels; bounded depth never changes hit geometry.
function journalRouteDepth(delta,enabled){
 const d=enabled?Math.tanh(delta/300):0;return {sky:-8*d,dust:-14*d,trail:-6*d};
}
const ROUTE_DUST=Array.from({length:24},(_,i)=>({x:(i*.6180339)%1,y:(i*.381966+.13)%1,speed:.45+(i%4)*.24,r:i%3===0?1:.55}));
function journalRouteDust(time,w,h,offset=0,count=24,out=[]){
 const length=Math.max(0,Math.min(ROUTE_DUST.length,count));
 for(let i=0;i<length;i++){
  const d=ROUTE_DUST[i],p=out[i]??(out[i]={});
  p.x=((d.x+time*.0000035*d.speed)%1.12-.06)*w;
  p.y=((d.y-time*.000002*d.speed%1.12+1.12)%1.12-.06)*h+offset;
  p.r=d.r;p.alpha=.10+.14*(.5+.5*Math.sin(time/2100+i*1.7));p.fiber=i%3===0;
 }out.length=length;return out;
}
function paintJournalRouteDust(ctx,time,w,h,offset=0,count=24){
 ctx.save();ctx.fillStyle='#f2d59a';ctx.strokeStyle='#f2d59a';ctx.lineWidth=.65;
 for(const d of journalRouteDust(time,w,h,offset,count,particles(ctx).dust)){
  ctx.globalAlpha=d.alpha;ctx.beginPath();
  if(d.fiber){ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+1.6,d.y-.7);ctx.stroke();}
  else{ctx.arc(d.x,d.y,d.r,0,Math.PI*2);ctx.fill();}
 }
 ctx.restore();
}
// The dots sample exactly the same cubic as the painted trail, including depth.
function journalRoutePoint(a,b,step,depth,t){
 const k=1-t;return {x:k*k*k*a.x+3*k*k*t*a.x+3*k*t*t*b.x+t*t*t*b.x,
  y:k*k*k*a.y+3*k*k*t*(a.y-step*.5+depth)+3*k*t*t*(b.y+step*.5+depth)+t*t*t*b.y};
}
function journalRouteFlow(time,a,b,step,depth){
 return [0,.5].map(phase=>{
  const t=(time/6800+phase)%1,p=journalRoutePoint(a,b,step,depth,t);
  return {...p,alpha:Math.sin(Math.PI*t)*.65};
 });
}
function journalPaperBreath(time){return Math.sin(time/1600)*.5;}
function journalFadeOpacity(elapsed,duration=JOURNAL_FADE_MS){const p=Math.max(0,Math.min(1,elapsed/duration));return 1-p*p*(3-2*p);}
// Pure frames keep paint and input independent, including reduced-motion mode.
function journalHomeFrame(time,enabled){
 if(!enabled)return {shipY:0,glow:0,scale:1,sweep:0,gleam:0,icons:[0,0,0],dust:[]};
 const t=Math.max(0,time??0),breath=.5-.5*Math.cos(t*Math.PI*2/3600),phase=t%4800/1500;
 return {shipY:-1.4*Math.sin(t*Math.PI*2/3000),glow:.08+.10*breath,scale:1+.02*breath,
  sweep:Math.min(1,phase),gleam:phase<1?Math.sin(Math.PI*phase)*.34:0,
  icons:[0,1,2].map(i=>-.7*Math.sin(t*Math.PI*2/(4100+i*430)+i*2.1)),
  dust:[0,1,2,3].map(i=>{const age=((t+i*730)%3200)/3200;return{x:Math.sin(i*2.3+age*2)*.65,y:.8-age*1.6,alpha:Math.sin(Math.PI*age)**2*.5};})};
}
// Gameplay keeps board and tray geometry fixed. Only the original sky moves.
function journalPlayFrame(time,enabled){
 if(!enabled)return {x:0,y:0,light:0};
 return {x:2*Math.sin(time/2600),y:1.4*Math.sin(time/3100),light:.5-.5*Math.cos(time*Math.PI*2/3000)};
}
// Physical-pixel offsets only; the tray slots, hit regions and dragged pose
// stay fixed. Different phases keep the fabric buddies from bobbing in unison.
function journalBuddyFloat(time,index,enabled){
 if(!enabled)return 0;
 return 2*Math.sin(time*Math.PI*2/(3600+(index%5)*280)+index*1.7);
}
function journalBuddyBlink(time,index,enabled){
 if(!enabled)return 0;
 const period=4700+(index%5)*370,phase=((time+index*1070)%period+period)%period;
 // One short, smooth blink; no body movement or change in placement geometry.
 return phase<320?Math.sin(Math.PI*phase/320)**2:0;
}
const meteorNoise=n=>{const x=Math.sin((n+1)*127.1)*43758.5453;return x-Math.floor(x);};
// Paired events within 18-second windows guarantee each interval is 6–12s.
// Index-derived variation requires no timers or unbounded particle history.
function journalMeteorEvent(index){
 const block=Math.floor(index/2),n=index*7;
 return {start:2000+block*18000+(index%2?6000+meteorNoise(block+811)*6000:0),
  x:.18+meteorNoise(n)*.64,y:.025+meteorNoise(n+1)*.16,
  travel:.25+meteorNoise(n+2)*.22,drop:.07+meteorNoise(n+3)*.11,
  duration:2200+meteorNoise(n+4)*1000,length:36+meteorNoise(n+5)*36};
}
function journalSkyFrame(time,w,h,route=false,out={stars:[],meteor:null}){
 const stars=out.stars;
 for(let i=0;i<STARS.length;i++){
  const [x,y]=STARS[i],near=i%3===0,pulse=(.5+.5*Math.sin(time/(520+i*25)+i*1.9))**2;
  const star=stars[i]??(stars[i]={});
  star.x=x*w+Math.sin(time/6500+i)*(near?1.8:.6);star.y=y*h+Math.cos(time/8300+i)*(near?1:.3);
  star.r=near?1.45:.85;star.ray=near?2+2*pulse:0;star.alpha=.16+.7*pulse;
 }
 let meteor=null;
 if(time>=2000){
  const block=Math.floor((time-2000)/18000),second=journalMeteorEvent(block*2+1);
  const event=time>=second.start?second:journalMeteorEvent(block*2),duration=event.duration+(route?900:0),t=(time-event.start)/duration;
  if(time>=event.start&&time<event.start+duration){
   const dx=(event.x>.5?-1:1)*event.travel*w,dy=event.drop*h;
   meteor=out.meteor??{};meteor.x=event.x*w+dx*t;meteor.y=event.y*h+dy*t;meteor.alpha=Math.sin(Math.PI*t)**1.5*.65;meteor.dx=-dx;meteor.dy=-dy;meteor.length=event.length;
  }
 }
 out.meteor=meteor;return out;
}
function paintJournalSky(ctx,time,w,h,image,route=false){
 let wash=washes.get(ctx);
 if(!wash||wash.w!==w||wash.h!==h){
  const cool=ctx.createRadialGradient(w*.62,h*.15,0,w*.62,h*.15,w*.85);
  cool.addColorStop(0,'#7ea6ad');cool.addColorStop(1,'#7ea6ad00');
  const warm=ctx.createRadialGradient(w*.16,h*.35,0,w*.16,h*.35,w*.7);
  warm.addColorStop(0,'#deb777');warm.addColorStop(1,'#deb77700');
  wash={w,h,cool,warm};washes.set(ctx,wash);
 }
 const {stars,meteor}=journalSkyFrame(time,w,h,route,particles(ctx).sky);ctx.save();
 // Existing watercolor clouds stay intact. These translucent washes breathe
 // over 20+ seconds, independently of the two shallow star-depth layers.
 ctx.globalAlpha=.018+.022*(.5+.5*Math.sin(time/4300));ctx.fillStyle=wash.cool;ctx.fillRect(0,0,w,h);
 ctx.globalAlpha=.012+.018*(.5+.5*Math.cos(time/3700));ctx.fillStyle=wash.warm;ctx.fillRect(0,0,w,h);
 paintPrintedStars(ctx,time,w,h,image);
 for(const star of stars){
  ctx.globalAlpha=star.alpha;ctx.fillStyle='#f6d79b';ctx.beginPath();ctx.arc(star.x,star.y,star.r,0,Math.PI*2);ctx.fill();
  if(star.ray){
   const {x,y,ray:r}=star;ctx.globalAlpha=star.alpha*.7;ctx.beginPath();
   ctx.moveTo(x,y-r);ctx.lineTo(x+.65,y-.65);ctx.lineTo(x+r*.65,y);ctx.lineTo(x+.65,y+.65);ctx.lineTo(x,y+r);ctx.lineTo(x-.65,y+.65);ctx.lineTo(x-r*.65,y);ctx.lineTo(x-.65,y-.65);ctx.closePath();ctx.fill();
  }
 }
 if(meteor){
  const length=Math.hypot(meteor.dx,meteor.dy),tx=meteor.dx/length*meteor.length,ty=meteor.dy/length*meteor.length;
  const tail=ctx.createLinearGradient(meteor.x,meteor.y,meteor.x+tx,meteor.y+ty);
  tail.addColorStop(0,'#f9e3b2');tail.addColorStop(1,'#f9e3b200');
  {ctx.globalAlpha=meteor.alpha*.10;ctx.strokeStyle=tail;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(meteor.x,meteor.y);ctx.lineTo(meteor.x+tx,meteor.y+ty);ctx.stroke();}
  ctx.globalAlpha=meteor.alpha*(route?.48:1);ctx.strokeStyle=tail;ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(meteor.x,meteor.y);ctx.lineTo(meteor.x+tx,meteor.y+ty);ctx.stroke();
  ctx.fillStyle='#fff0c8';ctx.beginPath();ctx.arc(meteor.x,meteor.y,1.3,0,Math.PI*2);ctx.fill();
  for(let i=1;i<=3;i++){ctx.globalAlpha=meteor.alpha*(.23-i*.04);ctx.beginPath();ctx.arc(meteor.x+tx*i*.23,meteor.y+ty*i*.23+Math.sin(i*2.1)*2,.65,0,Math.PI*2);ctx.fill();}
 }
 ctx.restore();
}

module.exports={journalPrintedStars,JOURNAL_FADE_MS,journalSkyActive,journalPageChange,journalDepartureFrame,journalRouteNodeFrame,ROUTE_DEPARTURE_MS,journalRouteCamera,journalRouteDepth,journalRouteDust,paintJournalRouteDust,journalRoutePoint,journalRouteFlow,journalPaperBreath,journalFadeOpacity,journalHomeFrame,journalPlayFrame,journalBuddyFloat,journalBuddyBlink,journalMeteorEvent,journalSkyFrame,paintJournalSky};
