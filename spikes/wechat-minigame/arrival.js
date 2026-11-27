const {needlePose,paintPlate}=require('./arrival-needle.js');
const needleLayout=require('./arrival-layout.js');

// The packages must be available before decoding their textures and typefaces.
// Cache completed items only within this boot. A timeout settles its own
// promise, so a late native callback cannot change the next attempt.
async function loadDockResources({loadPackage,packages=[['package',loadPackage]],image,loadFont,screen,timeout=15000,
  files={rest:'rest.jpg',parts:'parts.png',margins:'margins.jpg'}}){
  const done=new Map();
  const total=Object.keys(files).length+packages.length+1;
  async function acquire(id,load){
    if(done.has(id))return;
    let timer;
    try{
      const value=await Promise.race([Promise.resolve().then(load),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error(id+' timed out')),timeout);
      })]);
      done.set(id,value);
      screen?.progress(done.size,total);
    }finally{clearTimeout(timer);}
  }
  for(;;){
    try{
      const packageResults=await Promise.allSettled(packages.map(([name,load])=>acquire('package:'+name,load)));
      const packageFailure=packageResults.find(result=>result.status==='rejected');
      if(packageFailure)throw packageFailure.reason;
      const results=await Promise.allSettled([
        ...Object.entries(files).map(([id,file])=>acquire(id,()=>image(file))),
        acquire('font',()=>{const font=loadFont();if(!font)throw Error('Dock typeface unavailable');return font;}),
      ]);
      const failure=results.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      return Object.fromEntries([...Object.keys(files),'font'].map(id=>[id,done.get(id)]));
    }catch(error){
      if(!screen)throw error;
      console.warn('船坞必需资源载入失败',String(error?.errMsg??error));
      await screen.waitForRetry();
    }
  }
}

function createArrival({wx,canvas,requestFrame,cancelFrame,setTimer=setTimeout,clearTimer=clearTimeout,arrivalNow=Date.now},image,readReduced=()=>false,presentation){
  const art={};
  let phase='loading',fraction=0,pressed=null,retry=null,attached=true,hidden=false,started=null;
  let font;
  let angle=0,from=0,strokeStart=null,hiddenAt=null,wakeTimer=null,frame=null,reduced;
  function stopClock(){
    if(wakeTimer!==null){clearTimer(wakeTimer);wakeTimer=null;}
    if(frame!==null){cancelFrame(frame);frame=null;}
  }
  function tick(){
    if(!art.porthole||phase==='failed'||reduced)return;
    const now=arrivalNow();
    strokeStart??=now;
    const pose=needlePose(phase,from,now-strokeStart,presentation?.bearing);
    if(reduced===undefined&&(phase==='retrying'||pose.wake===0||pose.angle!==0)){
      reduced=readReduced();
      if(reduced){stopClock();return;}
    }
    angle=pose.angle;
    if(pose.wake===null||frame!==null||wakeTimer!==null)return;
    if(pose.wake>0){
      wakeTimer=setTimer(()=>{wakeTimer=null;redraw();},pose.wake);
    }else{
      frame=requestFrame(()=>{frame=null;redraw();});
    }
  }
  try{font=wx.loadFont('arrival-assets/arrival.ttf');}catch{/* System text also works without the local font. */}
  const family=font?JSON.stringify(font.replace(/^["']|["']$/g,'')):'sans-serif';
  function viewport(){
    if(presentation)return presentation.viewport(wx);
    const w=wx.getWindowInfo(),safe=w.safeArea??{};
    return {width:w.windowWidth,height:w.windowHeight,insetLeft:safe.left??0,insetRight:w.windowWidth-(safe.right??w.windowWidth),pixelRatio:Math.min(w.pixelRatio||1,2)};
  }
  function geometry(v){
    const scale=Math.min((v.width-v.insetLeft-v.insetRight)/941,v.height/1672);
    return {x:(v.width-941*scale+v.insetLeft-v.insetRight)/2,y:(v.height-1672*scale)*.43,w:941*scale,h:1672*scale};
  }
  function paint(ctx,v,opacity){
    if(presentation){
      presentation.paint(ctx,v,{art,family,phase,fraction,pressed:pressed!==null,angle,opacity});
      return;
    }
    const g=geometry(v);
    ctx.save();
    try{
      ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);ctx.globalAlpha=opacity;
      if(!art.porthole){
        ctx.fillStyle='#142028';ctx.fillRect(0,0,v.width,v.height);
      }
      ctx.translate(g.x,g.y);ctx.scale(g.w/320,g.h/568);
      if(art.porthole)paintPlate(ctx,art.porthole,needleLayout,angle,opacity,g,v);
      function label(copy,y,size,color){
        ctx.fillStyle=color;ctx.font=size+'px '+family;ctx.textAlign='center';ctx.textBaseline='alphabetic';
        const m=ctx.measureText(copy);
        ctx.fillText(copy,160,y+(Number.isFinite(m.actualBoundingBoxAscent)&&Number.isFinite(m.actualBoundingBoxDescent)?(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2:size*.33));
      }
      if(!art.porthole)label('星际拼客',359,32,'#ead2a5');
      label(phase==='loading'?'正在进入船坞':phase==='failed'?'船坞暂未载入':'正在重试',421,20,'#e3decf');
      if(phase==='loading'){
        ctx.lineCap='round';
        function rail(x,color,width){ctx.beginPath();ctx.moveTo(78,458);ctx.lineTo(x,458);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
        if(art.track)ctx.drawImage(art.track,73,454,174,8);
        else{rail(242,'#9e7a49',6);rail(242,'#342d24',4);}
        if(fraction>0)rail(78+164*fraction,'#ead4a2',3);
      }else{
        const down=pressed!==null,disabled=phase==='retrying',w=down?155:160,h=down?48:50.7,y=down?463.4:462;
        const texture=disabled?art.muted:art.button;
        if(texture)ctx.drawImage(texture,160-w/2,y-h/2,w,h);
        else{ctx.fillStyle=disabled?'#544b3d':'#795638';ctx.fillRect(160-w/2,y-h/2,w,h);}
        label('重新加载',y,down?18:19,disabled?'#c0b8a7':'#fff1ce');
        label('重试会保留游玩进度',506,14.5,'#d0c4ae');
      }
    }finally{ctx.restore();}
  }
  function redraw(){
    if(!attached||hidden)return;
    tick();
    const v=viewport(),w=Math.round(v.width*v.pixelRatio),h=Math.round(v.height*v.pixelRatio);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    paint(canvas.getContext('2d'),v,1);
  }
  const images=presentation?.images??[['porthole','porthole.jpg','arrival-assets'],['button','loading-button.png','assets/art/p1'],['muted','muted.png','arrival-assets'],['track','track.png','arrival-assets']];
  for(const [key,file,pkg] of images){
    image(file,pkg).then(bitmap=>{if(attached){art[key]=bitmap;redraw();}}).catch(()=>{});
  }
  function inside(t){
    if(!t)return false;
    if(presentation)return presentation.hit(t,viewport());
    const g=geometry(viewport()),x=(t.clientX-g.x)*320/g.w,y=(t.clientY-g.y)*568/g.h;
    return x>=80&&x<=240&&y>=437&&y<=487;
  }
  function cancel(){pressed=null;redraw();}
  const handlers={
    TouchStart(e){const t=e.changedTouches?.[0];if(phase==='failed'&&e.touches?.length===1&&inside(t)){pressed=t.identifier;redraw();}else cancel();},
    TouchMove(e){if(pressed!==null&&(e.touches?.length!==1||!inside(Array.from(e.touches).find(t=>t.identifier===pressed))))cancel();},
    TouchEnd(e){
      if(pressed===null)return;
      const t=Array.from(e.changedTouches??[]).find(t=>t.identifier===pressed);if(!t)return;
      pressed=null;
      if(inside(t)&&retry){phase='retrying';from=angle;strokeStart=null;const resume=retry;retry=null;redraw();resume();}
      else redraw();
    },
    TouchCancel:cancel,WindowResize:cancel,
    Hide(){if(!hidden){hiddenAt=arrivalNow();hidden=true;pressed=null;stopClock();}},
    Show(){if(hidden){if(strokeStart!==null)strokeStart+=arrivalNow()-hiddenAt;hidden=false;redraw();}},
  };
  for(const [name,fn] of Object.entries(handlers))wx['on'+name]?.(fn);
  redraw();
  return {
    progress(ready,total){fraction=ready/total;redraw();},
    waitForRetry(){stopClock();phase='failed';redraw();return new Promise(resolve=>{retry=resolve;});},
    detach(){attached=false;stopClock();for(const [name,fn] of Object.entries(handlers))wx['off'+name]?.(fn);},
    overlay(ctx,v,reduced){
      if(reduced||!art.porthole)return false;
      const now=arrivalNow();started??=now;
      const t=Math.min(1,Math.max(0,(now-started)/300));if(t>=1)return false;
      paint(ctx,v,1-t*t*(3-2*t));return true;
    },
  };
}
module.exports={createArrival,loadDockResources};
