// Generated from demo/linked-sound.js by build.mjs. Do not edit.
// Short synthesized layers: drive -> latch; completion gets the largest chord.
const {FEEDBACK_STAGES}=require('./linked-feel.js');
function playLinkedSound(audio,kind,detail){
 const stage=FEEDBACK_STAGES[detail.linkedLevel-1];
 if(!stage||!['cabin','cabin-seat','cabin-hold','crew-seat','full'].includes(kind))return false;
 const note=(frequency,end,offset,duration,volume,type='triangle')=>{
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+offset;
  o.type=type;o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume*stage.strength,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+duration);
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};
 };
 if(kind==='crew-seat'){
  const high=detail.milestone?.kind==='transfer'||detail.milestone?.count===2;
  note(95,55,0,.10,.065,'sine');
  note(high?880:660,high?880:660,.015,.10,.045);
  note(high?1175:880,high?1175:880,.06,.12,.035);
 }else if(kind==='cabin'){
  note(detail.heavy?72:detail.groups?.[0]?.index===1?165:125,310,0,.43,.065);
  if(detail.groups?.length===2)note(400,165,.035,.4,.035);
 }else if(kind==='cabin-seat'){
  if(detail.heavy)note(100,42,0,.18,.12,'sine');
  note(880,660,.015,.10,.055);
  if(detail.linkedLevel>=2)note(1320,990,.035,.12,.035);
 }else if(kind==='cabin-hold'){
  const released=detail.held===null;
  note(released?330:660,released?660:220,0,.13,.065);
  note(released?880:110,released?990:70,.045,.14,.05);
 }else{
  if(detail.linkedLevel>=4)note(130,65,0,.32,.10,'sine');
  [523,659,784,1046].slice(0,stage.notes).forEach((f,i)=>note(f,f,i*.045,.34,.045));
  if(detail.linkedLevel===6){note(1568,1568,.22,.36,.04);note(90,340,.56,.38,.07);}
 }
 return true;
}

module.exports={playLinkedSound};
