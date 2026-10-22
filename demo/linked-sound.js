// Short synthesized layers: drive -> latch; completion gets the largest chord.
export function playLinkedSound(audio,kind,detail){
 if(!['cabin','cabin-seat','full'].includes(kind))return false;
 const note=(frequency,end,offset,duration,volume,type='triangle')=>{
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+offset;
  o.type=type;o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+duration);
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};
 };
 if(kind==='cabin'){
  note(detail.heavy?72:125,310,0,.43,.065);
  if(detail.groups?.length===2)note(400,165,.035,.4,.035);
 }else if(kind==='cabin-seat'){
  if(detail.heavy)note(100,42,0,.18,.12,'sine');
  note(880,660,.015,.10,.055);note(1320,990,.035,.12,.035);
 }else{
  note(130,65,0,.32,.10,'sine');
  [523,659,784,1046].forEach((f,i)=>note(f,f,i*.045,.34,.045));
  note(1568,1568,.22,.36,.04);
  note(90,340,.56,.38,.07);
 }
 return true;
}
