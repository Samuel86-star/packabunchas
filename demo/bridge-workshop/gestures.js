// Geometry and gesture math have no DOM or mutable shared state.
// Camera elevation: -1 is a low side-on look, 0 the standard iso, 1 a high
// near-plan look. Every projection already runs off g.v, so only the ratio moves.
export const ELEV=[0.32,0.48,0.70];
export const elevRatio=elev=>ELEV[(elev??0)+1];
// The tilt itself is free; these are only the three named stops a save records.
export const ELEV_MIN=0.18,ELEV_MAX=1.0;
export const elevLevel=k=>k>=0.62?1:k<=0.40?-1:0;
export const cutModes=['overall','upper','lower'];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// The camera turns continuously, so its angle is in degrees: 90 is one compass
// step. Rotating about the middle of the 3x3 board keeps the board in place.
// The camera angle is constant within a frame, and every projected vertex
// calls rot2 — cache sin/cos instead of recomputing them hundreds of times.
const trigCache=new Map();
function trig(deg){const k=Math.round(deg*1e4);let v=trigCache.get(k);if(!v){const r=deg*Math.PI/180;v=[Math.cos(r),Math.sin(r)];if(trigCache.size>8)trigCache.clear();trigCache.set(k,v);}return v;}
export function rot2(x,y,deg){const [c,s]=trig(deg);return [x*c-y*s,x*s+y*c];}
export function rotateXY([x,y,z],deg){const [nx,ny]=rot2(x-1.5,y-1.5,deg);return [nx+1.5,ny+1.5,z];}
export function project(q,g,deg=0){const [x,y,z]=rotateXY(q,deg);return {x:g.ox+(x-y)*g.u,y:g.oy+(x+y)*g.v-z*g.h};}
export function unproject(p,z,g,deg=0){const a=(p.x-g.ox)/g.u,b=(p.y-g.oy+z*g.h)/g.v;const [rx,ry]=rot2((a+b)/2-1.5,(b-a)/2-1.5,-deg);return {x:rx+1.5,y:ry+1.5,z};}
// Intersect the pointer ray with the actual voxel face, not the floor below it.
export function surfacePoint(p,face){const a=unproject(p,0,face.grid,face.view),b=unproject(p,1,face.grid,face.view),ray=[b.x-a.x,b.y-a.y,1],start=[a.x,a.y,0],i='XYZ'.indexOf(face.axis),plane=face.cell[i]+(face.direction>0?1:0),t=(plane-start[i])/ray[i];return start.map((n,j)=>n+ray[j]*t);}
export function dragPose(p,grip,z,g,view=0,snap=true){const q=unproject(p,z+grip[2],g,view),x=q.x-grip[0],y=q.y-grip[1];return {x:snap?Math.round(x):x,y:snap?Math.round(y):y,z};}
// A turn rotates the point being held along with the complete rigid body.
// Vertex bounds include the unit-cube extent on each negative rotated axis.
export function turnGrip(grip,cells,axis,direction=1){const rotate=p=>{let [x,y,z]=p;for(let n=0;n<(direction===1?1:3);n++)[x,y,z]=axis==='X'?[x,-z,y]:axis==='Y'?[z,y,-x]:[-y,x,z];return [x,y,z];},corners=cells.flatMap(c=>Array.from({length:8},(_,k)=>rotate(c.map((n,i)=>n+((k>>i)&1))))),min=[0,1,2].map(i=>Math.min(...corners.map(p=>p[i])));return rotate(grip).map((n,i)=>n-min[i]);}
export function contains(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
// A rigid rotation about a grid axis, as a row-major 3x3 matrix. The angles
// match bridge.js `turn` exactly, so a 90-degree spin lands on a real pose.
export function rotAxis(axis,deg){
 const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 if(axis==='X')return [1,0,0, 0,c,-s, 0,s,c];
 if(axis==='Y')return [c,0,s, 0,1,0, -s,0,c];
 return [c,-s,0, s,c,0, 0,0,1];}
export function matApply(m,p){return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];}
export function pair(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x),distance:Math.hypot(b.x-a.x,b.y-a.y)};}
// The landing cell sticks to the one already captured until the finger has
// pulled well past it, so the target never flickers between two neighbours.
export function magneticCell(pose,previous,radius=0.75){
 if(previous){const d=Math.hypot(pose.x-previous.x,pose.y-previous.y);if(d<=radius)return {x:previous.x,y:previous.y};}
 return {x:Math.round(pose.x),y:Math.round(pose.y)};}
// A two-finger gesture as a continuous visual rotation. The gear ratios match
// the old thresholds, so a 36-degree twist still means a quarter turn, but the
// body now follows the fingers instead of jumping at the threshold.
export const TWIST_GEAR=90/36,ROLL_GEAR=90/26;
export function pairDelta(before,after,axis=null){
 if(before.distance<18||after.distance<18)return null;
 let angle=after.angle-before.angle;while(angle>Math.PI)angle-=Math.PI*2;while(angle< -Math.PI)angle+=Math.PI*2;
 const dx=after.x-before.x,dy=after.y-before.y,slide=Math.hypot(dx,dy);
 if(axis)return {axis,degrees:axis==='Z'?angle*180/Math.PI*TWIST_GEAR:axis==='Y'?dx*ROLL_GEAR:-dy*ROLL_GEAR};
 // Compare the two readings in the same unit, so a slow twist still reads as a
 // twist and a slow slide still reads as a slide.
 const twist=Math.abs(angle)*180/Math.PI*TWIST_GEAR,roll=slide*ROLL_GEAR;
 if(twist>roll)return {axis:'Z',degrees:angle*180/Math.PI*TWIST_GEAR};
 if(slide<1.5)return null;
 return Math.abs(dx)>Math.abs(dy)?{axis:'Y',degrees:dx*ROLL_GEAR}:{axis:'X',degrees:-dy*ROLL_GEAR};}
// One pair of fingers owns one axis. Releasing the second finger starts a new
// gesture; alternating increments cannot accumulate an unbounded event log.
export function advanceSpin(spin,axis,degrees){
 const locked=spin?.axis??axis;
 if(axis!==locked)return {spin,turn:0};
 const total=(spin?.deg??0)+clamp(degrees,-90,90),turn=Math.abs(total)>=90?Math.sign(total):0;
 return {spin:{axis:locked,deg:total-turn*90},turn};
}
export function aroundGrip(vertex,rotation,grip){
 return matApply(rotation,vertex.map((n,i)=>n-grip[i])).map((n,i)=>n+grip[i]);
}
