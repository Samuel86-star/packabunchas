import test from 'node:test';
import assert from 'node:assert/strict';
import {RELAY_CAMPAIGN as catalog} from '../relay-campaign.js';
import {newAttempt,move} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {linkedFeel} from '../linked-feel.js';
import {linkedLayout,linkedMessage} from '../linked-ui.js';
import {freshSave} from '../storage.js';
import {createGame} from '../controller.js';
function before(id,n){const level=catalog.levels.find(l=>l.id===id),a=newAttempt(level);for(let i=0;i<n;i++)assert(applyLinkedStep(level,a,nextLinkedHint(level,a)));return {level,a};}
test('landing confirmations describe actual boarding or transfer, never a same-cabin adjustment',()=>{
 const {level,a}=before(48,3),step=nextLinkedHint(level,a);assert(applyLinkedStep(level,a,step));const milestone=linkedFeel.land(level,a,'D');assert.equal(milestone.text,'✓ 已换到右舱');
 const v={scale:1,logicalHeight:844},ui={level,a,landing:{id:'D',pose:step.pose,at:0,milestone},time:100,mode:'play',save:{},geometry:linkedLayout(level,a,v)};
 assert.equal(linkedMessage(ui),milestone.text);
 for(const patch of [{save:{feedback:false}},{time:900},{modal:'menu'},{drag:{id:'E'}},{cabinMotion:{}},{mode:'launch'}])assert.equal(linkedFeel.landingCue({...ui,...patch}),undefined);
 const hint=nextLinkedHint(level,a);assert.equal(linkedMessage({...ui,a:{...a,hint}}),hint.text);
 // Same side shifts may be legal but are not a completed transfer.
 const t=before(50,2);assert(move(t.level,t.a,'A',{x:3,y:0,r:2}));assert(move(t.level,t.a,'A',{x:4,y:0,r:2}));assert.equal(linkedFeel.land(t.level,t.a,'A'),null);
});
test('preview feedback-off does not create a milestone or play the special landing sound',()=>{
 const {level,a}=before(50,2),save=freshSave(catalog);save.current=a;save.feedback=false;
 const v={scale:1,logicalHeight:844},sounds=[];let ui;
 const game=createGame({catalog,storage:{getItem:()=>JSON.stringify(save),setItem(){}},renderer:{getLayout:(l,a)=>linkedLayout(l,a,v),draw:s=>(ui=s,[])},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:k=>sounds.push(k)}});
 try{
  game.advanceTime(0);game.action('hint');game.advanceTime(0);const h=game.getState().hint,g=ui.geometry,p=g.pieces.find(p=>p.id===h.id),[cx,cy]=p.oriented[0];
  const point={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u},to={x:g.board.x+(h.pose.x+.5)*g.board.u,y:g.board.y+(h.pose.y+.5)*g.board.u};
  game.pointerDown({id:1,point,touch:true});game.pointerMove({id:1,point:to});game.pointerUp({id:1,point:to});game.advanceTime(0);
  assert(game.getState().landing);assert.equal(game.getState().landing.milestone,undefined);assert(!sounds.includes('crew-seat'));
 }finally{game.destroy();}
});
