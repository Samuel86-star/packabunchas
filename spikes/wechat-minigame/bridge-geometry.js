const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const trigCache=new Map();
function trig(degrees){const key=Math.round(degrees*1e4);let value=trigCache.get(key);if(!value){const radians=degrees*Math.PI/180;value=[Math.cos(radians),Math.sin(radians)];if(trigCache.size>8)trigCache.clear();trigCache.set(key,value);}return value;}
function rot2(x,y,degrees){const [cos,sin]=trig(degrees);return [x*cos-y*sin,x*sin+y*cos];}
function rotateXY([x,y,z],degrees){const [nx,ny]=rot2(x-1.5,y-1.5,degrees);return [nx+1.5,ny+1.5,z];}
function project(q,g,degrees=0){const [x,y,z]=rotateXY(q,degrees);return {x:g.ox+(x-y)*g.u,y:g.oy+(x+y)*g.v-z*g.h};}
function unproject(p,z,g,degrees=0){const a=(p.x-g.ox)/g.u,b=(p.y-g.oy+z*g.h)/g.v,[rx,ry]=rot2((a+b)/2-1.5,(b-a)/2-1.5,-degrees);return {x:rx+1.5,y:ry+1.5,z};}
function surfacePoint(p,face){const a=unproject(p,0,face.grid,face.view),b=unproject(p,1,face.grid,face.view),ray=[b.x-a.x,b.y-a.y,1],start=[a.x,a.y,0],index='XYZ'.indexOf(face.axis),plane=face.cell[index]+(face.direction>0?1:0),t=(plane-start[index])/ray[index];return start.map((n,i)=>n+ray[i]*t);}
function dragPose(p,grip,z,g,view=0,snap=true){const q=unproject(p,z+grip[2],g,view),x=q.x-grip[0],y=q.y-grip[1];return {x:snap?Math.round(x):x,y:snap?Math.round(y):y,z};}
function turnGrip(grip,cells,axis,direction=1){const rotate=point=>{let [x,y,z]=point;for(let n=0;n<(direction===1?1:3);n++)[x,y,z]=axis==='X'?[x,-z,y]:axis==='Y'?[z,y,-x]:[-y,x,z];return [x,y,z];},corners=cells.flatMap(cell=>Array.from({length:8},(_,k)=>rotate(cell.map((n,i)=>n+((k>>i)&1))))),min=[0,1,2].map(i=>Math.min(...corners.map(point=>point[i])));return rotate(grip).map((n,i)=>n-min[i]);}
function contains(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function rotAxis(axis,degrees){const r=degrees*Math.PI/180,c=Math.cos(r),s=Math.sin(r);if(axis==='X')return [1,0,0,0,c,-s,0,s,c];if(axis==='Y')return [c,0,s,0,1,0,-s,0,c];return [c,-s,0,s,c,0,0,0,1];}
function matApply(m,p){return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];}
function pair(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x),distance:Math.hypot(b.x-a.x,b.y-a.y)};}
function magneticCell(pose,previous,radius=.75){if(previous&&Math.hypot(pose.x-previous.x,pose.y-previous.y)<=radius)return {x:previous.x,y:previous.y};return {x:Math.round(pose.x),y:Math.round(pose.y)};}
const TWIST_GEAR=90/36,ROLL_GEAR=90/26;
function pairDelta(before,after,axis=null){if(before.distance<18||after.distance<18)return null;let angle=after.angle-before.angle;while(angle>Math.PI)angle-=Math.PI*2;while(angle< -Math.PI)angle+=Math.PI*2;const dx=after.x-before.x,dy=after.y-before.y,slide=Math.hypot(dx,dy);if(axis)return {axis,degrees:axis==='Z'?angle*180/Math.PI*TWIST_GEAR:axis==='Y'?dx*ROLL_GEAR:-dy*ROLL_GEAR};const twist=Math.abs(angle)*180/Math.PI*TWIST_GEAR,roll=slide*ROLL_GEAR;if(twist>roll)return {axis:'Z',degrees:angle*180/Math.PI*TWIST_GEAR};if(slide<1.5)return null;return Math.abs(dx)>Math.abs(dy)?{axis:'Y',degrees:dx*ROLL_GEAR}:{axis:'X',degrees:-dy*ROLL_GEAR};}
function advanceSpin(spin,axis,degrees){const locked=spin?.axis??axis;if(axis!==locked)return {spin,turn:0};const total=(spin?.deg??0)+clamp(degrees,-90,90),turn=Math.abs(total)>=90?Math.sign(total):0;return {spin:{axis:locked,deg:total-turn*90},turn};}
function aroundGrip(vertex,rotation,grip){return matApply(rotation,vertex.map((n,i)=>n-grip[i])).map((n,i)=>n+grip[i]);}
module.exports={clamp,rot2,rotateXY,project,unproject,surfacePoint,dragPose,turnGrip,contains,rotAxis,matApply,pair,magneticCell,pairDelta,advanceSpin,aroundGrip};
