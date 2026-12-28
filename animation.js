"use strict";
const features={};
function option(number,title){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.id='opt'+number;input.checked=true;
 features[number]=true;
 input.onchange=()=>{features[number]=input.checked};
 label.append(input,title);document.getElementById(number>=52&&number<=56||number>=67&&number<=69?'skillList':'options').append(label)
}
option(23,'Inertialization');

// Cubic inertial offsets preserve outgoing angular velocity at a transition.
// The live clip continues immediately. Both correction and rate reach zero.
function transitionPose(m,frame,speed){
 const {frames,hz,speed:nominal}=m.clip;
 const rate=hz*frames.length*(nominal?clamp(speed/nominal,.62,1.18):0);
 const next=frames[(frame+1)%frames.length];
 m.transitionAge=0;
 for(let k=0;k<11;k++){
  m.offset[k]=m.pose[k]-frames[frame][k];
  m.rateError[k]=clamp(m.velocity[k]-(next[k]-frames[frame][k])*rate,-12,12)
 }
}
function inertialOffset(m,k){
 const duration=.135,u=Math.min(1,m.transitionAge/duration);
 return (1-u)**2*((1+2*u)*m.offset[k]+u*duration*m.rateError[k])
}

option(24,'Stride warping');
function strideRate(p,speed,nominal,dt){
 const m=p.motion;
 if(!m.lastPosition)m.lastPosition=p.pos.clone();
 const travel=p.pos.distanceTo(m.lastPosition);
 m.lastPosition.copy(p.pos);
 m.strideScale=1;
 if(!nominal)return 0;
 if(!features[24])return clamp(speed/nominal,.62,1.18);
 const ratio=dt>0?clamp(travel/dt/nominal,0,2):0;
 // Share speed changes between step frequency and fore-aft ankle reach.
 const cadence=clamp(Math.sqrt(ratio),.72,1.19);
 m.strideScale=clamp(ratio/cadence,.55,1.27);
 return ratio/m.strideScale
}
function warpStride(p,f){
 if(p.warp||p.action||f.locked||p.motion.strideScale===1)return;
 const along=(f.point.x-f.hip.x)*p.dir.x+(f.point.z-f.hip.z)*p.dir.z;
 f.point.addScaledVector(p.dir,clamp(along*(p.motion.strideScale-1),-.095,.095))
}

option(25,'Lean and banking');
function bankBody(p,dt){
 const m=p.motion;
 if(!m.lastVelocity){m.lastVelocity=new V();m.lean=0;m.bank=0}
 const x=(p.vel.x-m.lastVelocity.x)/Math.max(.004,dt);
 const z=(p.vel.z-m.lastVelocity.z)/Math.max(.004,dt);
 m.lastVelocity.copy(p.vel);
 const yaw=p.root.rotation.y,blend=1-Math.exp(-dt*10);
 const forward=-sin(yaw)*x-cos(yaw)*z;
 const lateral=cos(yaw)*x-sin(yaw)*z;
 const lean=clamp(-forward*.008,-.23,.19);
 const bank=clamp(-lateral*.012,-.32,.32);
 m.lean+=(lean-m.lean)*blend;m.bank+=(bank-m.bank)*blend;
 if(features[25]&&!p.action){
  p.upper.rotation.x+=m.lean;
  p.upper.rotation.z=clamp(m.bank+.14*m.turn,-.34,.34)
 }
}

option(26,'Run-up planning');
// The free kick has three measured contacts. Alternate support sides and
// end with the left ankle just behind and beside the stationary ball.
function placeKicker(){
 if(!drill||drill.flying||drill.result)return;
 active.pos.set(-.135,0,practiceOffset+(features[26]?-4.04:-5.35));
 active.vel.setScalar(0);active.dir.set(0,0,-1);resetMotion(active);
 drill.run=null
}
document.getElementById('opt26').addEventListener('change',placeKicker);
function beginApproach(){
 const p=active;
 const marks=[[-.237,-4.05],[-.035,-4.05],[-.247,-4.57],[-.032,-5.22],[-.244,-5.94]];
 const steps=marks.map(([x,z])=>new V(x,0,z+practiceOffset));
 drill.run={age:0,steps,plant:false,feet:[steps[0].clone(),steps[1].clone()]};
 p.dir.set(0,0,-1)
}
function approachStep(dt){
 const r=drill.run,p=active;
 r.age+=dt;
 const u=Math.min(3,r.age/.32),step=Math.min(2,Math.floor(u)),t=u-step;
 const roots=[-4.04,-4.49,-5.105,-5.735];
 const z=practiceOffset+roots[step]+(roots[step+1]-roots[step])*t;
 p.vel.z=(z-p.pos.z)/dt;p.pos.z=z;
 const foot=r.feet[step%2];
 foot.lerpVectors(r.steps[step],r.steps[step+2],t*t*(3-2*t));
 foot.y=.107*sin(pi*t);
 if(u===3){
  r.plant=true;p.vel.setScalar(0);strike(p,false);
  // Preserve the planted support while the striking foot follows the warp.
  p.motion.feet[1].release=0
 }
}
function plannedFoot(p,i,f){
 const r=drill?.run;
 if(!r||p!==active||(r.plant&&i===1))return false;
 const point=r.feet[i];
 f.anchor.copy(point);
 groundRotation(point,p.root.quaternion,f.orientation);
 f.anchor.y=supportHeight(point,f.orientation)+point.y;
 f.release=0;f.locked=true;
 return true
}

option(27,'Look-at IK');
// Solve the gaze chain from a single world target, allocating residual
// yaw and elevation to the eyes after slower head and spine tracking.
const gazeRay=new V(),gazeInverse=new T.Quaternion();
function lookAtBall(p,dt){
 const m=p.motion,r=p.rig;
 const gaze=m.gaze??={eye:0,lift:0,head:0,pitch:0,chest:0,tilt:0};
 gazeRay.copy(bp).sub(p.pos);
 gazeRay.y+=groundHeight(bp.x,bp.z)-p.g.position.y-r.neck;
 gazeRay.applyQuaternion(gazeInverse.copy(p.root.quaternion).invert());
 const yaw=clamp(Math.atan2(-gazeRay.x,-gazeRay.z),-1.48,1.48);
 const pitch=clamp(Math.atan2(gazeRay.y,Math.hypot(gazeRay.x,gazeRay.z)),-.88,.58);
 const filter=(a,b,rate)=>a+(b-a)*(1-Math.exp(-dt*rate));
 const weight=p.action||catchState?0:1;
 gaze.eye=filter(gaze.eye,yaw,42);gaze.lift=filter(gaze.lift,pitch,42);
 gaze.head=filter(gaze.head,gaze.eye,12);gaze.pitch=filter(gaze.pitch,gaze.lift,12);
 gaze.chest=filter(gaze.chest,clamp(gaze.head*.25,-.31,.31)*weight,4);
 gaze.tilt=filter(gaze.tilt,clamp(gaze.pitch*.15,-.1,.07)*weight,4);
 p.upper.rotation.y+=gaze.chest;
 p.upper.rotation.x+=gaze.tilt;
 r.head.rotation.y=clamp(gaze.head-p.upper.rotation.y,-.88,.88);
 r.head.rotation.x=clamp(gaze.pitch-p.upper.rotation.x,-.49,.41);
 return [clamp(gaze.eye-r.head.rotation.y-p.upper.rotation.y,-.49,.49),
         clamp(gaze.lift-r.head.rotation.x-p.upper.rotation.x,-.35,.35)]
}

option(28,'Secondary motion');
function secondaryMotion(p,dt){
 const m=p.motion,r=p.rig;
 const state=m.secondary??={speed:0,settle:0,rate:0,swing:0};
 const speed=p.vel.length(),effort=Math.min(1,speed/6);
 // Sudden loss of forward speed excites a damped recovery in the shoulders.
 state.rate+=clamp(state.speed-speed,0,4)*.27;
 state.speed=speed;
 for(let t=dt;t>0;t-=1/120){
  const h=Math.min(t,1/120);
  state.rate-=(155*state.settle+15*state.rate)*h;
  state.settle+=state.rate*h
 }
 const stride=m.pose[1]-m.pose[6];
 state.swing+=(-stride*.23*effort-state.swing)*(1-Math.exp(-dt*19));
 if(!features[28]){r.uniforms.breath.value=0;return}
 const breath=sin(elapsed*2.35+r.index*1.7)*(.0035+.0025*(1-p.energy));
 r.uniforms.breath.value=breath;
 p.upper.rotation.x+=state.settle-breath*1.8;
 for(let i=0;i<2;i++){
  p.arms[i].rotation.x+=(i?-1:1)*state.swing-state.settle*.9;
  p.arms[i].rotation.z+=(i?1:-1)*(breath*2.8+effort*.055)
 }
}

option(29,'Wall behaviour');
function wallMotion(d,dt){
 d.wallTime=(d.wallTime||0)+dt;
 const t=d.wallTime;
 for(let i=0;i<d.wall.length;i++){
  const p=d.wall[i],base=.65*(i-1);
  if(!features[29]){p.pos.x=base;p.wall=null;continue}
  const w=p.wall??={brace:0,height:0,flinch:0,tilt:0};
  const preparing=d.flying&&owner;
  const anticipation=preparing?(d.run?d.run.age/.96:1):0;
  const f=d.flight;
  const brace=preparing?T.MathUtils.smoothstep(anticipation,.18,.92):d.flying?1:0;
  w.brace+=(brace-w.brace)*(1-Math.exp(-dt*14));
  const shuffle=.045*sin(t*3+i*2.2)+.018*sin(t*7+i);
  p.pos.x=base+shuffle*(1-w.brace);
  w.tilt=.045*sin(3*t+i*2.2)*(1-w.brace);
  const jumpTime=f-[.21,.136,.265][i],duration=[.46,.54,.42][i];
  const u=clamp(jumpTime/duration,0,1);
  w.height=4*u*(1-u)*[.265,.36,.225][i];
  const near=Math.hypot(p.pos.x-bp.x,p.pos.z-bp.z);
  const threat=d.flying&&near<1.65?1-near/1.65:0;
  w.flinch=Math.max(threat,w.flinch*Math.exp(-dt*6))
 }
}
function wallPose(p){
 const w=p.wall;
 if(!w||!features[29])return;
 const away=p.pos.x<bp.x?-1:1;
 p.g.position.y+=w.height;
 p.upper.rotation.x+=w.flinch*.21-w.brace*.16;
 p.upper.rotation.z+=w.tilt+away*w.flinch*.19;
 for(let i=0;i<2;i++){
  const arm=p.arms[i];
  arm.rotation.x+=w.brace*.35;
  arm.rotation.z-=(i?1:-1)*w.brace*.41;
  arm.userData.elbow.rotation.x+=w.brace*.86+w.flinch*.6
 }
}

option(30,'Active ragdoll');
// Reduced articulated dynamics. Each joint has an angular inertia, limit
// and motor pulling it toward the current animation. Parent-child damping
// passes momentum down the chain without displacing the gameplay collider.
const impactLinks=[
 // parent, angular inertia, limit, relative motor strength
 [-1,3.6,.52,1], [0,.36,.38,1.4],
 [0,.23,.88,.8],[2,.105,.68,.95],[0,.23,.88,.8],[4,.105,.68,.95],
 [0,.82,.49,1.35],[6,.33,.61,1.1],[0,.82,.49,1.35],[8,.33,.61,1.1]
];
function contactReaction(p,point,incoming,scale=1){
 if(!features[30]||incoming.lengthSq()<4||p.warp)return;
 if(p.ragdoll&&p.ragdoll.age<.14)return;
 const joints=[p.upper,p.rig.head,...p.arms.flatMap(a=>[a,a.userData.elbow]),...p.legs.flatMap(l=>l.slice(0,2))];
 p.root.updateWorldMatrix(true,true);
 const hit=point.clone();hit.y+=groundHeight(hit.x,hit.z);
 const impulse=incoming.clone().multiplyScalar(.43*scale);
 const parts=joints.map((joint,i)=>{
  const q=joint.parent.getWorldQuaternion(new T.Quaternion()).invert();
  const r=hit.clone().sub(joint.getWorldPosition(new V()));
  const distance=r.length();
  const torque=r.applyQuaternion(q).cross(impulse.clone().applyQuaternion(q));
  const influence=i===0?1:Math.exp(-2.6*distance);
  const velocity=torque.multiplyScalar(influence/impactLinks[i][1]).clampLength(0,12);
  return {joint,velocity,angle:new V(),acc:new V()}
 });
 p.ragdoll={age:0,parts}
}
const impactAxis=new V(),impactQ=new T.Quaternion();
function integrateReactions(dt){
 for(const p of players){
  const state=p.ragdoll;
  if(!state)continue;
  if(!features[30]||(state.age+=dt)>1.25){p.ragdoll=null;continue}
  const strength=T.MathUtils.smoothstep(state.age,.035,.4);
  const motor=42+160*strength;
  for(let i=0;i<state.parts.length;i++){
   const part=state.parts[i],link=impactLinks[i],k=motor*link[3];
   part.acc.copy(part.angle).multiplyScalar(-k).addScaledVector(part.velocity,-1.42*Math.sqrt(k));
   if(link[0]>=0){
    const parent=state.parts[link[0]];
    impactAxis.subVectors(parent.velocity,part.velocity).multiplyScalar(4)
     .addScaledVector(parent.angle,13).addScaledVector(part.angle,-13);
    part.acc.add(impactAxis);
    parent.acc.addScaledVector(impactAxis,-link[1]/impactLinks[link[0]][1])
   }
  }
  for(let i=0;i<state.parts.length;i++){
   const body=state.parts[i],limit=impactLinks[i][2];
   body.velocity.addScaledVector(body.acc,dt);
   body.angle.addScaledVector(body.velocity,dt);
   if(body.angle.lengthSq()>limit*limit){
    body.angle.setLength(limit);
    const outward=body.velocity.dot(body.angle)/(limit*limit);
    if(outward>0)body.velocity.addScaledVector(body.angle,-1.12*outward)
   }
  }
 }
}
// Remove the previous additive pose before sampling the next animation.
function clearPhysicalPose(p){
 if(!p.hadImpact)return;
 p.hadImpact=false;
 p.rig.head.rotation.z=0;
 for(const arm of p.arms){
  arm.rotation.y=0;
  arm.userData.elbow.rotation.set(0,0,0)
 }
 for(const [,shin] of p.legs)shin.rotation.set(0,0,0)
}
function physicalPose(p,headOnly){
 if(!features[30]||!p.ragdoll)return;
 p.hadImpact=true;
 const parts=p.ragdoll.parts;
 for(let i=0;i<parts.length;i++){
  if((i===1)!==headOnly)continue;
  const part=parts[i],angle=part.angle.length();
  if(angle<1e-6)continue;
  // Keep grounded support legs under IK control.
  if(i>=6&&!p.action&&p.motion.feet[i<8?0:1].locked&&!(p.wall?.height>.01))continue;
  impactQ.setFromAxisAngle(impactAxis.copy(part.angle).normalize(),angle);
  part.joint.quaternion.premultiply(impactQ)
 }
}
