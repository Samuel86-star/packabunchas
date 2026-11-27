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
  const relayFinishes={
    locked:{
      shell:['#75796e','#555e54','#3f423a'], body:['#79776b','#60645a','#484e46'],
      bronze:['#b59d77','#89765d','#564737'], number:'#f0e5ce', relief:'#797669',
    },
    done:{
      shell:['#667c6b','#4d695b','#354b42'], body:['#f7e9cd','#e8d3ad','#c9a977'],
      bronze:['#d8bd8c','#ae8253','#725134'], number:'#392b1d', relief:'#fff0ce',
    },
    current:{
      shell:['#8b9077','#5f7966','#3a5447'], body:['#a96439','#8d4b2b','#643e2b'],
      bronze:['#f8dfa5','#d2a269','#86603e'], number:'#fff0cf', relief:'#b57748',
    },
  };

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

  function relayPort(x,y,on,locked,t){
    const tone=on?'#b48c54':locked?'#817561':'#ab8d60';
    cutPlate(x-11.1,y-4.3,22.2,8.6,2.0,tone,'#514337',.8);
    box(x-8.75,y-2.55,17.5,5.25,1.0,'#353c34','#66563d',.56);
    const wave=t===null?0:Math.sin(Math.PI*t);
    for(let i=0;i<3;i++){
      const at=x+(i-1)*5.0;
      const lamp=on?(wave>.55?'#ffe2a6':'#d9a56b'):locked?'#817868':'#a6c09e';
      circle(at,y+.12,1.25,lamp,'#4d5140',.42);
      if(!locked)circle(at-.25,y-.22,.44,on?'#ffe6b0':'#d8e3ba');
    }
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

  function sectionEnamel(x,y){
    const sea=ctx.createLinearGradient(x-13,y-21,x+11,y+22);
    sea.addColorStop(0,'#64777b');
    sea.addColorStop(.35,'#4d646a');
    sea.addColorStop(.67,'#394b4f');
    sea.addColorStop(.87,'#43575a');
    sea.addColorStop(1,'#555a4d');
    return sea;
  }

  function sectionSignalKey(x,y){
    const brass=enamel(x,y,4,['#d4b579','#a88653','#685235']);
    cutPlate(x-3.75,y-2.8,7.5,5.6,1.15,brass,'#5b4730',.58);
    const star=new Path2D();
    star.moveTo(x,y-2.1);
    star.lineTo(x+.66,y-.67);
    star.lineTo(x+2.15,y);
    star.lineTo(x+.66,y+.64);
    star.lineTo(x,y+2.04);
    star.lineTo(x-.65,y+.64);
    star.lineTo(x-2.14,y);
    star.lineTo(x-.65,y-.67);
    star.closePath();
    ctx.fillStyle='#f0d29d';
    ctx.fill(star);
    circle(x,y,.54,'#5d6a66');
  }

  function sideCouplers(x,y){
    for(const side of [-1,1]){
      const socket=x+side*31.25;
      const approach=x+side*39;
      const copper=ctx.createLinearGradient(approach,y,socket,y);
      copper.addColorStop(0,'rgba(183,137,91,0)');
      copper.addColorStop(1,'rgba(208,157,101,.93)');
      for(const pinY of [y-3.4,y+.92]){
        line([[approach,pinY-.24],[socket,pinY-.24]],copper,1.35);
      }
      const housing=enamel(socket,y-1.05,5.3,['#bd9c6a','#9a754d','#604931']);
      cutPlate(socket-3.4,y-6.2,6.8,10.35,1.55,housing,'#58422e',.79);
      for(const pinY of [y-3.4,y+.92]){
        box(socket-2.95,pinY-1.4,5.9,2.8,.7,'#694b32','#553e2b',.50);
        line([[socket-2.08,pinY-.61],[socket+2.08,pinY-.61]],'#d9af7a',.64);
        const crimp=socket+side*1.0;
        line([[crimp,pinY-.72],[crimp,pinY+.73]],'#b88a56',.68);
      }
    }
  }

  if (state === 'action') {
    continueTag(0, 0);
    return;
  }
  const x=0, y=0, on=state==='current', locked=state==='locked'||state==='locked_checkpoint';
  const section=state==='locked_checkpoint';
  const finish=relayFinishes[on?'current':locked?'locked':'done'];
  const t=null;

  const contact=ctx.createRadialGradient(x+1,y+5,15,x+1,y+5,37);
  contact.addColorStop(0,'rgba(41,29,18,.55)');
  contact.addColorStop(.71,'rgba(41,29,18,.23)');
  contact.addColorStop(1,'rgba(41,29,18,0)');
  ctx.save();
  ctx.translate(x+1,y+5);ctx.scale(1,.85);ctx.translate(-x-1,-y-5);
  circle(x+1,y+5,37,contact);
  ctx.restore();

  if(on){
    const warmth=ctx.createRadialGradient(x,y,24,x,y,41);
    warmth.addColorStop(0,'rgba(246,170,78,.42)');
    warmth.addColorStop(.52,'rgba(238,162,70,.15)');
    warmth.addColorStop(1,'rgba(228,143,63,0)');
    circle(x,y,41,warmth);
  }

  const bronze=enamel(x,y,30,finish.bronze);
  const shell=enamel(x,y,28,finish.shell);
  const face=section?sectionEnamel(x,y):enamel(x,y,22,finish.body);

  relayPort(x,y+27.6,on,locked,t);
  cutPlate(x-31.4,y-25,62.8,54,10.3,'#5a402e','#463328',.94);
  cutPlate(x-31.4,y-27.1,62.8,54,10.3,bronze,'#594531',.9);
  cutPlate(x-29.4,y-25.0,58.8,49.8,8.9,shell,locked?'#8e8270':'#d9bd8b',.72);
  for(const side of [-1,1]){
    screw(x+side*26.0,y-13.4,locked);
    screw(x+side*26.0,y+13.4,locked);
    line([[x+side*28.0,y-4.3],[x+side*28.0,y+4.5]],locked?'#7c7a68':'#a0a389',.70);
  }
  circle(x,y,24.4,bronze,locked?'#a7977b':'#e9ce99',.70);
  circle(x,y,22.0,face,section?'#655d46':locked?'#494d43':'#715136',.69);
  rimArc(x,y,21.3,3.46,5.49,section?'rgba(211,204,170,.47)':locked?'rgba(223,215,195,.39)':on?'#e3b37e':'#fff1d2',.68);
  rimArc(x,y,23.65,.43,1.72,locked?'#655b4a':'#96734b',.65);
  relayPort(x,y-26.7,on,locked,t);
  if(section)sectionSignalKey(x,y-26.7);

  if(on){
    sideCouplers(x,y);
  }else if(locked){
    hangingLock(x+24.0,y+22);
  }else if(!on){
    doneStamp(x+24.0,y+22.9);
  }
}
