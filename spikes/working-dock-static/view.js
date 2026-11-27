// All artwork coordinates are in the approved 941 × 1672 scene. Touch specs
// are converted back into the shared controller's logical coordinate system.
const {regions,plates}=require('./dock-layout.js');
const {homeLobbyState}=require('./dist/journal-home.js');
const {journalNavigationLayout}=require('./dist/journal-navigation.js');
const {PACKING_CAMPAIGN:catalog}=require('./dist/packing-campaign.js');
const stationBases={
  signal:[16,220,386,293],chart:[542,209,385,337],bridge:[572,574,355,490],
  packing:[18,724,492,604],convoy:[538,1175,390,315],
};

// Anchor and scale of the hanging continuation tag in master-art coordinates.
const tags={packing:[288,1274,1],convoy:[719,1390,1],bridge:[776,790,1],chart:[726,496,.8]};

function createDockView({rest,parts,margins,font,journey,dockRoutes,reportFault}){
  const failed=new Set();
  const view={metrics:null,motion:null,silent:true,draw,routeFeedback,dockRoutes,nextOrder:journey.nextOrder};
  let motionAvailableAt=null;
  function routeFeedback(command){
    const entry=view.metrics?.routes.find(r=>r.action===command&&r.id!=='packing'&&!dockRoutes[r.id]);
    return entry?entry.label+' · 第 '+entry.level+' 关 · 地图待接入':null;
  }
  function draw(ctx,v,ui){
    const packing=homeLobbyState(ui,catalog);
    // A pre-dock save can already have a real trip but no visit sequence.
    // Rank it below every explicit visit, including the first visit to another route.
    const order=ui.saveWarning?0:journey.packingOrder()||((packing.progress||packing.completed) ? 0.5 : 0);
    const targets={packing:order&&packing.progress?packing.target:null};
    const orders={packing:order};
    for(const [id,route] of Object.entries(dockRoutes)){
      orders[id]=journey[id].order;
      targets[id]=orders[id]?route.target():null;
    }
    const recommended=!ui.saveWarning&&!journey.issue&&Object.values(orders).every(n=>n===0);
    const latest=Object.keys(targets).filter(id=>targets[id]!=null).sort((a,b)=>orders[b]-orders[a])[0];
    const focus=latest??(recommended?'packing':null);
    const level=targets[focus]??null;
    const visit=recommended?'first':'return';
    // A saved packing run has the left-hand activity, with its genuine
    // continuation tag. The C02 return uses the cart-led entry on the right.
    const choreography=focus==='packing'?'first':'return';
    if(view.motion&&motionAvailableAt===null)motionAvailableAt=ui.ambientTime;
    // The first live frame starts at rest even after a slow optional download.
    // Later visits use their own entry clock; suspended time is already excluded.
    const seconds=ui.reduced||motionAvailableAt===null?0:
      Math.max(0,Math.min(ui.homeElapsed,ui.ambientTime-motionAvailableAt))/1000;
    view.frameSeconds=seconds;view.step='timeline';
    const state=view.motion?.frame(seconds,choreography,ui.reduced);
    const scale=Math.min((v.width-v.insetLeft-v.insetRight)/941,v.height/1672);
    const left=(v.width-941*scale)/2+(v.insetLeft-v.insetRight)/2;
    const top=Math.max(0,(v.height-1672*scale)*.43);
    const controls=[],routes=[];
    function hit(id,label,action,x,y,w,h){
      controls.push({id,label,action,x:(x-v.offsetX)/v.scale,y:(y-v.offsetY)/v.scale,w:w/v.scale,h:h/v.scale});
    }
    function sprite(name,x=regions[name][4],y=regions[name][5],w=regions[name][2],h=regions[name][3]){
      ctx.drawImage(parts,...regions[name].slice(0,4),x,y,w,h);
    }
    function fault(layer,error){
      failed.add(layer);
      view.motionError=layer+' @ '+seconds.toFixed(2)+'s · '+String(error?.message??error);
      reportFault?.(visit+' · '+view.motionError);
    }
    function packingPreview(){
      if(failed.has('packing-preview')||(!state.previewProgress&&!state.miniLook&&!state.miniSquash&&(state.previewVisible??1)===1))return;
      try{view.motion.drawPreview(ctx,'packing',state);}
      catch(error){fault('packing-preview',error);}
    }
    function drawEdge(id,phase){
      if(phase==null||failed.has('focus-rim'))return;
      const name=id+'-rim',[,,,height,x,y]=regions[name];
      const center=x-50+(plates[id].rect[2]+120)*phase;
      // Stencil a soft glint from the existing transparent rim on the main
      // canvas. No extra texture is allocated on the first recommendation beat.
      for(let i=-3;i<=3;i++){
        const start=center+i*12;
        ctx.save();
        try{
          ctx.beginPath();ctx.moveTo(start,y);ctx.lineTo(start+12,y);
          ctx.lineTo(start-34,y+height);ctx.lineTo(start-46,y+height);ctx.closePath();ctx.clip();
          ctx.globalAlpha=.76*(1-Math.abs(i)/4);sprite(name);
        }finally{ctx.restore();}
      }
    }
    function pressTransform(p){
      const [x,y,w,h]=p.rect,cx=x+w/2,cy=y+h/2;
      ctx.translate(cx,cy+4);ctx.scale(.98,.98);ctx.translate(-cx,-cy);
    }
    function lettering(label,x,y,size,color){
      ctx.font=size+'px '+JSON.stringify(font.replace(/^["']|["']$/g,''));ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';
      const m=ctx.measureText(label);
      ctx.fillText(label,x,y+(Number.isFinite(m.actualBoundingBoxAscent)&&Number.isFinite(m.actualBoundingBoxDescent)?(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2:size*.35));
    }
    ctx.save();
    ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
    ctx.fillStyle='#101728';ctx.fillRect(0,0,v.width,v.height);
    ctx.translate(left,top);ctx.scale(scale,scale);
    view.step='scene';
    const upper=top/scale,lower=(v.height-top)/scale-1672;
    if(lower>0)ctx.drawImage(margins,0,240,941,218,0,1672,941,lower);
    if(state&&!ui.reduced&&seconds>0){
      ctx.drawImage(view.motion.stage,0,0);
      view.motion.draw(ctx,seconds,choreography,{state,upper});
    }else{
      ctx.drawImage(rest,0,0);
      if(upper>0){
        const overscan=Math.min(upper,96);
        ctx.drawImage(margins,0,96-overscan,941,overscan,0,-upper,941,upper);
        ctx.drawImage(margins,0,96,941,78,0,0,941,78);
        sprite('window-crown',0,-upper,941,upper+78);
      }
    }
    for(const [id,p] of Object.entries(plates)){
      view.step=id;
      const node=id==='packing'?packing.target??catalog.levels[catalog.levels.length-1].id:targets[id]??1;
      const action=id==='packing'?'chapter:'+catalog.chapterFor(node).id:'dock-route:'+id;
      routes.push({id,label:p.label,level:node,action});
      const pressed=ui.pressedControl==='dock-'+id||(id==='packing'&&ui.pressedControl==='dock-recommend');
      ctx.save();
      if(pressed&&!ui.reduced)pressTransform(p);
      ctx.save();ctx.shadowColor='#16120f70';ctx.shadowBlur=pressed?1:3;ctx.shadowOffsetY=pressed?1:2;sprite(id);ctx.restore();
      if(id==='packing')lettering(p.label,312,1127,51,p.color);
      else lettering(p.label,...p.title,p.color);
      const [bx,by,bw,bh]=stationBases[id],[px,py,pw,ph]=p.rect;
      const x=Math.min(bx,px),right=Math.max(bx+bw,px+pw);
      let y=Math.min(by,py),bottom=Math.max(by+bh,py+ph);
      if(focus==='chart'&&id==='bridge'){
        // Leave room for the observatory's continuation tag above the bridge.
        y=Math.max(y,600);
      }
      let suffix='';
      if(id===focus){
        if(!recommended||ui.reduced||pressed){
          ctx.save();ctx.globalAlpha=.42;sprite(id+'-rim');ctx.restore();
        }
        if(recommended){
          ctx.save();ctx.translate(397,1052);ctx.rotate((state?.tagAngle??0)+(pressed&&!ui.reduced ? .024 : 0));ctx.translate(-397,-1052);
          sprite('recommend');ctx.save();ctx.translate(447,1083);ctx.rotate(.25);lettering('推荐',0,0,32,'#fff1c9');ctx.restore();ctx.restore();suffix='推荐';
          // The right tip projects beyond the board. Give it its own target
          // without extending the board's whole right edge towards the convoy.
          hit('dock-recommend','船舱拼装 · 推荐',action,left+366*scale,top+1015*scale,160*scale,134*scale);
        }else{
          const [center,base,tagScale]=tags[id];
          ctx.save();ctx.translate(center,base);ctx.scale(tagScale,tagScale);
          const angle=(state?.tagAngle??0)+(pressed&&!ui.reduced ? .02 : 0),lift=state?.tagLift??0;
          ctx.strokeStyle='#492f1c';ctx.lineWidth=5;ctx.beginPath();
          for(const dx of [-119,117]){
            ctx.moveTo(dx,-8);ctx.lineTo(dx*Math.cos(angle)-(20-lift)*Math.sin(angle),dx*Math.sin(angle)+(20-lift)*Math.cos(angle));
          }
          ctx.stroke();ctx.strokeStyle='#be945c';ctx.lineWidth=2;ctx.stroke();
          ctx.rotate(angle);ctx.translate(0,-lift);sprite('continue',-150,8);suffix='续玩第 '+level+' 关';
          lettering(suffix,0,57,id==='chart'?44:38,'#583d27');ctx.restore();
          bottom=Math.max(bottom,base+98*tagScale);
        }
      }
      if(pressed&&id!==focus){ctx.save();ctx.globalAlpha=.42;sprite(id+'-rim');ctx.restore();}
      ctx.restore();
      hit('dock-'+id,p.label+(suffix?' · '+suffix:''),action,left+x*scale,top+y*scale,(right-x)*scale,(bottom-y)*scale);
    }
    ctx.restore();
    view.step='settings';
    // Keep the gear inside the dock when the viewport adds side gutters.
    const menu=journalNavigationLayout({...v,insetLeft:left},1);
    // Keep the 44px touch box safe while matching the native capsule visually.
    const mx=v.offsetX+menu.x*v.scale,my=v.offsetY+menu.y*v.scale,diameter=34;
    ctx.save();ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
    const cy=Math.max(my+diameter/2,Math.min(my+44-diameter/2,v.navigation?.center??my+22));
    sprite('settings',mx+(44-diameter)/2,cy-diameter/2,diameter,diameter);ctx.restore();
    hit('menu','设置','menu',mx,my,44,44);
    // Titles, state tags, settings and hit boxes have all been painted before
    // the temporary glint or moving buddy can touch the display list.
    if(state){
      ctx.save();
      ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
      ctx.translate(left,top);ctx.scale(scale,scale);
      for(const [id,plate] of Object.entries(plates)){
        view.step=id+'-effects';
        ctx.save();
        try{
          if(!ui.reduced&&(ui.pressedControl==='dock-'+id||(id==='packing'&&ui.pressedControl==='dock-recommend')))pressTransform(plate);
          if(id==='packing')packingPreview();
          else if(!failed.has(id+'-preview'))view.motion.drawPreview(ctx,id,state);
          if(id===focus)try{drawEdge(id,state.edge);}catch(error){fault('focus-rim',error);}
        }catch(error){fault(id+'-preview',error);}
        finally{ctx.restore();}
      }
      ctx.restore();
    }
    view.step='complete';
    view.metrics={focus,level,recommended,routes,scene:{left,top,scale},
      motion:{ready:!!state,visit,choreography,seconds,armTime:state?.armTime??null,cart:state?.cart??null,
        previewProgress:state?.previewProgress??0,reduced:ui.reduced,error:view.motionError??null}};
    if(view.arrival){
      if(view.arrival.overlay(ctx,v,ui.reduced))return [];
      view.arrival=null;
    }
    return controls;
  }
  return view;
}
module.exports={createDockView};
