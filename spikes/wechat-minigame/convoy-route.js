const {levels}=require('./convoy-levels.js');
const {initialTracks,applyStroke,simulate}=require('./convoy-model.js');
const {drawConvoy}=require('./convoy-view.js');
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const fresh=l=>({key:l.key,version:l.version,tracks:initialTracks(l),history:[]});

function createConvoyRoute(journey,loadArt){
  let art=null,loading=false,redraw,page='map',level=null,board=null,replay=false;
  let status='',report=null,tool='draw',path=null,preview=null,grid=null,selected=null,guidePage=null,guideTouch=null,guideGesture=null;
  const target=()=>levels[journey.convoy.finished.length]?.id??null;
  function open(paint){
    redraw=paint;page='map';status=journey.issue;clearStroke();selected=null;guidePage=null;
    if(art||loading)return;
    loading=true;loadArt().then(value=>{art=value;}).catch(()=>{status='编队素材加载失败，请重试';})
      .finally(()=>{loading=false;redraw();});
  }
  function write(value){
    try{journey.saveConvoy(value);return true;}
    catch{status='保存未确认，已保留上次进度，请重试';return false;}
  }
  function start(id){
    const l=levels.find(l=>l.id===id),c=journey.convoy;
    if(!l||!art||journey.issue||id>c.finished.length+1)return;
    const completed=c.finished.includes(l.key);
    const draft=!completed&&c.draft?.key===l.key?c.draft:fresh(l);
    if(!completed&&!write({...c,order:journey.nextOrder(),draft}))return;
    level=l;board=draft;replay=completed;report=null;selected=null;status='';tool='draw';page='play';
  }
  function change(next){
    if(!replay&&!write({...journey.convoy,draft:next}))return false;
    board=next;report=null;status='';return true;
  }
  function stroke(cells){
    const result=applyStroke(level,board.tracks,cells,{erase:tool==='erase'});
    if(!result.ok){status=result.reason;return false;}
    const keys=Object.keys(result.tracks);
    if(keys.length===Object.keys(board.tracks).length&&keys.every(k=>result.tracks[k]===board.tracks[k]))return true;
    return change({...board,tracks:result.tracks,history:[...board.history.slice(-199),board.tracks]});
  }
  function run(){
    report=simulate(level,board.tracks);
    if(report.status!=='success'){status=report.error.message;return;}
    const c=journey.convoy;
    if(!replay&&!c.finished.includes(level.key)&&!write({...c,finished:[...c.finished,level.key],draft:null})){
      report=null;return;
    }
    page='result';status='';
  }
  function action(cmd){
    if(cmd==='dock-home'){clearStroke();return 'home';}
    if(cmd==='convoy-retry'){open(redraw);return;}
    if(cmd==='convoy-map'){clearStroke();guidePage=null;page='map';selected=null;status=journey.issue;report=null;return;}
    if(page==='map'&&cmd.startsWith('convoy-start-')){start(Number(cmd.slice(13)));return;}
    if(page!=='play')return;
    if(cmd==='convoy-guide-close'||cmd==='convoy-guide-continue'){closeOverlay();return;}
    if(guidePage!==null)return;
    if(cmd==='settings-rules'){clearStroke();guidePage=0;return;}
    if(cmd==='settings-restart'){
      clearStroke();
      if(change({...fresh(level),history:[...board.history.slice(-199),board.tracks]})){selected=null;status='已重开 · 撤销可回上局';}
      return;
    }
    if(cmd==='convoy-run'){selected=null;run();return;}
    if(cmd==='convoy-undo'&&board.history.length){
      if(change({...board,tracks:board.history[board.history.length-1],history:board.history.slice(0,-1)}))selected=null;
    }
    if(cmd==='convoy-draw'||cmd==='convoy-erase'){tool=cmd.slice(7);selected=null;status='';report=null;}
  }
  function cell(p){
    if(!grid)return null;
    const x=Math.floor((p.x-grid.x)/grid.cell),y=Math.floor((p.y-grid.y)/grid.cell);
    return x>=0&&x<level.w&&y>=0&&y<level.h?{x,y}:null;
  }
  function clearStroke(){path=null;preview=null;guideGesture=null;}
  function closeOverlay(){if(guidePage===null)return false;clearStroke();guidePage=null;return true;}
  function settingsMenu(){
    if(!art||loading)return null;
    if(page==='map')return {mode:'browse'};
    return page==='play'&&guidePage===null?{mode:'play',restartLabel:'重玩本关'}:null;
  }
  function down(p){
    if(page!=='play')return false;
    if(guidePage!==null){
      if(guideTouch&&p.x>=guideTouch.x&&p.x<guideTouch.x+guideTouch.w&&p.y>=guideTouch.y&&p.y<guideTouch.y+guideTouch.h){guideGesture=p;return true;}
      return false;
    }
    const first=cell(p);if(!first)return false;
    path=[first];preview=null;return true;
  }
  function move(p){
    if(!path)return;
    const next=cell(p);if(!next){clearStroke();return;}
    const prev=path[path.length-1];if(same(prev,next))return;
    // A coalesced event may span several cells on the same straight track.
    if(next.x!==prev.x&&next.y!==prev.y){clearStroke();status='沿相邻格铺轨';return;}
    const dx=Math.sign(next.x-prev.x),dy=Math.sign(next.y-prev.y);
    let cur=prev;
    while(!same(cur,next)){
      cur={x:cur.x+dx,y:cur.y+dy};
      if(path.length>1&&same(path[path.length-2],cur))path.pop();else path.push(cur);
    }
    preview=applyStroke(level,board.tracks,path.map(c=>[c.x,c.y]),{erase:tool==='erase'});
  }
  function up(p){
    if(guideGesture){const dx=p.x-guideGesture.x;if(Math.abs(dx)>=30)guidePage=Math.max(0,Math.min(2,guidePage+(dx<0?1:-1)));guideGesture=null;return;}
    move(p);if(!path)return;
    if(path.length===1&&tool==='draw'){
      const next=path[0];
      if(selected&&Math.abs(next.x-selected.x)+Math.abs(next.y-selected.y)===1){
        if(stroke([[selected.x,selected.y],[next.x,next.y]]))selected=next;
      }else selected=selected&&same(selected,next)?null:next;
    }else{stroke(path.map(c=>[c.x,c.y]));selected=null;}
    clearStroke();
  }
  function snapshot(){return {page,level:level?.id,target:target(),replay,finished:[...journey.convoy.finished],
    tracks:board?.tracks,history:board?.history,grid,tool,selected,guidePage,status,report:report&&{status:report.status,ticks:report.ticks,arrivals:report.arrivals}};}
  function draw(ctx,v){
    const state={art,loading,page,level,board,replay,report,tool,selected,status,preview,guidePage,settings:settingsMenu(),target:target(),finished:journey.convoy.finished,blocked:!!journey.issue};
    const result=drawConvoy(ctx,v,state);grid=result.grid;guideTouch=result.guideSwipe;return result.controls;
  }
  return {target,open,action,draw,snapshot,down,move,up,cancel:clearStroke,settingsMenu,closeOverlay};
}
module.exports={createConvoyRoute};
