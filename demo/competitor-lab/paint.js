// Continuous stitched silhouettes reuse the existing producer-lab rendering method.
export function makePainter(c){
function rect(x,y,w,h,r=8){c.beginPath();c.roundRect(x,y,w,h,r);}
function label(text,x,y,size=17,color='#5d3f2b'){c.font=`${size}px Journal,serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y);}
function outline(cells,u){
  const set=new Set(cells.map(v=>v.join(','))),edges=[];
  for(const [x,y]of cells){
    if(!set.has([x,y-1].join(',')))edges.push([[x,y],[x+1,y]]);
    if(!set.has([x+1,y].join(',')))edges.push([[x+1,y],[x+1,y+1]]);
    if(!set.has([x,y+1].join(',')))edges.push([[x+1,y+1],[x,y+1]]);
    if(!set.has([x-1,y].join(',')))edges.push([[x,y+1],[x,y]]);
  }
  const route=[edges.shift()];while(edges.length){const tail=route.at(-1)[1],i=edges.findIndex(e=>e[0][0]===tail[0]&&e[0][1]===tail[1]);if(i<0)break;route.push(edges.splice(i,1)[0]);}
  const p=new Path2D(),points=route.map(e=>e[0].map(v=>v*u)),r=5;
  for(let i=0;i<points.length;i++){
    const v=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];
    const from=v.map((n,j)=>n+Math.sign(prev[j]-n)*r),to=v.map((n,j)=>n+Math.sign(next[j]-n)*r);
    if(i===0)p.moveTo(...from);else p.lineTo(...from);p.quadraticCurveTo(...v,...to);
  }p.closePath();return p;
}
function body(piece,cells,x,y,u,{ghost=false,alpha=1,chosen=false,goal=false,plain=false}={}){
  c.save();c.translate(x,y);c.globalAlpha=alpha;const shape=outline(cells,u);
  const maxX=Math.max(...cells.map(v=>v[0]))+1,maxY=Math.max(...cells.map(v=>v[1]))+1;
  if(goal){c.fillStyle=piece.color[0]+'38';c.fill(shape);c.setLineDash([6,5]);c.lineWidth=2.6;c.strokeStyle=piece.color[0];c.stroke(shape);c.restore();return;}
  if(!ghost){c.shadowColor='#112c3480';c.shadowBlur=6;c.shadowOffsetY=3;}
  const g=c.createLinearGradient(0,0,maxX*u,maxY*u);g.addColorStop(0,piece.color[0]);g.addColorStop(1,piece.color[1]);c.fillStyle=g;c.fill(shape);c.shadowColor='transparent';
  c.save();c.clip(shape);for(let i=0;i<180;i++){c.strokeStyle=i%2?'#ffffff1d':'#492f3b10';c.lineWidth=.7;const xx=(i*19.3)%(maxX*u),yy=(i*37.7)%(maxY*u);c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+2,yy+1.3);c.stroke();}c.restore();
  c.lineWidth=3;c.strokeStyle=chosen?'#fff0b1':piece.color[1];c.stroke(shape);c.setLineDash([2,4]);c.lineWidth=1;c.strokeStyle='#ffefceaa';c.stroke(shape);c.setLineDash([]);
  if(plain){c.restore();return;}
  const mid=cells.reduce((v,p)=>[v[0]+p[0]/cells.length,v[1]+p[1]/cells.length],[0,0]);
  const face=[...cells].sort((p,q)=>(p[0]-mid[0])**2+(p[1]-mid[1])**2-((q[0]-mid[0])**2+(q[1]-mid[1])**2))[0];
  const fx=(face[0]+.5)*u,fy=(face[1]+.51)*u;
  c.fillStyle='#473e3b';for(const dx of [-.085,.085]){c.beginPath();c.ellipse(fx+dx*u,fy-.04*u,.033*u,.05*u,0,0,Math.PI*2);c.fill();}
  c.strokeStyle='#644a3a';c.lineWidth=1.5;c.beginPath();c.arc(fx,fy+.018*u,.06*u,0,Math.PI);c.stroke();
  c.fillStyle='#d47c7e88';for(const dx of [-.16,.16]){c.beginPath();c.ellipse(fx+dx*u,fy+.04*u,.052*u,.027*u,0,0,Math.PI*2);c.fill();}
  if(piece.heavy){const badge=cells.find(p=>p!==face)??cells[0];rect((badge[0]+.14)*u,(badge[1]+.12)*u,.31*u,.30*u,3);c.fillStyle='#f3dbad';c.fill();label('重',(badge[0]+.295)*u,(badge[1]+.27)*u,u*.19,'#715034');}c.restore();
}

return body;
}
