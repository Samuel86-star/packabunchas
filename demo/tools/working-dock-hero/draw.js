import {createDockView as baseView} from '../working-dock-motion/draw.js';
import {createCompanions,heroRuntime} from './companions.js';
export {dockFrame,entryRect,IDLE_START} from './motion.js';
export {createSceneSound} from './audio.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/hero/',import.meta.url);
function glow(ctx,x,y,rx,ry,alpha){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha;
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#ffd292');g.addColorStop(.25,'#d89a53a0');g.addColorStop(1,'#bc763000');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
export async function createDockView(canvas,{flight,cartBody,createCrew=createCompanions}={}){
  const [tag,mini,under]=await Promise.all(['continue-tag.png','packing-partner.png','packing-underpaint.png'].map(async name=>{const i=new Image();i.src=new URL(name,source);await i.decode();return i;}));
  const presentation={
    cartBody,createCompanions:createCrew,runtime:heroRuntime,assemblyRest:.37,pressEdge:true,skyStyle:{separatePlanets:!!flight,flightDepth:flight?1:0,stars:26,starGain:.8,tailGain:.55},drawSky:flight?.drawSky,
    resources:{name:'handmade-causal-motion',bitmaps:4,decodedBytes:(tag.width*tag.height+mini.width*mini.height+under.width*under.height+512*256)*4},
    drawPreview(ctx,id,_visit,state){
      if(id==='signal'&&state.stallLight){
        ctx.save();ctx.beginPath();ctx.moveTo(145,382);ctx.lineTo(238,366);ctx.lineTo(246,435);ctx.lineTo(158,453);ctx.closePath();ctx.clip();
        glow(ctx,193,377,62,14,state.stallLight*.33);ctx.restore();
      }
      if(id==='chart'){
        if(state.chartLightA)glow(ctx,633,407,11,11,state.chartLightA*.66);
        if(state.chartLightB)glow(ctx,651,411,10,10,state.chartLightB*.60);
      }
      if(id!=='packing')return;
      const p=state.previewProgress??0,visible=state.previewVisible??1;
      if(p===0&&visible===1&&!state.miniSquash&&!state.miniLook)return;
      ctx.drawImage(under,373,1161);
      const x=415+(173-415)*p,scale=1-.24*p;
      const height=state.hopHeight??0,squash=state.miniSquash??0;
      const y=1205-(height||8*Math.sin(p*Math.PI))+38*scale*squash;
      ctx.save();
      try{
        ctx.globalAlpha=visible;ctx.translate(x,y);
        ctx.rotate(-.07*Math.sin(Math.PI*p)+.065*(state.miniLook??0));
        ctx.scale(scale*(1+(state.previewSettle??0)*.12+squash),scale*(1-(state.previewSettle??0)*.10-squash));
        if(state.miniLook){
          ctx.drawImage(flight.miniCloth,-42,-44);
          ctx.drawImage(flight.miniEyes,-42+2.5*state.miniLook,-44-1.8*state.miniLook);
        }else ctx.drawImage(mini,-42,-44);
      }finally{ctx.restore();}
      if(p===1&&state.previewSettle){
        const left=143,top=1174,right=201,bottom=1236,radius=6;
        ctx.save();
        try{
          ctx.globalAlpha*=Math.min(1,Math.abs(state.previewSettle)*1.8);
          ctx.strokeStyle='#ffe19c';ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(left+radius,top);
          ctx.lineTo(right-radius,top);ctx.quadraticCurveTo(right,top,right,top+radius);
          ctx.lineTo(right,bottom-radius);ctx.quadraticCurveTo(right,bottom,right-radius,bottom);
          ctx.lineTo(left+radius,bottom);ctx.quadraticCurveTo(left,bottom,left,bottom-radius);
          ctx.lineTo(left,top+radius);ctx.quadraticCurveTo(left,top,left+radius,top);
          ctx.closePath();ctx.stroke();
        }finally{ctx.restore();}
      }
    },
    drawTag(ctx,{returning,level,pressed,state,text,drawOriginal}){
      if(!returning){
        ctx.save();ctx.translate(397,1052);ctx.rotate(state.tagAngle??0);ctx.translate(-397,-1052);drawOriginal();ctx.restore();return;
      }
      // Hangers attach to the existing board. Only the physical tag moves;
      // the board title and its touch target never follow the swing.
      const angle=(state.tagAngle??0)+pressed*.02,lift=state.tagLift??0;
      const point=x=>[719+(x-719)*Math.cos(angle)-(1410-1391-lift)*Math.sin(angle),1391+(x-719)*Math.sin(angle)+(1410-1391-lift)*Math.cos(angle)];
      ctx.save();ctx.strokeStyle='#492f1c';ctx.lineWidth=5;ctx.beginPath();for(const x of [600,836]){ctx.moveTo(x,1382);ctx.lineTo(...point(x));}ctx.stroke();ctx.strokeStyle='#be945c';ctx.lineWidth=2;ctx.stroke();ctx.restore();
      ctx.save();ctx.translate(719,1391);ctx.rotate(angle);ctx.translate(-719,-1391-lift);
      ctx.shadowColor='#10191bd0';ctx.shadowBlur=5;ctx.shadowOffsetY=4;ctx.drawImage(tag,569,1398,300,tag.height);ctx.shadowColor='transparent';
      text(`续玩第 ${level} 关`,719,1447,38,'#583d27');ctx.restore();
    },
    drawLighting(ctx,state,t){
      const work=state.workLight??0;
      // A warm task lamp, its metal rim and the actual workbench share one
      // event envelope. No uniform light veil is applied over the painting.
      glow(ctx,382,666,30,24,.045+work*.26);
      glow(ctx,163,654,37,25,.026+work*.08);
      if(work){
        ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=work*.12;
        const beam=ctx.createLinearGradient(382,679,395,920);beam.addColorStop(0,'#ffe5ad00');beam.addColorStop(.2,'#f0b55720');beam.addColorStop(.82,'#e7ab65a0');beam.addColorStop(1,'#e7ab6500');ctx.fillStyle=beam;
        ctx.beginPath();ctx.moveTo(374,679);ctx.lineTo(390,679);ctx.lineTo(493,920);ctx.quadraticCurveTo(392,948,293,920);ctx.closePath();ctx.fill();ctx.restore();
      }
      glow(ctx,491,959,84,44,work*.11);
      ctx.save();ctx.beginPath();ctx.moveTo(145,1024);ctx.lineTo(391,1005);ctx.lineTo(604,1051);ctx.lineTo(511,1063);ctx.lineTo(160,1055);ctx.closePath();ctx.clip();glow(ctx,381,1027,165,27,work*.22);ctx.restore();
      // Far lamps have tiny, independent stable filament drift, not flicker.
      for(const [x,y]of [[194,262],[604,575],[794,556],[726,852],[852,859]])glow(ctx,x,y,17,14,.022+.007*Math.sin(t*.6+x));
      if(state.stallLight)glow(ctx,197,260,35,23,state.stallLight*.65);
      if(state.bridgeLight)glow(ctx,726,843,27,16,state.bridgeLight*.60);
      flight?.drawFrameLight(ctx,state);
    },
  };
  if(flight){presentation.resources.bitmaps+=flight.resources.bitmaps;presentation.resources.decodedBytes+=flight.resources.decodedBytes;presentation.resources.name='handmade-stellar-passage';}
  return baseView(canvas,presentation);
}
