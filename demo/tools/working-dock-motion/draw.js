import {createEffect} from '../working-dock-environment/effects.js';
import {createAssembly,createCompanions} from './assembly.js';
import {createCartLayer} from '../working-dock-cart/layer.js';
export {dockFrame,IDLE_START} from './motion.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/life/',import.meta.url);
const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
async function image(url){const i=new Image();const u=new URL(url);u.searchParams.set('revision','layered-life');i.src=u;await i.decode();return i;}
async function json(name){const r=await fetch(new URL(name,source),{cache:'no-store'});if(!r.ok)throw new Error(name);return r.json();}
export async function createDockView(canvas,presentation={}){
  const [cuts,placements]=await Promise.all([json('source/cuts.json'),json('placements.json')]);
  const names=['scene-patches.png','berth-clean.png','berth-foreground.png','recommend-blank.png',...Object.keys(cuts.plates).flatMap(id=>['frame','preview','icon','rim'].map(part=>`plates/${id}-${part}.png`))];
  const loaded=await Promise.all(names.map(async n=>[n,await image(new URL(n,source))]));
  const assets=Object.fromEntries(loaded);
  const master=await image(new URL('../../../docs/review/home/legacy-art/lobby-first-visit.png',import.meta.url));
  const font=new FontFace('Dock Display',`url(${new URL('dock-display.ttf',source)})`);await font.load();document.fonts.add(font);
  const face=new FontFace('Dock Copy',`url(${new URL('../../../assets/fonts/star-journal.ttf',import.meta.url)})`);await face.load();document.fonts.add(face);
  const sky=make(470,267),water=make(470,396),berth=make(650,518),full=make(941,1672);
  const [skyEffect,waterEffect,assembly,companions,cartLayer]=await Promise.all([createEffect(sky,'sky'),createEffect(water,'water'),createAssembly(berth.getContext('2d'),image,presentation.runtime),(presentation.createCompanions??createCompanions)(full.getContext('2d'),image),createCartLayer(image,presentation.cartBody)]);
  const ctx=full.getContext('2d'),out=canvas.getContext('2d');
  const module=new URLSearchParams(location.search).get('module')??'all';
  const enabled=id=>module==='all'||module===id;
  function blit(context,name){const [x,y]=placements[name];context.drawImage(assets[name],x,y);}
  function text(label,x,y,size,color,family='Dock Display'){
    ctx.font=`${size}px "${family}"`;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';
    const m=ctx.measureText(label);const baseline=y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
    ctx.fillText(label,x,baseline);
  }
  function edge(id,phase,stable){
    if(phase===null&&!stable)return;
    const c=cuts.plates[id],rim=assets[`plates/${id}-rim.png`],box=placements[`plates/${id}-rim.png`];
    const mask=make(box[2],box[3]),b=mask.getContext('2d');b.drawImage(rim,0,0);b.globalCompositeOperation='source-in';
    if(stable)b.fillStyle='#d4a969';else{
      const center=-50+(c.rect[2]+120)*phase;
      const gradient=b.createLinearGradient(center-55,0,center+55,box[3]);
      gradient.addColorStop(0,'#ffe0a000');gradient.addColorStop(.42,'#f6cb7e60');gradient.addColorStop(.52,'#ffe8b9ed');gradient.addColorStop(.65,'#f6cb7e60');gradient.addColorStop(1,'#ffe0a000');b.fillStyle=gradient;
    }
    b.fillRect(0,0,mask.width,mask.height);ctx.save();ctx.globalAlpha=stable?.42:1;ctx.drawImage(mask,box[0],box[1]);ctx.restore();
  }
  function tag(returning,level,pressed,state){
    if(presentation.drawTag){presentation.drawTag(ctx,{returning,level,pressed,state,text,drawOriginal:()=>tagOriginal(returning,level,pressed)});return;}
    tagOriginal(returning,level,pressed);
  }
  function tagOriginal(returning,level,pressed){
    if(!returning){
      ctx.save();ctx.translate(397,1052);ctx.rotate(.024*pressed);ctx.translate(-397,-1052);blit(ctx,'recommend-blank.png');
      ctx.save();ctx.translate(447,1083);ctx.rotate(.25);text('推荐',0,0,32,'#fff1c9');ctx.restore();ctx.restore();
    }else{
      ctx.save();ctx.fillStyle='#ead4ad';ctx.strokeStyle='#885e36';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(592,1401,246,51,12);ctx.fill();ctx.stroke();
      ctx.strokeStyle='#b29164';ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.beginPath();ctx.roundRect(599,1408,232,37,7);ctx.stroke();ctx.setLineDash([]);
      text(`续玩第 ${level} 关`,715,1426,29,'#57412e','Dock Copy');ctx.restore();
    }
  }
  function plaque(id,visit,state,pressed,press,level,reduced){
    const c=cuts.plates[id],[x,y,w,h]=c.rect,p=pressed===id?press:0,cx=x+w/2,cy=y+h/2;
    ctx.save();ctx.translate(cx,cy+p*4);ctx.scale(1-.02*p,1-.02*p);ctx.translate(-cx,-cy);
    ctx.shadowColor='#16120f70';ctx.shadowBlur=5-4*p;ctx.shadowOffsetY=4-3*p;blit(ctx,`plates/${id}-frame.png`);ctx.shadowColor='transparent';
    blit(ctx,`plates/${id}-preview.png`);
    if(presentation.drawPreview)presentation.drawPreview(ctx,id,visit,state);
    blit(ctx,`plates/${id}-icon.png`);
    text(c.label,...c.title,c.color);
    if(p){ctx.save();ctx.clip(new Path2D(c.path));ctx.lineWidth=8;ctx.strokeStyle=`rgba(30,20,12,${p*.48})`;ctx.stroke(new Path2D(c.path));ctx.restore();}
    if(id===state.focus){
      if(reduced||visit==='return')edge(id,null,true);
      if(enabled('plates')&&!reduced)edge(id,state.edge,false);
    }
    if(p&&presentation.pressEdge)edge(id,null,true);
    if(id==='packing'&&visit==='first')tag(false,level,p,state);
    if(id==='convoy'&&visit==='return')tag(true,level,p,state);
    ctx.restore();
  }
  const lights=[[194,262,16],[163,652,12],[382,663,12],[604,575,9],[794,556,10],[726,852,7],[852,859,7]];
  const render=(layout,visit,state,pressed,press,level,{ambient,reduced})=>{
    const t=ambient??0,moving=!reduced;
    ctx.clearRect(0,0,941,1672);ctx.drawImage(master,0,0,941,1672);
    skyEffect.draw(t,moving&&enabled('environment'),presentation.skyStyle);ctx.drawImage(sky,0,0,941,535);
    presentation.drawSky?.(ctx,state,t);
    waterEffect.draw(t,moving&&enabled('environment'),{work:enabled('crew')?(state.workLight??0):0,transit:state.transitLight??0,transitX:state.transit?.x??470});ctx.drawImage(water,0,880,941,792);
    const b=berth.getContext('2d');b.clearRect(0,0,650,518);blit(b,'berth-clean.png');assembly(enabled('crew')?(state.armTime??presentation.assemblyRest??null):(presentation.assemblyRest??null));blit(b,'berth-foreground.png');ctx.drawImage(berth,0,535);
    if(presentation.drawLighting&&enabled('environment'))presentation.drawLighting(ctx,state,t);
    companions(enabled('crew')?state.crew:0,enabled('crew')?state.peach:0,enabled('crew')&&state.blink,enabled('crew')?state:{});
    globalThis.dockMotionCart=cartLayer.draw(ctx,enabled('cart')?state.cart:null,{heave:state.cartHeave??0,pitch:state.cartPitch??0,opacity:state.cartOpacity??1,bridgeLight:state.bridgeLight??0});
    // Replace only the footprints of removed boards, preserving the approved
    // sky/water masks and every unaffected piece of architecture.
    blit(ctx,'scene-patches.png');
    if(!presentation.drawLighting&&moving&&enabled('environment'))for(const [x,y,r]of lights){
      const opacity=.025*(1+Math.sin(t*.7+x));ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=opacity;
      const g=ctx.createRadialGradient(x,y,0,x,y,r*1.7);g.addColorStop(0,'#ffd08a');g.addColorStop(1,'#ffd08a00');ctx.fillStyle=g;ctx.fillRect(x-r*2,y-r*2,r*4,r*4);ctx.restore();
    }
    for(const id of Object.keys(cuts.plates))plaque(id,visit,state,pressed,press,level,reduced);
    out.setTransform(1,0,0,1,0,0);out.fillStyle='#142236';out.fillRect(0,0,canvas.width,canvas.height);
    const ratio=canvas.width/layout.width;out.setTransform(ratio*layout.scale,0,0,ratio*layout.scale,0,layout.top*ratio);out.drawImage(full,0,0);
  };
  render.resources={source:cuts.master,spine:'4.2.119',module,cartMode:cartLayer.resources.mode,bitmaps:loaded.length+cartLayer.resources.bitmaps,decodedBytes:loaded.reduce((sum,[,i])=>sum+i.width*i.height*4,0)+cartLayer.resources.decodedBytes};
  if(presentation.resources){render.resources.bitmaps+=presentation.resources.bitmaps;render.resources.decodedBytes+=presentation.resources.decodedBytes;render.resources.presentation=presentation.resources.name;}
  globalThis.dockMotionResources=render.resources;
  return render;
}
