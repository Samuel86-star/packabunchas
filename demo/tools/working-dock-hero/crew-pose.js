// Foot anchors and facial/mitten bones are independent. Nothing scales the ship.
export function crewPose(state={}){
  const gaze=state.gaze??0,joy=state.joy??0,friend=state.exchange??0,wave=state.wave??0;
  const sky=state.skyLook??0,direction=state.skyDirection??0;
  return {
    mint:{rotation:5*gaze-7*joy-7*friend-3*sky*direction,scaleX:1-.035*joy+.035*Math.max(0,-joy),scaleY:1+.065*joy,y:Math.max(0,joy)*13},
    peach:{rotation:-4*joy+7*friend-2*sky*direction,scaleX:1-.028*joy,scaleY:1+.045*joy,y:Math.max(0,joy)*7},
    'mint-gaze':{x:3.2*gaze+2.8*friend+sky*direction*3.5,y:3.5*gaze+sky*5},
    'peach-gaze':{x:-2.6*friend+sky*direction*3,y:friend+sky*4.5},
    'mint-hand':{rotation:-105+116*wave+52*friend},
    'peach-hand':{rotation:105-38*Math.max(0,joy)-62*friend,scaleX:-1},
  };
}
