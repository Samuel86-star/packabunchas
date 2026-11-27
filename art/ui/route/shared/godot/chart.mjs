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

  const instrumentFinishes={
    done:{
      rim:['#e4ca94','#b78d57','#755538'], face:['#f7e8ca','#e9d7b2','#cfb17f'],
      letter:'#392c20', relief:'#fff2d7', liner:'#4d685d',
    },
    current:{
      rim:['#fce3ab','#d7a164','#855535'], face:['#ab633a','#854a30','#63392a'],
      letter:'#fff0ce', relief:'#bf7f50', liner:'#75472b',
    },
    locked:{
      rim:['#b9aa8f','#8e7b63','#594a3b'], face:['#737269','#626358','#494d45'],
      letter:'#f0e4cb', relief:'#827969', liner:'#4b524a',
    },
    section:{
      rim:['#c7af82','#a58c63','#66543d'], face:['#647b7e','#4c6368','#3b5054'],
      letter:'#f1e5cb', relief:'#82938b', liner:'#394e4b',
    },
  };

  function keyedPlate(x,y,r){
    const a=.283;
    const edge=r*Math.cos(a),throat=r*Math.sin(a);
    const left=x-edge,right=x+edge;
    const cut=new Path2D();
    cut.moveTo(right,y+throat);
    cut.arc(x,y,r,a,Math.PI-a);
    cut.quadraticCurveTo(left+.22,y+6.65,left+.12,y+4.25);
    cut.quadraticCurveTo(left+.09,y+3.35,left+.83,y+3.35);
    cut.lineTo(left+2.0,y+3.35);
    cut.lineTo(left+3.44,y+6.62);
    cut.quadraticCurveTo(left+3.67,y+7.13,left+4.32,y+7.13);
    cut.lineTo(left+5.42,y+7.13);
    cut.quadraticCurveTo(left+6.15,y+7.13,left+6.15,y+6.25);
    cut.lineTo(left+6.15,y-6.25);
    cut.quadraticCurveTo(left+6.15,y-7.13,left+5.42,y-7.13);
    cut.lineTo(left+4.32,y-7.13);
    cut.quadraticCurveTo(left+3.67,y-7.13,left+3.44,y-6.62);
    cut.lineTo(left+2.0,y-3.35);
    cut.lineTo(left+.83,y-3.35);
    cut.quadraticCurveTo(left+.09,y-3.35,left+.12,y-4.25);
    cut.quadraticCurveTo(left+.22,y-6.65,left,y-throat);
    cut.arc(x,y,r,Math.PI+a,2*Math.PI-a);
    cut.quadraticCurveTo(right+.07,y-6.0,right+.27,y-4.15);
    cut.quadraticCurveTo(right+.37,y-3.41,right+1.12,y-3.41);
    cut.lineTo(right+2.1,y-3.41);
    cut.lineTo(right+3.57,y-6.6);
    cut.quadraticCurveTo(right+3.83,y-7.17,right+4.48,y-7.17);
    cut.lineTo(right+6.21,y-7.17);
    cut.quadraticCurveTo(right+7.18,y-7.17,right+7.18,y-6.21);
    cut.lineTo(right+7.18,y+6.21);
    cut.quadraticCurveTo(right+7.18,y+7.17,right+6.21,y+7.17);
    cut.lineTo(right+4.48,y+7.17);
    cut.quadraticCurveTo(right+3.83,y+7.17,right+3.57,y+6.6);
    cut.lineTo(right+2.1,y+3.41);
    cut.lineTo(right+1.12,y+3.41);
    cut.quadraticCurveTo(right+.37,y+3.41,right+.27,y+4.15);
    cut.quadraticCurveTo(right+.07,y+6.0,right,y+throat);
    cut.closePath();
    return cut;
  }

  function outline(path,fill,stroke,width){
    if(fill){ctx.fillStyle=fill;ctx.fill(path);}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke(path);}
  }

  function chartStar(x,y,size,fill){
    const a=size*.26;
    ctx.beginPath();
    ctx.moveTo(x,y-size);ctx.lineTo(x+a,y-a);
    ctx.lineTo(x+size,y);ctx.lineTo(x+a,y+a);
    ctx.lineTo(x,y+size);ctx.lineTo(x-a,y+a);
    ctx.lineTo(x-size,y);ctx.lineTo(x-a,y-a);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }

  function graduations(x,y,on,locked,section){
    for(let i=0;i<16;i++){
      const theta=Math.PI*.125*i;
      if(i===0||i===8)continue;
      const principal=i%4===0;
      const chapterTick=section&&[10,11,13,14].includes(i);
      const r=principal||chapterTick?24.9:25.75;
      const length=principal?2.85:chapterTick?3.05:1.9;
      const c=Math.cos(theta),s=Math.sin(theta);
      const tips=[[x+c*r,y+s*r],[x+c*(r+length),y+s*(r+length)]];
      const tint=locked?(principal?'#c9b48e':'#948470'):(principal?'#f8dfa6':'#d9ae79');
      if(chapterTick){
        line(tips.map(([px,py])=>[px+.25,py+.41]),'#6b543b',1.26);
        line(tips,'#d9b477',.9);
      }else{
        line(tips,tint,principal?.87:.62);
      }
    }
    if(on)rimArc(x,y,27.5,4.18,5.22,'#ffe6ae',.80);
  }

  function engravedMoon(x,y){
    const mx=x-7.0,my=y-13.8;
    const crescent=new Path2D();
    crescent.moveTo(mx+1.25,my-4.05);
    crescent.bezierCurveTo(mx-3.37,my-4.33,mx-4.95,my+.94,mx-1.89,my+3.09);
    crescent.quadraticCurveTo(mx+.56,my+4.8,mx+3.06,my+2.74);
    crescent.bezierCurveTo(mx-.75,my+3.2,mx-1.75,my-1.35,mx+1.25,my-4.05);
    crescent.closePath();
    const gold=enamel(mx,my,3.9,['#efd09a','#d8aa74','#aa794e']);
    outline(crescent,gold,'rgba(102,65,41,.77)',.55);
    chartStar(x+.18,y-14.8,1.59,'#d4a976');
  }

  if (state === 'action') {
    continueTag(0, 0);
    return;
  }
  const x=0, y=0, on=state==='current', locked=state==='locked'||state==='locked_checkpoint';
  const section=state==='locked_checkpoint';
  const style=instrumentFinishes[on?'current':section?'section':locked?'locked':'done'];

  const occlusion=ctx.createRadialGradient(x+1,y+5,14,x+1,y+5,36.5);
  occlusion.addColorStop(0,'rgba(39,28,24,.57)');
  occlusion.addColorStop(.72,'rgba(39,28,24,.29)');
  occlusion.addColorStop(1,'rgba(39,28,24,0)');
  ctx.save();
  ctx.translate(x+1,y+5);ctx.scale(1,.85);ctx.translate(-x-1,-y-5);
  circle(x+1,y+5,36.5,occlusion);
  ctx.restore();
  if(on){
    const warm=ctx.createRadialGradient(x,y,26,x,y,40);
    warm.addColorStop(0,'rgba(237,166,78,.41)');
    warm.addColorStop(.54,'rgba(237,166,78,.14)');
    warm.addColorStop(1,'rgba(237,166,78,0)');
    circle(x,y,40,warm);
  }

  outline(keyedPlate(x,y+2.35,29.35),'#564033','#473629',.86);
  const profile=keyedPlate(x,y,29.35);
  outline(profile,enamel(x,y,29,style.rim),locked?'#54493d':'#634a30',.96);
  ctx.save();
  ctx.clip(profile);
  rimArc(x,y,28.28,3.62,5.66,locked?'#c5b498':'#f4dbab',.93);
  rimArc(x,y,28.28,.50,2.53,locked?'#675747':'#7b5a3e',.79);
  const tabInk=locked?'#b4a08a':'#f1ca8e';
  line([[x+30.95,y-3.03],[x+32.25,y-6.25],[x+34.15,y-6.25]],tabInk,.76);
  line([[x+34.48,y-4.9],[x+34.48,y+4.73]],locked?'#76624d':'#b18b5f',.62);
  line([[x-26.1,y+3.87],[x-24.52,y+7.61],[x-22.0,y+7.35]],locked?'#9d8a72':'#d2ad77',.79);
  line([[x-25.72,y-4.02],[x-24.33,y-7.37],[x-22.05,y-7.32]],locked?'#584f44':'#78583e',.84);
  graduations(x,y,on,locked,section);
  circle(x,y,24.0,style.liner,locked?'#9c8a73':'#d1a878',.7);
  circle(x,y,21.5,enamel(x,y,21.5,style.face),locked?'#47463d':'#966b46',.7);
  if(!on)rimArc(x,y,20.72,3.55,5.25,locked?'rgba(220,208,185,.37)':'#fff1cc',.69);
  if(section){
    const bezel=enamel(x,y-26.3,3.6,['#cdb57f','#ad8c57','#68543c']);
    circle(x,y-26.35,3.4,bezel,'#645238',.50);
    chartStar(x,y-26.35,2.34,'#f4d69c');
  }

  if(on)engravedMoon(x,y);
  ctx.restore();
  if(locked){
    hangingLock(x+23,y+21.5);
  }else if(!on){
    doneStamp(x+22.8,y+22.6);
  }
}
