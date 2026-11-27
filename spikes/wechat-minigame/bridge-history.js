const clone=value=>JSON.parse(JSON.stringify(value));
function createSession(game){return {state:game.create(),history:[],moves:0};}
function commitSession(session,state,{record=true,limit=Infinity}={}){
 if(state===session.state)return session;
 if(!record)return {...session,state};
 const full=session.history.length+1,history=[...session.history,clone(session.state)].slice(-limit);
 const dropped=full-history.length;
 return {...session,state,history,moves:session.moves+1,...(dropped?{dropped:(session.dropped||0)+dropped}:{})};
}
function applyAction(game,session,action,options={}){
 const result=game.reduce(session.state,action);
 return {session:commitSession(session,result.state,{...options,record:result.history!==false}),message:result.message};
}
function undoSession(session){
 if(!session.history.length)return session;
 return {...session,state:session.history.at(-1),history:session.history.slice(0,-1),moves:Math.max(0,session.moves-1)};
}

module.exports={createSession,commitSession,applyAction,undoSession};
