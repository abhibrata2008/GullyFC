"use strict";
option(62,"Timed standing tackle");
function resetDefence(p){
 p.misstep=null;p.poke=null;p.jockey=false;p.recovery=0;p.impact=null
}
function busy(p){return p.misstep||p.poke||p.action||p.warp||p.recovery>0||p.impact}
function stand(p){
 if(busy(p)||owner?.side===p.side)return;
 const toward=flat(bp.x-p.pos.x,bp.z-p.pos.z).normalize();
 if(!toward.lengthSq())toward.copy(p.dir);
 const line=p.dir.clone().lerp(toward,.56).normalize();
 if(p.dir.dot(toward)<-.25)line.copy(p.dir);
 const side=Number(toward.x*(-line.z)+toward.z*line.x>=0);
 p.poke={entry:p.vel.clone(),age:0,line,side,hit:false};p.cut=null;p.dir.copy(line);
 p.vel.multiplyScalar(.32).addScaledVector(line,1.75)
}
function extension(a){
 return T.MathUtils.smoothstep(a.age,0,.16)*(1-T.MathUtils.smoothstep(a.age,.19,.39))
}
// Both collision detection and ankle IK use this boot trajectory.
function pokeToe(p){
 const a=p.poke,reach=extension(a),d=a.line;
 const toe=p.pos.clone().addScaledVector(d,toeReach+.46*reach);
 toe.addScaledVector(flat(-d.z,d.x),a.side?.09:-.09);
 toe.y=.105+.055*reach;
 return toe
}
function pokePose(p,f){
 const a=p.poke,toe=pokeToe(p);
 toe.addScaledVector(a.line,-toeReach);toe.y+=groundHeight(toe.x,toe.z);
 f.point.lerp(toe,Math.min(1,a.age/.09,(.4-a.age)/.1));
 f.rotation.setFromAxisAngle(soleUp,Math.atan2(-a.line.x,-a.line.z))
}
function stepPoke(p,dt){
 const a=p.poke;a.age+=dt;
 p.vel.multiplyScalar(Math.exp(-dt*9));p.pos.addScaledVector(p.vel,dt);
 if(a.age>=.4){p.poke=null;return}
 const timing=(rating(p,'tackling')-.8)*.11;
 if(a.hit||a.age<.095-timing||a.age>.235+timing||owner?.side===p.side)return;
 const toe=pokeToe(p);
 const contact=firstContact(p,a,toe,false);
 if(!contact)return;
 if(contact!==ball){a.hit=true;return judge(p,contact,toe,'poke',a.entry)}
 if(horizontalGap(p)>tackleReach(p,1.05))return;
 a.hit=true;
 if(offside(p))return true;
 if(owner)owner.warp=null;
 possess(p);lock=.48
}
function trySteal(p){
 if(p.side===owner.side||busy(p))return;
 if(features[62]&&p.id!==3){
  if(human(p)||bp.y>.46||horizontalGap(p)>1.08||playTime<(p.nextPoke||0))return;
  const line=flat(bp.x-p.pos.x,bp.z-p.pos.z);
  const rival=owner.pos.clone().sub(p.pos);
  // Avoid stabbing through a shielding player or across a teammate.
  if(line.dot(p.dir)<.32||rival.dot(line)<line.lengthSq()+.035)return;
  if(p.jockey&&horizontalGap(owner)<.82&&horizontalGap(p)>.66)return;
  p.nextPoke=playTime+1.25;stand(p);
  return
 }
 if(p.pos.distanceTo(bp)<tackleReach(p,p.id===3?1.13:.8)){possess(p);lock=.78;return true}
}

option(63,'Slide momentum');
function stepSlide(p,dt){
 const a=p.action;
 a.age+=dt;
 p.vel.multiplyScalar(Math.exp(-dt*(a.drag||5)));
 p.pos.addScaledVector(p.vel,dt);
 if(a.age>=a.duration){
  p.recovery=(a.delay||0)*(1.8-rating(p,'tackling'));p.action=null;resetMotion(p)
 }
}

option(64,'Jockeying');
function jockey(p,v){
 p.jockey=false;
 if(!features[64]||!owner||owner.side===p.side||p.id===3||busy(p))return false;
 const manual=human(p);
 const toward=owner.pos.clone().sub(p.pos),gap=toward.length();
 if(manual?!buttons(p).has('KeyZ'):gap>3.8||owner.pos.z*p.side>p.pos.z*p.side)return false;
 const exposed=horizontalGap(owner)>.89;
 p.jockey=true;p.dir.copy(toward.normalize());p.cut=null;
 if(!manual){
  const goal=flat(0,p.side*Z);
  const cover=goal.sub(owner.pos).normalize().multiplyScalar(1.5).add(owner.pos);
  v.copy(exposed?bp:cover).sub(p.pos);v.y=0;v.clampLength(0,1)
 }
 if(!exposed&&gap<1.65&&v.dot(p.dir)>=0){
  v.addScaledVector(p.dir,-v.dot(p.dir)-clamp((1.65-gap)*.8,0,.62))
 }
 return exposed?3.45:2.15
}

option(65,'Contact & cards');
const dismissed=[];
let cardTime=0;
function resetCards(){
 players.push(...dismissed);dismissed.length=0;
 players.sort((a,b)=>a.rig.index-b.rig.index);
 for(const p of players){p.root.visible=true;p.yellows=0}
 cardTime=0;$('card').hidden=true
}
function giveCard(p,red){
 const second=!red&&++p.yellows===2;
 const sentOff=red||second;
 $('card').hidden=false;cardTime=3.6;
 $('card').style.borderLeftColor=sentOff?'#ff463a':'#ffdf32';
 $('card').textContent=p.name+'  ·  '+(second?'SECOND YELLOW / RED':red?'RED CARD':'YELLOW CARD');
 if(!sentOff)return;
 p.root.visible=false;dismissed.push(p);players.splice(players.indexOf(p),1);
 if(hosting&&rival.player===p)rival.player=nearest(outfield(-1),bp);
 if(active===p)active=nearest(outfield(p.side),bp);
 if(outfield(p.side).length<3){
  mode='end';menu(true);$('title').textContent=p.side===1?'Gully forfeit':'Block forfeit'
 }
}
// Earliest intersection of the boot path with the ball or an opponent's lower leg.
function entryTime(from,step,centre,r){
 const delta=from.clone().sub(centre),c=delta.lengthSq()-r*r;
 if(c<=0)return 0;
 const b=delta.dot(step),a=step.lengthSq(),disc=b*b-a*c;
 if(b>=0||disc<0||!a)return Infinity;
 const t=(-b-Math.sqrt(disc))/a;
 return t<=1?t:Infinity
}
function firstContact(p,a,toe,sliding){
 const from=a.previous||p.pos.clone().setY(toe.y),step=toe.clone().sub(from);
 a.previous=toe;
 let time=entryTime(from,step,bp,ballRadius+(sliding?.15:.055));
 let first=time<=1?ball:null;
 if(!features[65]&&!sliding)return first;
 for(const q of players){
  if(q.side===p.side)continue;
  const t=entryTime(from,step,q.pos.clone().setY(toe.y),sliding?.37:.235);
  if(t<time){first=q;time=t}
 }
 return first
}
function judge(p,victim,point,kind,entry){
 const relative=entry.clone().sub(victim.vel);
 const speed=relative.length(),behind=relative.clone().normalize().dot(victim.dir);
 const slide=kind==='slide';
 const danger=speed+(slide?2:0)+Math.max(0,behind)*3;
 contactReaction(victim,point,relative,1.6);
 if(!features[49]||(!features[65]&&!slide))return false;
 if(kind==='poke'&&speed<3.8&&behind<.55)return false;
 if(kind==='charge'&&(behind<.65||speed<6.65)){
  if(speed>=5)reactToHit(victim,point,relative);
  return false
 }
 reactToHit(victim,point,relative);
 if(features[65]&&danger>=9&&p.id!==3){
  giveCard(p,danger>=15);
  if(mode==='end')return true
 }
 return foul(p,victim)
}

option(66,'Stumbles & falls');
function reactToHit(p,point,relative){
 if(!features[66]||p.impact||p.action||p.warp||relative.length()<2)return;
 const low=point.y<.57,force=relative.length();
 const fall=force>(low?5:8.2);
 const local=relative.clone().applyQuaternion(p.root.quaternion.clone().invert());
 local.y=0;local.normalize();
 const side=point.clone().sub(p.pos).applyQuaternion(p.root.quaternion.clone().invert()).x;
 p.impact={age:0,low,fall,axis:flat(local.z,-local.x),side:Math.sign(side||local.x)||1,
  power:clamp(force/9,.3,1),duration:fall?1.12:.46};
 p.vel.addScaledVector(relative,.22);p.skill=p.poke=p.cut=null;p.jockey=false;
 if(fall&&owner===p){looseBall();velocity.copy(relative).multiplyScalar(.33)}
}
function stepImpact(p,dt){
 const hit=p.impact;hit.age+=dt;
 p.vel.multiplyScalar(Math.exp(-dt*6));p.pos.addScaledVector(p.vel,dt);
 if(hit.age>=hit.duration){p.impact=null;resetMotion(p)}
}
function impactPose(p){
 const h=p.impact,t=h.age/h.duration;
 const weight=T.MathUtils.smoothstep(t,0,.34)*(1-T.MathUtils.smoothstep(t,.57,1));
 const angle=weight*(h.fall?1.47:.44*h.power);
 p.g.quaternion.setFromAxisAngle(h.axis,angle);
 const hip=new V(0,.92,0).applyQuaternion(p.g.quaternion);
 const ground=groundHeight(p.pos.x,p.pos.z);
 const height=ground+.92*cos(angle)+.24*sin(angle);
 p.g.position.set(-hip.x*.78,height-hip.y,-hip.z*.78);
 p.upper.rotation.x-=weight*(h.low?.25:.08);
 p.upper.rotation.z+=weight*h.side*.13;
 for(let i=0;i<2;i++){
  const sign=i?1:-1,[leg,shin]=p.legs[i];
  p.arms[i].rotation.z+=sign*weight*(h.fall?1.2:.68);
  leg.rotation.x+=(sign===h.side?.42:-.13)*weight;
  shin.rotation.x-=weight*(h.low&&sign===h.side?.89:.3)
 }
 if(h.fall&&t>.32&&!h.marked){h.marked=true;const i=h.side>0?1:0;p.rig.dirt[i]=Math.min(1,p.rig.dirt[i]+.53)}
}
function whistleStep(r,dt){
 for(const p of players){
  if(p.impact)stepImpact(p,dt);
  else if(p.action?.kind==='slide')stepSlide(p,dt);
  else p.vel.multiplyScalar(Math.exp(-dt*12))
 }
 r.pending-=dt;
 if(r.pending<=0)arrange(r.kind,r.side,r.spot)
}

option(71,'Defender reactions');
function readFeint(p,m){
 if(!features[71]||m.index===0||m.index===3)return;
 const exit=m.travel.clone().normalize();
 const bait=m.index>=7||m.index===2?m.face:m.right.clone().multiplyScalar(-m.sign);
 for(const q of outfield(-p.side)){
  if(human(q)||busy(q))continue;
  const offset=p.pos.clone().sub(q.pos),gap=offset.length();
  if(gap>3.6||gap<.35||q.dir.dot(offset.normalize())<.12)continue;
  // A planted, rested defender is harder to sell than one already chasing.
  const balance=clamp(1+.4*(rating(q,'balance')-.8)-q.vel.length()/10-(q.cut?.3:0)-(1-q.energy)*.28,0,1);
  const reading=.55*rating(q,'controlSkill')+.33*balance+(q.id>=4?.08:0)+(q.jockey?.055:0);
  const deception=.55*rating(p,'controlSkill')+.13*p.energy+.18*(1-bait.dot(exit))-.085*Math.abs(gap-1.75);
  const error=deception-reading;
  if(error<=0)continue;
  const force=clamp(error*3.8,.26,1);
  q.misstep={age:0,duration:.18+.28*force,direction:bait.clone(),force};
  q.cut=null;q.jockey=false
 }
}
function wrongStep(q,dt){
 const m=q.misstep;
 m.age+=dt;
 const t=m.age/m.duration;
 q.intent=m.direction.clone().multiplyScalar((1-t)*m.force*5.5);
 q.vel.lerp(q.intent,1-Math.exp(-dt*17));
 q.pos.addScaledVector(q.vel,dt);q.phase+=q.vel.length()*dt*2.32;
 if(t>=1)q.misstep=null
}
