// Angle is clockwise from the parked north tip. A sleeping instrument has no
// frame loop. A positive wake delay is the one quiet beat before departure.
function move(from,to,time,duration){
  const t=Math.max(0,Math.min(1,time/duration));
  return from+(to-from)*t*t*(3-2*t);
}
function needlePose(phase,from,elapsed,bearing=17){
  if(phase==='loading'){
    if(elapsed<1000)return {angle:0,wake:1000-elapsed};
    if(elapsed<1470)return {angle:move(0,bearing+2,elapsed-1000,470),wake:0};
    if(elapsed<1700)return {angle:move(bearing+2,bearing,elapsed-1470,230),wake:0};
  }else if(phase==='retrying'){
    const back=Math.max(-6,from-12);
    if(elapsed<160)return {angle:move(from,back,elapsed,160),wake:0};
    if(elapsed<490)return {angle:move(back,bearing+1,elapsed-160,330),wake:0};
    if(elapsed<600)return {angle:move(bearing+1,bearing,elapsed-490,110),wake:0};
  }
  return {angle:bearing,wake:null};
}
// A regular phone crops one continuous illustration. Only stretch its outer
// upholstery if the visible canvas extends beyond the authored bleed.
function frameBands(first,faceSize,last,visibleFirst,visibleLast){
  if(visibleFirst>=first&&visibleLast<=last)return [[first,last,first,last]];
  return [
    [first,0,Math.min(first,visibleFirst),0],
    [0,faceSize,0,faceSize],
    [faceSize,last,faceSize,Math.max(last,visibleLast)],
  ];
}
function paintPlate(ctx,bitmap,layout,angle,opacity,g,v){
  const {plateWidth:w,plateHeight:h,plateX,plateY,frameWidth,frameHeight,
    tileX:x,tileY:y,tileWidth:tw,tileHeight:th,minAngle}=layout;
  const columns=frameBands(-plateX,w,frameWidth-plateX,-g.x*w/g.w,(v.width-g.x)*w/g.w);
  const rows=frameBands(-plateY,h,frameHeight-plateY,-g.y*h/g.h,(v.height-g.y)*h/g.h);
  const degree=Math.round(angle),index=degree-minAngle,poseColumns=Math.floor(w/tw);
  const poseX=(index%poseColumns)*tw-x,poseY=frameHeight+Math.floor(index/poseColumns)*th-y;
  function section(left,top,right,bottom,dx=plateX,dy=plateY){
    const sw=right-left,sh=bottom-top;
    ctx.drawImage(bitmap,left+dx,top+dy,sw,sh,left/2,top/2,sw/2,sh/2);
  }
  function snap(value,origin,scale){
    return (Math.round(origin+value*scale)-origin)/scale;
  }
  for(const [sx,ex,dx,fx] of columns)for(const [sy,ey,dy,fy] of rows){
    if(degree!==0&&opacity<1&&sx<=x&&ex>=x+tw&&sy<=y&&ey>=y+th){
      // At partial opacity the moving tile replaces its backing pixels. A
      // second pass over the same dial would darken it during the handoff.
      const dpr=v.pixelRatio;
      const left=snap(x+2,g.x*dpr,g.w*dpr/w),right=snap(x+tw-2,g.x*dpr,g.w*dpr/w);
      const top=snap(y+2,g.y*dpr,g.h*dpr/h),bottom=snap(y+th-2,g.y*dpr,g.h*dpr/h);
      section(sx,sy,ex,top);
      section(sx,top,left,bottom);
      section(left,top,right,bottom,poseX,poseY);
      section(right,top,ex,bottom);
      section(sx,bottom,ex,ey);
    }else{
      ctx.drawImage(bitmap,sx+plateX,sy+plateY,ex-sx,ey-sy,dx/2,dy/2,(fx-dx)/2,(fy-dy)/2);
    }
  }
  if(degree!==0&&opacity===1)section(x+2,y+2,x+tw-2,y+th-2,poseX,poseY);
}
module.exports={needlePose,paintPlate};
