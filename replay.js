"use strict";
let replayActive=false;
const replayFrames=[],replayLive={},replayNodes=[],replayQ=new T.Quaternion(),replayV=new T.Vector3();
function saveFrame(f){
 if(!replayNodes.length){
  replayNodes.push(ball);
  for(const p of players)replayNodes.push(...new Set([p.root,p.g,p.upper,p.rig.head,...p.rig.skeleton.bones]))
 }
 f.time=elapsed;
 f.motion=players.map(p=>p.sourcePose||['Idle',0]);
 f.pose??=new Float64Array(replayNodes.length*7);
 let i=0;
 for(const node of replayNodes){
  node.position.toArray(f.pose,i);node.quaternion.toArray(f.pose,i+3);i+=7
 }
 f.impact=!!catchState;
 if(f.impact){
  f.net??=new Float32Array(catchState.net.xyz.length);
  f.net.set(catchState.net.xyz)
 }
 return f
}
function showFrame(a,b=a,t=0){
 players.forEach((p,j)=>{
  const x=a.motion?.[j],y=b.motion?.[j];
  if(!Array.isArray(x)||typeof x[0]!=='string'||(x[0]&&!Object.hasOwn(sourceClips,x[0]))||!Number.isFinite(x[1]))return;
  p.sourcePose=x;
  if(x[0]===y?.[0]&&Number.isFinite(y[1])&&Math.abs(x[1]-y[1])<.5)p.sourcePose=[x[0],x[1]+(y[1]-x[1])*t]
 });
 let i=0;
 for(const node of replayNodes){
  node.position.fromArray(a.pose,i).lerp(replayV.fromArray(b.pose,i),t);
  node.quaternion.fromArray(a.pose,i+3).slerp(replayQ.fromArray(b.pose,i+3),t);
  i+=7
 }
 for(const p of players)uploadBones(p.rig);
 if(visiting)return;
 const {xyz,rest,position}=catchState.net;
 const left=a.impact?a.net:rest,right=b.impact?b.net:rest;
 for(let j=0;j<xyz.length;j++)xyz[j]=left[j]+(right[j]-left[j])*t;
 position.needsUpdate=true
}
// Reuse a short rolling history. Physics continues on its own clock.
function replayFrame(){
 replayActive=false;
 $('replay').hidden=true;
 if(drill||restart||portrait||mode==='ready'){replayFrames.length=0;return}
 if(mode==='play'||(mode==='goal'&&catchState.age<.55)){
  if(!replayFrames.length||elapsed-replayFrames.at(-1).time>=.03)
   replayFrames.push(saveFrame(replayFrames.length>=42?replayFrames.shift():{}));
  return
 }
 if(mode!=='goal'||catchState.age<.78||replayFrames.length<2)return;
 const end=replayFrames.at(-1).time,start=Math.max(end-.91,replayFrames[0].time);
 const clock=start+(end-start)*(catchState.age-.78)/1.62;
 let i=1;
 while(i<replayFrames.length-1&&clock>replayFrames[i].time)i++;
 const a=replayFrames[i-1],b=replayFrames[i];
 saveFrame(replayLive);
 replayActive=true;
 $('replay').hidden=arrow.visible=ring.visible=false;
 showFrame(a,b,Math.min(1,(clock-a.time)/(b.time-a.time)))
}
