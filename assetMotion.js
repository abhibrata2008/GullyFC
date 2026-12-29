"use strict";
// Run the original matched stride and touch IK on the imported bodies.
const matchCycles=['Idle','Walk_Loop','Jog_Fwd_Loop','Run','Sprint_Loop'];
for(const [i,name] of matchCycles.entries()){
 const clip=motionClips[i],src=footballMoves[name];
 if(i===0)continue;
 const peak=src.reduce((best,f,j)=>f[1]>src[best][1]?j:best,0);
 clip.frames=clip.frames.map((original,j)=>original.map((value,k)=>{
  const incoming=src[(peak+j)%48][k];
  const leg=k===1||k===2||k===6||k===7;
  const gain=k===5||k===10?.18:leg?.48:.74;
  return value+Math.max(-1,Math.min(1,incoming-value))*gain
 }))
}
function footballPose(p,dt){
 const m=p.motion,speed=p.vel.length(),time=elapsed+p.rig.index*1.23;
 if(speed<.15)m.waited=true;
 else if(m.waited){m.launchTime=elapsed;m.waited=false}
 let name,phase=0;
 p.sourcePose=['',0];
 if(p.warp||p.poke||p.skill||p.ragdoll&&!p.impact||restart?.throwing&&restart.taker===p)return;
 if(p.impact){
  if(p.impact.fall)return; // impactPose handles the fall and recovery continuously.
  name='Hit_Chest';phase=p.impact.age/p.impact.duration
 }else if(p.action){
  if(p.action.kind!=='dive')return;
  name=p.action.side>0?'Goalkeeper Catch':'Goalkeeper Catch (1)';
  phase=p.action.age/p.action.duration
 }else if(p.id===3&&owner===p&&elapsed-p.caughtAt<.64){
  name='Goalkeeper Catch';phase=(elapsed-p.caughtAt)/.64
 }else if(catchState&&catchState.side===-p.side){
  name='Dance_Loop';phase=catchState.age%1
 }else if(p.wall){
  const t=(drill?.flight||0)-.14;
  if(t>=.48)return;
  name=t<0?'Stand To Cover':'Jump';
  phase=t<0?p.wall.brace:t/.48
 }else if(p.cut){
  if(p.cut.entry.dot(p.intent)>=0)return;
  name='Running To Turn';
  phase=p.cut.age/(p.cut.duration+p.cut.recovery)
 }else if(p.jockey){
  return; // Use the live standing defensive stance and side steps.
 }else if(speed<.3){
  const check=time%11;
  name=check<2?'Look Over Shoulder':p.id%2?'Idle_Loop':'Idle';
  phase=check<2?check/2:(time*.25)%1
 }else if(speed>=1.9){
  // The empty clip selects the live leg, arm and trunk pose from animatePlayer.
  return
 }else if(elapsed-m.launchTime<.52){
  name='Start Walking';phase=(elapsed-m.launchTime)/.52
 }
 if(!name){
  name='Walk_Loop';
  m.stride=((m.stride??p.rig.index*.13)+dt*clamp(speed/1.5,.62,1.5)/sourceClips[name][0])%1;
  phase=m.stride
 }
 p.sourcePose=[name,clamp(phase,0,1)]
}
