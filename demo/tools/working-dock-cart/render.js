import {project} from './rig.js';
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};

function triangle(ctx,texture,points,uv){
  const [[x0,y0],[x1,y1],[x2,y2]]=points;
  const [[u0,v0],[u1,v1],[u2,v2]]=uv.map(([u,v])=>[u*texture.width,v*texture.height]);
  const det=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);if(Math.abs(det)<1e-8)return;
  const a=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/det;
  const c=((u1-u0)*(x2-x0)-(u2-u0)*(x1-x0))/det;
  const b=((y1-y0)*(v2-v0)-(y2-y0)*(v1-v0))/det;
  const d=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/det;
  ctx.save();ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.closePath();ctx.clip();
  ctx.transform(a,b,c,d,x0-a*u0-c*v0,y0-b*u0-d*v0);ctx.drawImage(texture,0,0);ctx.restore();
}

// The cart is one continuously projected model. Material textures never change
// direction frame; wheel caps rotate on each bogie's actual 3D axle.
export function createCartRenderer(config,textures){
  const tilt=config.projection.groundTilt,view=unit([0,1,tilt]),light=unit([-.4,-.5,1]);
  return function draw(ctx,pose,{debug=false,heave=0,pitch=0,bridgeLight=0}={}){
    const faces=[],s=pose.scale,B=config.body,center=pose.center,T=pose.direction,N=pose.normal;
    const bob=Math.sin(pose.distance*.19)*.25*s;
    const lift=heave*s+Math.abs(Math.sin(pitch))*B.length*s*.5;
    const local=(u,v,z)=>[center[0]+T[0]*u+N[0]*v,center[1]+T[1]*u+N[1]*v,z+bob+lift+u*Math.sin(pitch)];
    function face(vertices,material,uv=null,outline=true){
      const normal=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
      if(dot(normal,view)<.0001)return;
      faces.push({vertices,material,uv,outline,normal,depth:vertices.reduce((sum,p)=>sum+p[1]+tilt*p[2],0)/vertices.length});
    }
    function quad(v,material,outline=true){face(v,material,[[0,1],[1,1],[1,0],[0,0]],outline);}
    function box(point,u0,u1,v0,v1,z0,z1,material){
      const p=(u,v,z)=>point(u,v,z);
      quad([p(u0,v0,z0),p(u1,v0,z0),p(u1,v0,z1),p(u0,v0,z1)],material);
      quad([p(u1,v1,z0),p(u0,v1,z0),p(u0,v1,z1),p(u1,v1,z1)],material);
      quad([p(u0,v1,z0),p(u0,v0,z0),p(u0,v0,z1),p(u0,v1,z1)],material);
      quad([p(u1,v0,z0),p(u1,v1,z0),p(u1,v1,z1),p(u1,v0,z1)],material);
      quad([p(u0,v0,z1),p(u1,v0,z1),p(u1,v1,z1),p(u0,v1,z1)],material);
    }
    function tube(a,b,r,material,segments=8){
      const axis=unit(sub(b,a)),ref=Math.abs(axis[2])<.8?[0,0,1]:[1,0,0];
      const U=unit(cross(axis,ref)),V=cross(axis,U);
      const ring=(p,i)=>add(p,U.map((v,k)=>r*(v*Math.cos(i/segments*Math.PI*2)+V[k]*Math.sin(i/segments*Math.PI*2))));
      for(let i=0;i<segments;i++)quad([ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i)],material,false);
    }
    const halfLength=B.length*s*.5,halfWidth=pose.gauge*.5+B.widthOverGauge*s;
    const deck=B.deckZ*s,rim=B.rimZ*s;
    box(local,-halfLength,halfLength,-halfWidth,halfWidth,deck,rim,'wood');
    // Bronze trim, corner protectors and handles remain real geometry as the
    // ends and side panels become visible in turn.
    for(const z of [deck,rim])for(const v of [-halfWidth,halfWidth])tube(local(-halfLength,v,z),local(halfLength,v,z),1.15*s,'brass');
    for(const u of [-halfLength,halfLength]){
      for(const v of [-halfWidth,halfWidth])tube(local(u,v,deck),local(u,v,rim+11*s),1.35*s,'brass');
      tube(local(u,-halfWidth,rim+11*s),local(u,halfWidth,rim+11*s),1.35*s,'brass');
      tube(local(u,-halfWidth,deck),local(u,halfWidth,deck),1.2*s,'brass');
    }
    // Parcel: bevelled canvas volume, two leather straps, fine stitched seams.
    const L=B.parcelLength*s*.5,W=pose.gauge*B.parcelWidthRatio*.5,H=B.parcelHeight*s,Z=rim+1*s,bevel=2.4*s;
    const outline=[];
    for(const [cx,cy,start]of [[-L+bevel,-W+bevel,Math.PI],[L-bevel,-W+bevel,Math.PI*1.5],[L-bevel,W-bevel,0],[-L+bevel,W-bevel,Math.PI*.5]])for(let j=0;j<=4;j++){const a=start+j/4*Math.PI*.5;outline.push([cx+Math.cos(a)*bevel,cy+Math.sin(a)*bevel]);}
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];quad([local(...a,Z),local(...b,Z),local(b[0]*.97,b[1]*.97,Z+H-bevel),local(a[0]*.97,a[1]*.97,Z+H-bevel)],'canvas',false);
      const c=[b[0]*.88,b[1]*.88],d=[a[0]*.88,a[1]*.88];quad([local(a[0]*.97,a[1]*.97,Z+H-bevel),local(b[0]*.97,b[1]*.97,Z+H-bevel),local(...c,Z+H),local(...d,Z+H)],'canvas',false);
      face([local(0,0,Z+H),local(...d,Z+H),local(...c,Z+H)],'canvas',[[.5,.5],[.5+d[0]/(2*L),.5+d[1]/(2*W)],[.5+c[0]/(2*L),.5+c[1]/(2*W)]],false);
    }
    for(const u of [-L*.55,L*.55]){
      box(local,u-1.3*s,u+1.3*s,-W*.89,W*.89,Z+H,Z+H+.35*s,'leather');
      for(const v of [-W,W])box(local,u-1.3*s,u+1.3*s,v-.3*s,v+.3*s,Z,Z+H-bevel,'leather');
    }
    // Independent front/rear bogies: both wheel planes follow their own rail
    // tangent instead of being glued to the body's average heading.
    for(const axle of pose.axles){
      const origin=[...axle.center,7*s],half=axle.gauge*.5;
      tube([origin[0]-axle.normal[0]*half,origin[1]-axle.normal[1]*half,origin[2]],[origin[0]+axle.normal[0]*half,origin[1]+axle.normal[1]*half,origin[2]],1.8*s,'iron');
    }
    for(const wheel of pose.wheels){
      const r=wheel.radius,width=B.wheelThickness*s;
      const p=(angle,offset)=>[wheel.center[0]+wheel.tangent[0]*r*Math.cos(angle)+wheel.normal[0]*offset,wheel.center[1]+wheel.tangent[1]*r*Math.cos(angle)+wheel.normal[1]*offset,wheel.center[2]+r*Math.sin(angle)];
      const segments=24;
      for(let i=0;i<segments;i++){
        const a=i/segments*Math.PI*2,b=(i+1)/segments*Math.PI*2;
        quad([p(a,-width*.5),p(a,width*.5),p(b,width*.5),p(b,-width*.5)],'iron',false);
        for(const side of [-1,1]){
          const c=[wheel.center[0]+wheel.normal[0]*width*.5*side,wheel.center[1]+wheel.normal[1]*width*.5*side,wheel.center[2]];
          const uv=angle=>[.5+.5*Math.cos(angle-wheel.roll),.5-.5*Math.sin(angle-wheel.roll)];
          const vertices=side>0?[c,p(b,width*.5),p(a,width*.5)]:[c,p(a,-width*.5),p(b,-width*.5)];
          const coords=side>0?[[.5,.5],uv(b),uv(a)]:[[.5,.5],uv(a),uv(b)];face(vertices,'wheel',coords,false);
        }
      }
    }
    // Ground contact shadow projects onto the track plane, never follows bob.
    ctx.save();ctx.fillStyle='#15120e50';ctx.beginPath();
    for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,u=Math.cos(a)*halfLength*.95,p=local(u,Math.sin(a)*halfWidth*.95,-bob-lift-u*Math.sin(pitch));const q=project(p,config);if(i)ctx.lineTo(...q);else ctx.moveTo(...q);}ctx.fill();ctx.restore();
    faces.sort((a,b)=>a.depth-b.depth);
    for(const f of faces){
      const projected=f.vertices.map(p=>project(p,config));
      const ambient=.74+.26*Math.min(1,pose.progress/.22);
      const shade=Math.min(1,Math.max(.64,.82+.21*dot(f.normal,light)))*ambient;
      const texture=textures[f.material==='leather'?'wood':f.material];
      for(let i=1;i<f.vertices.length-1;i++)triangle(ctx,texture,[projected[0],projected[i],projected[i+1]],[f.uv[0],f.uv[i],f.uv[i+1]]);
      ctx.save();ctx.beginPath();projected.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
      ctx.fillStyle=f.material==='leather'?'#422411aa':`rgba(24,18,12,${1-shade})`;ctx.fill();
      if(bridgeLight&&f.material==='canvas'&&f.normal[2]>.25){
        ctx.fillStyle='rgba(255,204,135,'+(bridgeLight*f.normal[2]*.42)+')';ctx.fill();
      }
      if(f.outline){ctx.strokeStyle='#402c2190';ctx.lineWidth=.45*s;ctx.lineJoin='round';ctx.stroke();}ctx.restore();
    }
    if(debug){
      for(const w of pose.wheels){const q=project([...w.contact,0],config);ctx.fillStyle=w.side<0?'#39e9ff':'#fff28a';ctx.beginPath();ctx.arc(...q,1.8,0,Math.PI*2);ctx.fill();}
    }
    return {faceCount:faces.length,contacts:pose.wheels.map(w=>project([...w.contact,0],config)),bodyAngle:Math.atan2(T[1],T[0]),axleAngles:pose.axles.map(a=>Math.atan2(a.tangent[1],a.tangent[0]))};
  };
}
