// Editable drawing adapted from this station's approved level-select proof.
export function paintBadge(ctx, state) {
  function box(x,y,w,h,r,fill,stroke,line=1){
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  }
  function circle(x,y,r,fill,stroke,line=1){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  }
  function line(points,color,weight=1){
    ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  }
  function hangingLock(x,y){
    const shadow=ctx.createRadialGradient(x+.9,y+5,1,x+.9,y+5,5.9);
    shadow.addColorStop(0,'rgba(40,29,22,.62)');
    shadow.addColorStop(1,'rgba(40,29,22,0)');
    ctx.save();ctx.translate(x+.9,y+4.7);ctx.scale(1,.45);ctx.translate(-x-.9,-y-4.7);
    circle(x+.9,y+4.7,5.9,shadow);ctx.restore();

    ctx.beginPath();ctx.moveTo(x-3.05,y+.3);ctx.lineTo(x-3.05,y-2.05);
    ctx.bezierCurveTo(x-3.05,y-6.05,x+3.05,y-6.05,x+3.05,y-2.05);
    ctx.lineTo(x+3.05,y+.3);
    const shackle=ctx.createLinearGradient(x-3.1,y-6,x+3,y+1);
    shackle.addColorStop(0,'#edca92');
    shackle.addColorStop(.48,'#a88b63');
    shackle.addColorStop(1,'#5c5140');
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.lineWidth=2.5;ctx.strokeStyle='#40372d';ctx.stroke();
    ctx.lineWidth=1.58;ctx.strokeStyle=shackle;ctx.stroke();

    const body=ctx.createLinearGradient(x-5,y-.75,x+5,y+6.1);
    body.addColorStop(0,'#d1b581');body.addColorStop(.31,'#b8996a');
    body.addColorStop(.67,'#94714c');body.addColorStop(1,'#624f3c');
    box(x-5.15,y-.4,10.45,6.65,1.34,body,'#3b3026',.75);
    line([[x-3.85,y+.52],[x+3.7,y+.52]],'#e1c49a',.65);
    line([[x-3.6,y+5.25],[x+3.55,y+5.25]],'#866647',.55);
    circle(x,y+2.6,.91,'#392e25');
    line([[x,y+2.85],[x-.13,y+4.04]],'#392e25',.84);
  }
  function check(x,y,color){
    line([[x-4,y],[x-1,y+3],[x+4,y-3]],color,1.8);
  }
  function metalGradient(x,y,stops){
    const gradient=ctx.createLinearGradient(x-20,y-27,x+24,y+26);
    for(const [position,color] of stops)gradient.addColorStop(position,color);
    return gradient;
  }
  function inset(x,y,size,palette){
    const glaze=ctx.createLinearGradient(x-11,y-size,x+9,y+size);
    for(const [position,color] of palette)glaze.addColorStop(position,color);
    circle(x,y,size,glaze);
  }
  function arc(x,y,r,a,b,stroke,width){
    ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.strokeStyle=stroke;ctx.lineWidth=width;
    ctx.lineCap='round';ctx.stroke();
  }
  function chamferedPlate(x,y,w,h,c,fill,stroke){
    ctx.beginPath();
    ctx.moveTo(x+c,y);ctx.lineTo(x+w-c,y);ctx.lineTo(x+w,y+c);
    ctx.lineTo(x+w,y+h-c);ctx.lineTo(x+w-c,y+h);ctx.lineTo(x+c,y+h);
    ctx.lineTo(x,y+h-c);ctx.lineTo(x,y+c);ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.8;ctx.stroke();}
  }
  function continuePlate(x,y){
    const rise=y+28.5;
    const brass=ctx.createLinearGradient(x,rise,x,rise+17);
    brass.addColorStop(0,'#f0d899');brass.addColorStop(.43,'#d9b773');brass.addColorStop(1,'#ad804e');
    chamferedPlate(x-28.5,rise+1.7,57,16.5,3.5,'#65482b','#503725');
    chamferedPlate(x-28.5,rise,57,16.5,3.5,brass,'#9c7145');
    chamferedPlate(x-24.5,rise+2.1,49,12.4,2.3,'rgba(250,223,165,.61)','#c39c64');
    for(const dx of [-24.8,24.8]){
      circle(x+dx,rise+8.1,1.05,'#e5bf7f','#8f663e',.45);
    }
  }
  function crownMarks(x,y,kind){
    const compass=kind==='current';
    const count=compass?12:24;
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count-Math.PI/2;
      const primary=i%(compass?3:6)===0;
      const from=primary?26:27.25;
      const to=primary?29:28.65;
      const ca=Math.cos(a),sa=Math.sin(a);
      const ink=compass?(primary?'#ffe4a5':'#8f5d39'):(primary?'#e5d2a7':'#a3947b');
      if(compass&&primary){
        ctx.beginPath();
        ctx.moveTo(x+25.6*ca,y+25.6*sa);
        for(const angle of [a-.066,a+.066])ctx.lineTo(x+28.8*Math.cos(angle),y+28.8*Math.sin(angle));
        ctx.closePath();ctx.fillStyle='#ffe0a3';ctx.fill();
      }else{
        line([[x+from*ca,y+from*sa],[x+to*ca,y+to*sa]],ink,primary?1:.58);
      }
    }
  }
  function oreInlay(x,y){
    const gy=y-26.45;
    const facet=ctx.createLinearGradient(x-4.8,gy-3.85,x+4.8,gy+3.9);
    facet.addColorStop(0,'#cba66d');
    facet.addColorStop(.39,'#a48353');
    facet.addColorStop(.55,'#8b6942');
    facet.addColorStop(1,'#654c36');
    ctx.beginPath();
    ctx.moveTo(x,gy-4);ctx.lineTo(x+1.42,gy-1.32);ctx.lineTo(x+4.85,gy);
    ctx.lineTo(x+1.58,gy+1.22);ctx.lineTo(x,gy+4.0);ctx.lineTo(x-1.53,gy+1.25);
    ctx.lineTo(x-4.8,gy);ctx.lineTo(x-1.40,gy-1.32);ctx.closePath();
    ctx.fillStyle=facet;ctx.fill();
    ctx.strokeStyle='#58422b';ctx.lineWidth=.68;ctx.stroke();
    line([[x-3.1,gy],[x-1.17,gy-1.19],[x,gy-3.18]],'#e2c690',.58);
    ctx.beginPath();
    ctx.moveTo(x,gy-1.38);ctx.lineTo(x+1.54,gy);ctx.lineTo(x,gy+1.48);
    ctx.lineTo(x-1.33,gy);ctx.closePath();ctx.fillStyle='#616357';ctx.fill();
  }
  const enamelPalettes={
    done:[[0,'#f6ead0'],[.44,'#e9d9b6'],[.8,'#dbc59b'],[1,'#c8ad7f']],
    current:[[0,'#82472c'],[.32,'#a75e34'],[.66,'#8b472b'],[1,'#653628']],
    locked:[[0,'#797368'],[.43,'#666153'],[1,'#4d483e']],
    core:[[0,'#58656a'],[.42,'#4c5556'],[.6,'#454d4f'],[.79,'#414c50'],[.92,'#475255'],[1,'#4d524c']],
  };
  const rimPalettes={
    done:[[0,'#87613c'],[.24,'#e1c189'],[.43,'#c39b5e'],[.6,'#a57748'],[.84,'#7d5633'],[1,'#69462b']],
    current:[[0,'#b78649'],[.19,'#ffe1a0'],[.34,'#eac275'],[.52,'#bb8647'],[.79,'#db9d55'],[1,'#875436']],
    locked:[[0,'#716052'],[.27,'#b49e7d'],[.52,'#93806a'],[1,'#625343']],
    core:[[0,'#74614e'],[.2,'#d2b482'],[.48,'#a7875f'],[.86,'#806745'],[1,'#5e5143']],
  };

  if (state === 'action') {
    continuePlate(0, 0);
    return;
  }
  const x=0, y=0, on=state==='current', locked=state==='locked'||state==='locked_checkpoint';
  const core=state==='locked_checkpoint';
  const kind=on?'current':locked?(core?'core':'locked'):'done';

  const shadow=ctx.createRadialGradient(x+1.5,y+6,5,x+1.5,y+6,33.5);
  shadow.addColorStop(0,'rgba(50,32,22,.49)');
  shadow.addColorStop(.78,'rgba(50,32,22,.36)');
  shadow.addColorStop(1,'rgba(50,32,22,0)');
  ctx.save();ctx.translate(x+1.5,y+6);ctx.scale(1,.84);ctx.translate(-x-1.5,-y-6);
  circle(x+1.5,y+6,33.5,shadow);ctx.restore();

  if(on){
    const intensity=.42;
    const aura=ctx.createRadialGradient(x,y,25,x,y,40);
    aura.addColorStop(0,'rgba(249,179,86,'+(.15+intensity*.085)+')');
    aura.addColorStop(.5,'rgba(249,179,86,'+(.065+intensity*.08)+')');
    aura.addColorStop(1,'rgba(249,179,86,0)');
    circle(x,y,40,aura);
  }
  const brass=metalGradient(x,y,rimPalettes[kind]);
  circle(x,y+1.8,29.7,on?'#66422b':'#59432f',null);
  circle(x,y,30.2,brass,on?'#79502a':'#61503d',.95);
  circle(x,y,28.7,null,on?'#f5d48c':'rgba(243,221,171,.48)',.62);
  circle(x,y,25.15,on?'#8d5c33':'#665039','rgba(242,207,146,.55)',.72);
  inset(x,y,24.15,enamelPalettes[kind]);
  arc(x,y,23.9,3.55,5.35,on?'rgba(255,209,134,.7)':locked?'rgba(209,199,174,.31)':'rgba(255,246,223,.69)',.82);
  arc(x,y,29.45,3.49,5.13,on?'#fff0bf':locked?'#bda789':'#f3dfaa',.86);
  arc(x,y,29.1,.22,1.79,on?'rgba(242,175,89,.66)':'rgba(113,78,52,.60)',.78);
  if(on||core){
    crownMarks(x,y,on?'current':'core');
  }else{
    for(const a of [-2.36,.79]){
      const rx=x+27.15*Math.cos(a),ry=y+27.15*Math.sin(a);
      circle(rx,ry,1.15,locked?'#9e8b71':'#d8b67b','#6a512f',.55);
    }
  }
  if(core)oreInlay(x,y);
  if(!on){
    const bx=x+22,by=y+21;
    if(locked){
      hangingLock(bx,by);
    }else{
      const seal=metalGradient(bx,by,[[0,'#557766'],[1,'#314e45']]);
      circle(bx,by+.72,7.35,'#574330');
      circle(bx,by,7.35,seal,'#d8b982',1);
      ctx.save();ctx.translate(bx,by);ctx.scale(.84,.84);check(0,0,'#e9ecc3');ctx.restore();
    }
  }

}
