function pieceCommands(piece,unit=1){
 const commands=[['moveTo',0,0]];
 function edge(x,y,dx,dy,sign){
  const at=(t,n)=>[x+dx*t+dy*n,y+dy*t-dx*n],line=(t,n)=>commands.push(['lineTo',...at(t,n)]),curve=(a,b,c,d,e,f)=>commands.push(['bezierCurveTo',...at(a,b),...at(c,d),...at(e,f)]);
  line(.35,0);
  if(sign){curve(.44,0,.39,.04*sign,.39,.10*sign);curve(.39,.23*sign,.61,.23*sign,.61,.10*sign);curve(.61,.04*sign,.56,0,.65,0);}else line(.65,0);
  line(1,0);
 }
 edge(0,0,unit,0,piece.edges.top);edge(unit,0,0,unit,piece.edges.right);edge(unit,unit,-unit,0,piece.edges.bottom);edge(0,unit,0,-unit,piece.edges.left);commands.push(['closePath']);return commands;
}
function tracePiece(context,piece,unit=1){context.beginPath();for(const [method,...args]of pieceCommands(piece,unit))context[method](...args);}
function pieceBounds(piece,unit=1,turn=0){
 const points=pieceCommands(piece,unit).flatMap(([, ...args])=>{const result=[];for(let index=0;index<args.length;index+=2){let x=args[index]-unit/2,y=args[index+1]-unit/2;for(let step=0;step<turn;step++)[x,y]=[-y,x];result.push([x+unit/2,y+unit/2]);}return result;});
 const xs=points.map(point=>point[0]),ys=points.map(point=>point[1]),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}
function drawPiece(context,image,puzzle,piece,cx,cy,unit,turn=0,{stroke='#805d36',lineWidth=1,alpha=1,shadow=false,fill=null,dash=[],selected=false,hint=false}={}){
 context.save();context.translate(cx,cy);context.rotate(turn*Math.PI/2);context.translate(-unit/2,-unit/2);context.globalAlpha=alpha;
 if(shadow){context.save();context.shadowColor='#3c28184d';context.shadowBlur=Math.max(2,unit*.07);context.shadowOffsetY=Math.max(1,unit*.04);context.fillStyle=fill??'#b88b54';tracePiece(context,piece,unit);context.fill();context.restore();}
 context.save();tracePiece(context,piece,unit);context.clip();
 if(fill){context.fillStyle=fill;context.fillRect(-unit,-unit,unit*3,unit*3);}else if(image)context.drawImage(image,-piece.col*unit,-piece.row*unit,unit*puzzle.cols,unit*puzzle.rows);
 context.restore();context.setLineDash(dash);context.lineWidth=hint?Math.max(1.5,lineWidth):selected?Math.max(2,lineWidth):lineWidth;context.strokeStyle=hint?'#376f69':selected?'#c08337':stroke;tracePiece(context,piece,unit);context.stroke();context.restore();
}

module.exports={pieceCommands,tracePiece,pieceBounds,drawPiece};
