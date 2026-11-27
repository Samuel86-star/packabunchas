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
  function check(x,y,color){
    line([[x-4,y],[x-1,y+3],[x+4,y-3]],color,1.8);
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
  function enamel(x,y,r,[light,mid,dark]){
    const tone=ctx.createLinearGradient(x-r*.7,y-r,x+r*.58,y+r);
    tone.addColorStop(0,light);
    tone.addColorStop(.47,mid);
    tone.addColorStop(1,dark);
    return tone;
  }

  function cutPlate(x,y,w,h,c,fill,stroke,weight=1){
    const outline=new Path2D();
    outline.moveTo(x+c,y);
    outline.lineTo(x+w-c,y);
    outline.lineTo(x+w,y+c);
    outline.lineTo(x+w,y+h-c);
    outline.lineTo(x+w-c,y+h);
    outline.lineTo(x+c,y+h);
    outline.lineTo(x,y+h-c);
    outline.lineTo(x,y+c);
    outline.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill(outline);}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke(outline);}
  }

  function rimArc(x,y,r,from,to,color,weight){
    ctx.beginPath();ctx.arc(x,y,r,from,to);
    ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.lineCap='round';ctx.stroke();
  }

  function screw(x,y,muted){
    circle(x,y,1.55,muted?'#a6977e':'#d8bc88','#53422f',.55);
    line([[x-.59,y+.42],[x+.6,y-.41]],'#67513d',.57);
  }


  function doneStamp(x,y){
    const bronze=enamel(x,y,7.2,['#e8d4a7','#b39462','#654c37']);
    const patina=enamel(x,y,5.4,['#78937d','#537561','#32554a']);
    circle(x+.22,y+1.45,7.05,'#50372a');
    circle(x,y,7.05,bronze,'#604b37',.68);
    circle(x,y,5.37,patina,'#405442',.56);
    rimArc(x,y,5.12,3.64,5.07,'#a9c49b',.60);
    ctx.save();ctx.translate(x,y+.42);ctx.scale(.70,.70);
    check(0,0,'#f0ebc5');
    ctx.restore();
  }

  function continueTag(x,y){
    const rim=enamel(x,y+40,13,['#dac099','#b18756','#735137']);
    cutPlate(x-27.8,y+31.5,55.6,17.5,3.1,rim,'#5d4630',.88);
    cutPlate(x-22.7,y+33.6,45.4,13.25,2.4,'#ecd4a6','#a5845c',.68);
    screw(x-24.4,y+39.7,false);
    screw(x+24.4,y+39.7,false);
  }

  const convoyFinishes={
    done:{
      bezel:['#debf89','#b08554','#6b4a34'], face:['#f7e9cb','#ead5ae','#c8aa79'],
      plate:['#6c8473','#4f685a','#314d44'], number:'#39291f', relief:'#fff0d0',
    },
    current:{
      bezel:['#ffe2a3','#d39a58','#865235'], face:['#ab6439','#8e4b2e','#663a2a'],
      plate:['#768a72','#577161','#344c44'], number:'#ffedcb', relief:'#ac6c4a',
    },
    locked:{
      bezel:['#b7a890','#8d7e67','#5d5144'], face:['#757368','#626157','#4b4d46'],
      plate:['#74766c','#5f665b','#434b43'], number:'#f0e4cc', relief:'#7e7669',
    },
    section:{
      bezel:['#cdb58b','#9f855f','#62533f'], face:['#647b80','#4c6468','#3f5151'],
      plate:['#64796c','#506457','#3c4b45'], number:'#f1e5ca', relief:'#7e877b',
    },
  };

  function signalFlag(x,y,mode){
    const metal=enamel(x,y,8.5,['#c4a77d','#8e7553','#5f4a37']);
    cutPlate(x-4.7,y-8.75,9.4,17.5,2.35,metal,'#513d30',.8);
    box(x-3.28,y-6.65,6.56,13.0,2,'#353938','#675943',.64);
    const lamps=[
      [y-3.22,mode==='current'?'#edaa56':'#655b4f',mode==='current'?'#ffe0a2':null],
      [y+3.02,mode==='done'?'#81ae77':'#4c554c',mode==='done'?'#bdd89d':null],
    ];
    for(const [py,glass,spark] of lamps){
      circle(x,py,2.26,'#282a27','#a08b6c',.40);
      if(spark){
        const amber=mode==='current';
        const warmth=ctx.createRadialGradient(x,py,1,x,py,2.77);
        warmth.addColorStop(0,amber?'rgba(254,186,88,.41)':'rgba(144,196,104,.38)');
        warmth.addColorStop(1,'rgba(135,109,82,0)');
        circle(x,py,2.77,warmth);
        circle(x,py,1.93,amber?'#ffc374':'#9ec783');
        circle(x-.36,py-.50,.82,amber?'#fff0c0':'#e2edb5');
      }else{
        circle(x,py,1.67,glass);
        if(spark)circle(x-.39,py-.54,.66,spark);
      }
    }
    line([[x-2.9,y-7.72],[x+2.7,y-7.72]],'#d5bb91',.56);
  }

  function slottedPins(x,y,finish,locked){
    for(const shift of [-1,1]){
      const px=x+shift*27.35;
      cutPlate(px-4.1,y-5.1,8.2,10.2,1.65,finish,'#4f4637',.82);
      box(px-2.45,y-1.28,4.9,2.56,.85,'#4d4134',locked?'#988778':'#b7996a',.51);
      line([[px-2.28,y-3.42],[px+2.12,y-3.42]],locked?'#b2a28b':'#d5b886',.64);
    }
  }

  if (state === 'action') {
    continueTag(0, 0);
    return;
  }
  const x=0, y=0, on=state==='current', locked=state==='locked'||state==='locked_checkpoint';
  const section=state==='locked_checkpoint';
  const mode=on?'current':locked?'locked':'done';
  const style=convoyFinishes[section?'section':mode];

  const shade=ctx.createRadialGradient(x+1,y+4,14,x+1,y+4,35);
  shade.addColorStop(0,'rgba(44,29,24,.56)');
  shade.addColorStop(.77,'rgba(44,29,24,.23)');
  shade.addColorStop(1,'rgba(44,29,24,0)');
  ctx.save();
  ctx.translate(x+1,y+4);ctx.scale(1,.82);ctx.translate(-x-1,-y-4);
  circle(x+1,y+4,35,shade);
  ctx.restore();

  if(on){
    const glint=ctx.createRadialGradient(x,y,25,x,y,38);
    glint.addColorStop(0,'rgba(244,174,78,.38)');
    glint.addColorStop(.58,'rgba(236,167,74,.14)');
    glint.addColorStop(1,'rgba(234,160,65,0)');
    circle(x,y,38,glint);
  }

  const clasp=enamel(x,y,29,style.bezel);
  cutPlate(x-30.4,y-16.8,60.8,37.8,7.24,'#574539','#44392e',.92);
  cutPlate(x-30.4,y-18.8,60.8,38.8,7.24,enamel(x,y,23,style.plate),
    locked?'#5e5648':'#87714f',.88);
  slottedPins(x,y,clasp,locked);
  circle(x,y+2,27.65,'#614a37','#4f3c2e',.86);
  circle(x,y,28.25,clasp,locked?'#665845':'#775a3a',.90);
  rimArc(x,y,27.47,3.73,5.28,locked?'#d3c1a4':'#f4ddaa',.80);
  rimArc(x,y,27.15,.5,1.87,locked?'#726654':'#92704d',.74);
  circle(x,y,23.50,locked?'#454c44':on?'#704127':'#3d5d4e',locked?'#ab9980':'#d7b483',.78);
  circle(x,y,21.25,enamel(x,y,21,style.face),locked?'#514e43':'#8d6542',.72);
  rimArc(x,y,20.45,3.65,5.23,locked?'rgba(220,211,188,.42)':on?'#e6b27b':'#fff0cf',.72);

  signalFlag(x-20.1,y-20.3,mode);
  for(const side of [-1,1]){
    screw(x+side*17.1,y+20.1,locked);
  }
  if(section){
    const crest=enamel(x,y-25.65,4.45,['#d6b981','#a68754','#69563c']);
    cutPlate(x-4.3,y-28.6,8.6,6.1,1.3,crest,'#64523d',.5);
    const engraving=[[x-1.14,y-23.74],[x-1.14,y-27.44]];
    const branch=[[x-1.14,y-25.08],[x+.46,y-25.91],[x+2.04,y-27.18]];
    for(const stroke of [engraving,branch]){
      line(stroke.map(([u,v])=>[u+.29,v+.38]),'#685034',1.08);
      line(stroke,'#e0bd7f',.78);
    }
  }

  if(locked){
    hangingLock(x+23,y+21.35);
  }else if(!on){
    doneStamp(x+22.85,y+21.55);
  }
}
