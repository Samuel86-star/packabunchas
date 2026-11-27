const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const length=v=>Math.hypot(...v);
const unit=v=>{const d=length(v);return v.map(n=>n/d);};
const mix=(a,b,t)=>a+(b-a)*t;

// Ground-space arc length, not screen pixels, determines axle spacing and roll.
export function createTrack(config){
  const tilt=config.projection.groundTilt,points=config.track,samples=[];
  for(let i=0;i<points.length-1;i++)for(let j=0;j<24;j++){
    const t=j/24,a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
    samples.push([0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)));
  }
  samples.push(points.at(-1));
  const tangents=samples.map((p,i)=>{const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];return unit([b[0]-a[0],(b[1]-a[1])/tilt]);});
  const distances=[0];
  for(let i=1;i<samples.length;i++)distances.push(distances.at(-1)+length([samples[i][0]-samples[i-1][0],(samples[i][1]-samples[i-1][1])/tilt]));
  const total=distances.at(-1);
  function sample(distance){
    const wanted=clamp(distance,0,total);let i=distances.findIndex(d=>d>wanted);if(i<1)i=samples.length-1;
    const a=samples[i-1],b=samples[i],t=(wanted-distances[i-1])/(distances[i]-distances[i-1]);
    const tangent=unit(tangents[i-1].map((v,k)=>mix(v,tangents[i][k],t))),normal=[-tangent[1],tangent[0]];
    const progress=wanted/total,gauge=mix(...config.gauge,progress),scale=mix(...config.scale,progress);
    const center=[mix(a[0],b[0],t),mix(a[1],b[1],t)/tilt];
    return {center,tangent,normal,gauge,scale,progress,distance:wanted};
  }
  function rail(distance,side){const f=sample(distance);return [f.center[0]+f.normal[0]*f.gauge*.5*side,f.center[1]+f.normal[1]*f.gauge*.5*side];}
  const railLengths={[-1]:[0],[1]:[0]},railTravel={[-1]:[0],[1]:[0]};
  for(const side of [-1,1])for(let i=1;i<samples.length;i++){
    const a=rail(distances[i-1],side),b=rail(distances[i],side),ds=length([b[0]-a[0],b[1]-a[1]]);
    railLengths[side].push(railLengths[side].at(-1)+ds);
    const scale=(sample(distances[i-1]).scale+sample(distances[i]).scale)/2;
    railTravel[side].push(railTravel[side].at(-1)+ds/scale);
  }
  function railDistance(distance,side,physical=false){
    const wanted=clamp(distance,0,total);let i=distances.findIndex(d=>d>wanted);if(i<1)i=samples.length-1;
    const table=physical?railTravel:railLengths;
    return mix(table[side][i-1],table[side][i],(wanted-distances[i-1])/(distances[i]-distances[i-1]));
  }
  return {sample,rail,railDistance,total};
}

export function cartPose(track,config,progress){
  const margin=config.body.axleSpacing*Math.max(...config.scale)*.55;
  const centre=track.sample(margin+clamp(progress,0,1)*(track.total-margin*2)),spacing=config.body.axleSpacing*centre.scale;
  const axles=[-1,1].map(side=>track.sample(centre.distance+side*spacing*.5));
  const direction=unit([axles[1].center[0]-axles[0].center[0],axles[1].center[1]-axles[0].center[1]]);
  const center=[(axles[0].center[0]+axles[1].center[0])/2,(axles[0].center[1]+axles[1].center[1])/2];
  const normal=[-direction[1],direction[0]];
  const wheels=axles.flatMap((axle,index)=>[-1,1].map(side=>{
    const contact=track.rail(axle.distance,side),radius=config.body.wheelRadius*centre.scale;
    return {axle:index,side,contact,center:[...contact,radius],radius,tangent:axle.tangent,normal:axle.normal,roll:-track.railDistance(axle.distance,side,true)/config.body.wheelRadius};
  }));
  return {center,direction,normal,axles,wheels,scale:centre.scale,gauge:centre.gauge,distance:centre.distance,progress:centre.progress};
}

export function project(point,config){return [point[0],point[1]*config.projection.groundTilt-point[2]];}
export function activeProgress(seconds,config){const local=((seconds%config.timing.cycle)+config.timing.cycle)%config.timing.cycle-config.timing.start;return local>=0&&local<=config.timing.travel?local/config.timing.travel:null;}
