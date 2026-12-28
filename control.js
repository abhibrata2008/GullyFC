"use strict";
option(41,'Separate touches');
function horizontalGap(p){return Math.hypot(bp.x-p.pos.x,bp.z-p.pos.z)}
function looseBall(){
 clearQueue();
 if(owner)owner.skill=null;
 owner=null;receiver=null;hold=0;lock=0
}
const touchDrag=2.45;
function pushTouch(p,dir,duration,distance){
 const side=p.touchCount++%2;
 // Predict how far the runner will travel by the next contact. The ball
 // coasts under rolling resistance in between impulses.
 const destination=p.pos.clone().addScaledVector(dir,distance);
 const offset=(side?1:-1)*(.127+.28*strain(p));
 destination.x-=dir.z*offset;destination.z+=dir.x*offset;
 if(!features[48])destination.x=clamp(destination.x,-X+.05,X-.05);
 velocity.subVectors(destination,bp);velocity.y=0;
 velocity.multiplyScalar(touchDrag/(1-Math.exp(-touchDrag*duration))).clampLength(0,13);
 p.touchDelay=duration;
 p.tap={at:playTime,side,point:bp.clone(),dir:dir.clone()}
}
function carryBall(p,dt){
 p.touchDelay-=dt;
 const speed=p.vel.length(),gap=horizontalGap(p);
 if(gap>1.48||bp.y>.98){looseBall();advanceBall(dt);return}
 const moving=speed>.34;
 const dir=moving?p.vel.clone().normalize():p.dir.clone();
 const forward=(bp.x-p.pos.x)*dir.x+(bp.z-p.pos.z)*dir.z;
 const braking=(p.intent?.lengthSq()||0)<.1;
 const needsCorrection=forward<.12||braking&&velocity.lengthSq()>1;
 if(gap<1.03&&bp.y<.42&&(p.touchDelay<=0||needsCorrection&&p.touchDelay<.15)){
  if(moving&&!braking){
   const duration=speed>6.5?.345:.253;
   const pace=speed+.55*((p.intent?.length()||speed)-speed);
   pushTouch(p,dir,duration,pace*duration+.416+.017*speed)
  }else if(velocity.lengthSq()>.08||gap<.33){
   const stop=p.vel.clone().multiplyScalar(.068).add(p.pos);
   const distance=Math.hypot(bp.x-stop.x,bp.z-stop.z);
   if(distance>.34&&distance<.92){velocity.setScalar(0);spin.setScalar(0);p.touchDelay=.08}
   else pushTouch(p,p.dir,.18,.55)
  }
 }
 advanceBall(dt,touchDrag)
}
function tapPose(p,f){
 const t=(playTime-p.tap.at)/.125;
 const target=p.tap.point.clone().addScaledVector(p.tap.dir,-.392+.36*t);
 target.y=groundHeight(target.x,target.z)+.145+.07*sin(pi*t);
 f.point.lerp(target,(1-t)*.86);
 f.rotation.slerp(p.root.quaternion,1-t)
}

option(42,'First touch');
function trapQuality(p,incoming){
 const speed=incoming.length();
 // A pass arriving against the player's facing direction is easiest to cushion.
 const angle=.5+.5*clamp(incoming.dot(p.dir)/Math.max(.001,speed),-1,1);
 let pressure=0;
 for(const q of players)if(q.side!==p.side)
  pressure+=clamp((3.4-p.pos.distanceTo(q.pos))/2.65,0,1);
 const pace=clamp((speed-3)/19,0,1);
 const challenge=.45*pace+.23*angle+.28*Math.min(1.3,pressure)+.18*clamp(bp.y-.36,0,1);
 return clamp(.83+.38*rating(p,'controlSkill')-challenge-.13*strain(p),.02,1)
}
function receiveBall(p){
 if(!features[42]||p.id===3){possess(p);lock=.5;return}
 const incoming=velocity.clone().sub(p.vel);
 const quality=trapQuality(p,incoming),error=1-quality;
 const residual=velocity.clone().multiplyScalar(.024+.46*error*error);
 residual.y=bp.y>.44?Math.min(2.5,Math.abs(incoming.y)*.23+.8*error):0;
 p.lastTrap=quality;
 lastSide=p.side;
 if(quality<.32&&incoming.length()>9){
  // A heavy touch leaves the ball in play with no protected receiver.
  looseBall();velocity.copy(residual);lock=.105;
  if(p.side===1)active=p;else if(hosting)rival.player=p;
  return
 }
 possess(p);lock=.08+.31*quality;
 p.touchDelay=.065+.155*error;
 const dir=p.dir.clone();
 p.tap={at:playTime,side:Number((bp.x-p.pos.x)*-dir.z+(bp.z-p.pos.z)*dir.x>0),point:bp.clone(),dir};
 if(features[41]){
  velocity.copy(residual).addScaledVector(p.vel,.63*quality);
  bp.y=Math.min(bp.y,ballRadius+.16*error);
  spin.set(velocity.z/ballRadius,0,-velocity.x/ballRadius)
 }
}

option(43,'Momentum turns');
function moveWithMomentum(p,dt){
 const speed=p.vel.length(),desired=p.intent.length();
 if(!features[43]||p.action||p.warp||drill){
  p.cut=null;p.vel.lerp(p.intent,1-Math.exp(-12*dt));return
 }
 if(!p.cut&&speed>6.35&&desired>3){
  const cosine=clamp(p.vel.dot(p.intent)/(speed*desired),-1,1);
  if(cosine<.35){
   const severity=(.35-cosine)/1.35;
   const cross=p.vel.x*p.intent.z-p.vel.z*p.intent.x;
   const side=cross>0?1:0;
   const mark=p.pos.clone().addScaledVector(p.vel,.225/speed);
   mark.addScaledVector(flat(-p.vel.z,p.vel.x),(side?1:-1)*.12/speed);
   p.cut={side,mark,entry:p.vel.clone(),age:0,duration:.105+.042*severity,recovery:(.17+.12*severity)*(1.8-rating(p,'balance'))}
  }
 }
 if(!p.cut){p.vel.lerp(p.intent,1-Math.exp(-12*dt));return}
 const cut=p.cut;cut.age+=dt;
 if(cut.age<cut.duration){
  const t=cut.age/cut.duration;
  p.vel.copy(cut.entry).multiplyScalar((1-t)**2);
  p.vel.addScaledVector(p.intent,.13*t*t)
 }else{
  const recover=(cut.age-cut.duration)/cut.recovery;
  p.vel.lerp(p.intent,1-Math.exp(-(5+5*recover)*dt));
  if(recover>=1)p.cut=null
 }
}
function plantTurn(p,i,f){
 const c=p.cut;
 if(!features[43]||!c||c.age>=c.duration||c.side!==i||p.warp||p.action)return false;
 f.anchor.copy(c.mark);
 const yaw=Math.atan2(-c.entry.x,-c.entry.z);
 groundRotation(c.mark,new T.Quaternion().setFromAxisAngle(soleUp,yaw),f.orientation);
 f.anchor.y=supportHeight(c.mark,f.orientation);
 f.locked=true;f.release=0;
 return true
}

option(44,'Shielding');
function strength(p){return (.75+.25*p.energy)*p.rig.build**2*(1+.7*(rating(p,'balance')-.8))}
function updateShield(p,dt){
 p.guard=null;
 if(features[44]&&owner===p&&p.id!==3&&!p.warp&&!p.action){
  const rival=nearest(players.filter(q=>q.side!==p.side),p.pos);
  const away=p.pos.clone().sub(rival.pos),distance=away.length();
  if(human(p)?buttons(p).has('KeyL'):distance<1.55&&hold<1.2&&p.dir.dot(away)>-.35){
   p.guard=distance<3&&distance>.01?away.normalize():p.dir.clone();
   if(!p.brace)p.touchDelay=0
  }
 }
 p.brace+=(Number(!!p.guard)-p.brace)*(1-Math.exp(-dt*14))
}
function guardBall(p,dt){
 const gap=horizontalGap(p);
 if(gap>1.38||bp.y>.98){looseBall();advanceBall(dt);return}
 p.touchDelay-=dt;
 if(p.touchDelay<=0&&gap<1.04){
  const target=p.pos.clone().addScaledVector(p.guard,.54).addScaledVector(p.vel,.14);
  target.x=clamp(target.x,-X+.15,X-.15);
  target.z=clamp(target.z,-Z+.15,Z-.15);
  const error=Math.hypot(target.x-bp.x,target.z-bp.z);
  if(error<.085){velocity.setScalar(0);spin.setScalar(0);p.touchDelay=.055}
  else{
   velocity.set(target.x-bp.x,0,target.z-bp.z).multiplyScalar(6.54);
   p.touchDelay=.16;
   p.tap={at:playTime,side:p.touchCount++%2,point:bp.clone(),dir:p.guard.clone()}
  }
 }
 advanceBall(dt)
}
function tackleReach(q,base){
 if(!features[44]||!owner?.guard||owner.side===q.side)return base;
 const towardBall=flat(bp.x-owner.pos.x,bp.z-owner.pos.z).normalize();
 const away=owner.pos.clone().sub(q.pos).normalize();
 const block=owner.brace*clamp((towardBall.dot(away)-.08)/.79,0,1);
 return base*(1-block*clamp(.53*strength(owner)/strength(q),.29,.8))
}
function contactShare(p,q){
 if(!features[44]||p.side===q.side)return .5;
 const a=p===owner&&p.guard?1+2*p.brace*strength(p)/strength(q):1;
 const b=q===owner&&q.guard?1+2*q.brace*strength(q)/strength(p):1;
 return b/(a+b)
}
function shieldingPose(p){
 if(!features[44]||!p.guard)return;
 const s=p.guard.x*p.dir.z-p.guard.z*p.dir.x>=0?1:-1;
 p.upper.rotation.y+=s*.52*p.brace;
 p.upper.rotation.x-=.18*p.brace;
 p.arms[s>0?1:0].rotation.z+=s*.78*p.brace
}
