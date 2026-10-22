// Generated from demo/canvas-path.js by build.mjs. Do not edit.
const COMMAND_ARITY={M:2,L:2,H:1,V:1,Q:4,T:2,Z:0};

function tokenize(source){
  const tokens=[];let index=0;
  while(index<source.length){
    const separator=/^[\s,]+/.exec(source.slice(index));
    if(separator){index+=separator[0].length;continue;}
    const command=/^[A-Za-z]/.exec(source.slice(index));
    if(command){tokens.push(command[0]);index+=1;continue;}
    const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(index));
    if(number){tokens.push(Number(number[0]));index+=number[0].length;continue;}
    throw new Error(`Invalid SVG path data at ${index}: ${source.slice(index,index+12)}`);
  }
  return tokens;
}

function compilePath(source){
  const tokens=tokenize(source),commands=[];let index=0,active=null,x=0,y=0,startX=0,startY=0,lastQuadratic=null,previous='';
  while(index<tokens.length){
    if(typeof tokens[index]==='string')active=tokens[index++];
    if(!active)throw new Error('SVG path data must start with a command');
    const upper=active.toUpperCase(),relative=active!==upper;
    if(!(upper in COMMAND_ARITY))throw new Error(`Unsupported SVG path command: ${active}`);
    if(upper==='Z'){
      commands.push(['Z']);x=startX;y=startY;lastQuadratic=null;previous='Z';active=null;continue;
    }
    const arity=COMMAND_ARITY[upper];
    if(index+arity>tokens.length||tokens.slice(index,index+arity).some(value=>typeof value!=='number'))throw new Error(`Invalid parameters for SVG path command: ${active}`);
    const values=tokens.slice(index,index+arity);index+=arity;
    if(upper==='M'||upper==='L'){
      const nx=(relative?x:0)+values[0],ny=(relative?y:0)+values[1];
      const operation=upper==='M'?'M':'L';commands.push([operation,nx,ny]);x=nx;y=ny;
      if(upper==='M'){startX=x;startY=y;active=relative?'l':'L';}
      lastQuadratic=null;previous=operation;
    }else if(upper==='H'){
      x=(relative?x:0)+values[0];commands.push(['L',x,y]);lastQuadratic=null;previous='L';
    }else if(upper==='V'){
      y=(relative?y:0)+values[0];commands.push(['L',x,y]);lastQuadratic=null;previous='L';
    }else if(upper==='Q'){
      const cx=(relative?x:0)+values[0],cy=(relative?y:0)+values[1],nx=(relative?x:0)+values[2],ny=(relative?y:0)+values[3];
      commands.push(['Q',cx,cy,nx,ny]);x=nx;y=ny;lastQuadratic=[cx,cy];previous='Q';
    }else if(upper==='T'){
      const cx=(previous==='Q'||previous==='T')&&lastQuadratic?2*x-lastQuadratic[0]:x;
      const cy=(previous==='Q'||previous==='T')&&lastQuadratic?2*y-lastQuadratic[1]:y;
      const nx=(relative?x:0)+values[0],ny=(relative?y:0)+values[1];
      commands.push(['Q',cx,cy,nx,ny]);x=nx;y=ny;lastQuadratic=[cx,cy];previous='T';
    }
  }
  return commands;
}

function replayPath(context,commands){
  for(const command of commands){
    const [operation,...values]=command;
    if(operation==='M')context.moveTo(...values);
    else if(operation==='L')context.lineTo(...values);
    else if(operation==='Q')context.quadraticCurveTo(...values);
    else if(operation==='Z')context.closePath();
    else throw new Error(`Unsupported canvas path operation: ${operation}`);
  }
}

function roundedRectPath(context,x,y,width,height,radius=0){
  const r=Math.max(0,Math.min(Number(radius)||0,Math.abs(width)/2,Math.abs(height)/2));
  const right=x+width,bottom=y+height;
  context.moveTo(x+r,y);
  context.lineTo(right-r,y);context.quadraticCurveTo(right,y,right,y+r);
  context.lineTo(right,bottom-r);context.quadraticCurveTo(right,bottom,right-r,bottom);
  context.lineTo(x+r,bottom);context.quadraticCurveTo(x,bottom,x,bottom-r);
  context.lineTo(x,y+r);context.quadraticCurveTo(x,y,x+r,y);
  context.closePath();
}

module.exports={compilePath,replayPath,roundedRectPath};
