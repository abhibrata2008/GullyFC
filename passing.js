"use strict";
// The match and skills menus already use option IDs through 56.
option(57,'Pass assistance');
const assistSlider=document.getElementById('aimAssist');
function displayAssist(){
 const value=Number(assistSlider.value??100);
 document.getElementById('assistLevel').textContent=value===0?'Manual':value===100?'Assisted':value+'%';
}
assistSlider.oninput=()=>{
 const toggle=document.getElementById('opt57');
 toggle.checked=features[57]=true;displayAssist()
};
document.getElementById('opt57').addEventListener('change',()=>{
 if(features[57])displayAssist();else document.getElementById('assistLevel').textContent='Manual'
});
displayAssist();
const stick=new V();
function pollStick(){
 const pad=globalThis.navigator?.getGamepads?.()?.[0];
 stick.set(pad?.axes[0]||0,0,pad?.axes[1]||0);
 if(stick.lengthSq()<.04)stick.setScalar(0);
 readButtons(pad)
}
function aimPass(p,target){
 if(!human(p)||restart)return target;
 const aim=input(),assist=features[57]?Number(assistSlider.value??100)/100:0;
 if(!aim.lengthSq()){
  if(assist===1)return target;
  aim.copy(p.dir)
 }
 const line=target.clone().sub(p.pos);
 const angle=Math.atan2(aim.z*line.x-aim.x*line.z,aim.dot(line));
 return aim.applyAxisAngle(soleUp,angle*assist).multiplyScalar(line.length()).add(p.pos)
}

option(58,'Power passing');
const passKeys={KeyJ:'Ground',KeyU:'Loft',KeyI:'Through',KeyO:'Cross'};
const padKeys=['KeyJ','KeyO','KeyU','KeyI'];
const padHeld=new Set();
let charging=null;
function readButtons(pad){
 for(let i=0;i<4;i++){
  const code=padKeys[i],down=!!pad?.buttons[i]?.pressed;
  if(down===padHeld.has(code))continue;
  if(down)padHeld.add(code);else padHeld.delete(code);
  if(paused||drill)continue;
  if(down&&restart?.side===1)takeRestart(code==='KeyO');
  else if(down)startPass(code);
  else if(pad)releasePass(code);else cancelPass()
 }
}
function cancelPass(){
 charging=null;document.getElementById('charge').hidden=true
}
function startPass(code){
 if(bufferAction(code))return;
 if(charging||owner!==active||active.warp||active.action||restart||mode!=='play')return;
 if(!features[58]){if(code==='KeyJ')strike(active,true);return}
 charging={p:active,code,start:playTime,type:passKeys[code]};
 document.getElementById('passType').textContent=charging.type;
 showCharge()
}
function powerLevel(){return clamp((playTime-charging.start-.09)/.82,0,1)}
function showCharge(){
 if(!charging)return;
 if(owner!==charging.p||active!==owner||active.warp||restart||paused)return cancelPass();
 document.getElementById('charge').hidden=false;
 document.getElementById('power').value=powerLevel()
}
function releasePass(code){
 if(queued?.code===code){queued.released=playTime;queued.aim=input();return}
 if(charging?.code!==code)return;
 const {p,type}=charging,power=powerLevel();cancelPass();
 if(!paused&&!restart&&mode==='play'&&owner===p&&p===active)strike(p,true,null,{type,power})
}
function passRecipient(p,type){
 if(type!=='Cross')return bestPass(p,human(p)).choice;
 const box=flat(0,-p.side*(Z-5));
 return nearest(outfield(p.side).filter(q=>q!==p),box)
}
option(59,'Lead passes');
function paceFor(distance,type,power){
 const air=type==='Loft'||type==='Cross';
 const pace=air?clamp(distance*.56+6,9,22):clamp(6+distance*.84,8,24);
 return pace*(1+.52*power)*(type==='Through'?1.1:1)
}
function passPoint(p,q,style){
 const point=q.pos.clone();
 if(!features[59]||restart)return point;
 const type=style?.type,power=style?.power||0;
 const run=q.vel.clone();
 if(run.lengthSq()<.36&&type==='Through')run.set(0,0,-4*p.side);
 if(run.lengthSq()<.36)return point;
 for(let i=0;i<3;i++){
  const d=p.pos.distanceTo(point),speed=paceFor(d,type,power);
  const eta=type==='Cross'||type==='Loft'?d/speed:-Math.log(Math.max(.18,1-.62*d/speed))/.62;
  const lead=clamp(.16+eta*.84+(type==='Through'?.48:0),.16,1.8);
  point.copy(q.pos).addScaledVector(run,lead);
  point.x=clamp(point.x,1-X,X-1);point.z=clamp(point.z,1-Z,Z-1)
 }
 return point
}
function drivePass(w){
 const path=w.destination.clone().sub(w.touch);path.y=0;
 const distance=path.length(),{type,power}=w.style;
 const air=type==='Loft'||type==='Cross';
 const speed=paceFor(distance,type,power);
 const flight=clamp(distance/speed,.55,1.95);
 velocity.copy(w.passDirection).multiplyScalar(speed);
 velocity.y=air?(type==='Cross'?4.45:5.05)*flight+.4:.15;
 spin.set(0,0,0)
}

option(60,'Body orientation');
function bodyPenalty(p,line){
 if(!features[60]||restart)return 0;
 const facing=flat(0,-1).applyQuaternion(p.root.quaternion);
 const angle=Math.acos(clamp(facing.dot(line),-1,1));
 return clamp((angle-.48)/(pi-.48),0,1)
}
function applyBodyPenalty(w){
 if(!w.awkward)return;
 const effort=w.awkward;
 const error=(sin(playTime*17.23+w.recipient.no*4.6)*.065+.046*Math.sign(sin(playTime*9.8+1)))*effort;
 velocity.applyAxisAngle(soleUp,error).multiplyScalar(1-.22*effort);
 spin.multiplyScalar(1-.22*effort)
}

option(61,'Smart runs');
let caller=null,callUntil=0,nextCall=0;
function offsideLine(side){
 const depths=players.filter(q=>q.side!==side).map(q=>-side*q.pos.z);
 return Math.max(0,-side*bp.z,depths.sort((a,b)=>b-a)[1])
}
function stayOnside(t,s,line){
 if(features[50]&&-s*t.z>line-.65)t.z=-s*(line-.65)
}
function findSpace(p,team,rivals,line){
 const s=p.side;
 if(!p.runSpot||playTime>=p.scanAt||p.runFor!==owner){
  p.scanAt=playTime+.32;p.runFor=owner;
  p.runSpot??=new V();
  let best=-Infinity;
  for(const [dx,dz] of [[0,0],[-3,0],[3,0],[-2,-3],[2,-3],[0,3]]){
   const candidate=flat(clamp(p.target.x+dx,1-X,X-1),clamp(p.target.z+dz*s,2-Z,Z-2));
   stayOnside(candidate,s,line);
   const space=nearest(rivals,candidate).pos.distanceTo(candidate);
   const open=lane(bp,candidate,rivals);
   let score=Math.min(5,space)+Math.min(3,open)*1.2-.15*candidate.distanceTo(p.pos)-.18*Math.abs(dx);
   for(const q of team)if(q!==p&&q.pos.distanceTo(candidate)<3.5)score-=3;
   if(score>best){best=score;p.runSpot.copy(candidate)}
  }
 }
 p.target.copy(p.runSpot);stayOnside(p.target,s,line)
}
function callForBall(team,rivals,line){
 if(owner!==active||owner.warp||hold<.45||playTime<nextCall)return;
 let best=0;
 for(const p of team){
  if(p===owner||p.action||features[50]&&-p.pos.z>=line-.1||p.pos.distanceTo(bp)<4)continue;
  const clear=lane(bp,p.pos,rivals);
  const space=nearest(rivals,p.pos).pos.distanceTo(p.pos);
  if(clear<1.3||space<2.5)continue;
  const score=clear+Math.min(4,space)+clamp(bp.z-p.pos.z,-8,10)*.28;
  if(score>best){best=score;caller=p}
 }
 nextCall=playTime+(best?2.8:.28);
 if(best)callUntil=playTime+1.4
}
function calling(p){
 return features[61]&&p===caller&&owner===active&&!restart&&!drill&&playTime<callUntil
}
function showCaller(){
 const tag=document.getElementById('caller');
 tag.hidden=true;
 if(!caller||!calling(caller)||portrait)return;
 camera.updateMatrixWorld();
 const at=caller.pos.clone();at.y=2.55;at.project(camera);
 if(Math.abs(at.x)>.9||Math.abs(at.y)>.72||Math.abs(at.z)>1)return;
 tag.textContent=caller.name+'  ·  HERE!';
 tag.style.left=(at.x+1)*50+'%';tag.style.top=(1-at.y)*50+'%';tag.hidden=false
}
