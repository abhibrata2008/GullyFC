// Pose layout: torso pitch, then hip, knee, shoulder, elbow and foot pitch per side.
function resetMotion(p){
 const idle=motionClips[0];
 p.motion={feet:[newFoot(),newFoot()],clip:idle,phase:(p.id*.37+(p.side<0?.25:0))%1,pose:idle.frames[0].slice(),
  transitionAge:1,rateError:new Float32Array(11),offset:new Float32Array(11),velocity:new Float32Array(11),searchIn:0,turn:0};
}
function matchMotion(m,speed){
 let best=Infinity,choice,frame;
 for(const clip of motionClips){
  const base=(speed-clip.speed)**2+(clip===m.clip?0:.18);
  if(base>=best)continue;
  const frames=clip.frames,n=frames.length;
  for(let i=0;i<n;i++){
   const pose=frames[i],next=frames[(i+1)%n];
   let phaseError=Math.abs(m.phase-i/n);
   phaseError=Math.min(phaseError,1-phaseError);
   let cost=base+(n>1?phaseError*phaseError*4:0);
   for(const k of [1,2,3,6,7,8]){
    const rate=(next[k]-pose[k])*n*clip.hz;
    cost+=.085*(pose[k]-m.pose[k])**2+.001*(rate-m.velocity[k])**2
   }
   if(cost<best){best=cost;choice=clip;frame=i}
  }
 }
 if(choice===m.clip)return;
 m.clip=choice;
 if(choice.hz)m.phase=frame/choice.frames.length;
 transitionPose(m,frame,speed)
}
function animatePlayer(p,dt){
 const m=p.motion,speed=p.vel.length(),kick=p.warp ? kickWeight(p.warp) : Math.sin(p.kick/.33*Math.PI);
 m.searchIn-=dt;
 if(m.searchIn<=0){matchMotion(m,speed);m.searchIn=.08}
 const {frames,hz,speed:nominal}=m.clip;
 m.phase=(m.phase+dt*hz*strideRate(p,speed,nominal,dt))%1;
 const index=m.phase*frames.length,i=Math.floor(index),a=frames[i],b=frames[(i+1)%frames.length];
 const decay=Math.exp(-dt*19);m.transitionAge+=dt;
 for(let k=0;k<11;k++){
  if(!features[23])m.offset[k]*=decay;else if(m.transitionAge>=.135)m.offset[k]=0;
  const value=a[k]+(b[k]-a[k])*(index-i)+(features[23]?inertialOffset(m,k):m.offset[k]);
  m.velocity[k]=dt>0?(value-m.pose[k])/dt:0;
  m.pose[k]=value
 }
 const heading=Math.atan2(-p.dir.x,-p.dir.z);
 const delta=heading-p.root.rotation.y;
 const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 if(restart?.taker===p&&!restart.pending&&!restart.taking){
  p.root.rotation.y=restart.yaw
 }else if(p.skill?.index===5){
  const m=p.skill;
  p.root.rotation.y=Math.atan2(-m.face.x,-m.face.z)+m.sign*2*pi*T.MathUtils.smoothstep(m.age,0,m.windup+.1)
 }else if(p===active&&mousePlay()&&!p.warp&&!p.poke&&!p.action&&!p.jockey){
  const facingCamera=p.dir.x*sin(pointer.yaw)+p.dir.z*cos(pointer.yaw)>.01;
  if(facingCamera)m.returnTurn=true;
  if(m.returnTurn){
   p.root.rotation.y+=clamp(turn,-dt*13,dt*13);
   if(!facingCamera&&Math.abs(turn)<=dt*13)m.returnTurn=false
  }else p.root.rotation.y=pointer.yaw
 }else p.root.rotation.y+=clamp(turn,-dt*13,dt*13);
 m.turn+=(clamp(turn,-.55,.55)*Math.min(speed/5,1)-m.turn)*(1-Math.exp(-dt*10));
 p.upper.rotation.set(m.pose[0],.08*(m.pose[1]-m.pose[6]),m.turn*.26);
 bankBody(p,dt);
 shieldingPose(p);
 p.g.position.y=0;
 let lowest=Infinity;
 for(let side=0;side<2;side++){
  const [thigh,shin,foot]=p.legs[side],arm=p.arms[side],j=1+side*5;
  const strikeWeight=side&&!p.warp?kick:0;
  thigh.rotation.set(m.pose[j]*(1-strikeWeight)+1.16*strikeWeight,0,0,"ZXY");
  shin.rotation.x=m.pose[j+1]*(1-strikeWeight)-.12*strikeWeight;
  arm.rotation.x=m.pose[j+2]-m.pose[0]+(side?-.35:.35)*kick;
  arm.userData.elbow.rotation.x=m.pose[j+3];
  foot.rotation.set(m.pose[j+4]*(1-strikeWeight)-thigh.rotation.x-shin.rotation.x+.6*strikeWeight,0,0);
  foot.updateWorldMatrix(true,false);
  if(side===1&&p.warp)continue;
  for(const z of [-.19,.082])lowest=Math.min(lowest,solePoint.set(0,-.068,z).applyMatrix4(foot.matrixWorld).y)
 }
 p.g.position.y=clamp(.002-lowest,-.115,.025);
 if(p.jockey)p.g.position.y-=.085;
 if(p.poke)p.g.position.y-=.14*extension(p.poke);
 if(p.guard)p.g.position.y-=.035*p.brace;
 if(p.cut&&p.cut.age<p.cut.duration)p.g.position.y-=.06*sin(pi*p.cut.age/p.cut.duration);
 if(p.wall&&features[29])p.g.position.y-=.063*p.wall.brace*(1-clamp(p.wall.height*6,0,1));
 lockFeet(p,dt,speed);
}

// Stance windows in the 48-sample, left-knee-aligned capture cycles.
const stance={walk:[4,26],jog:[7,21],run:[8,17],sprint:[9,16]};
function newFoot(){
 return {locked:false,anchor:new V(),orientation:new T.Quaternion(),hip:new V(),
  point:new V(),rotation:new T.Quaternion(),release:0,blocked:false}
}
// Fit a plane through toe, heel and both edges, preserving the player's heading.
const soleUp=new V(0,1,0),soleNormal=new V(),landingRotation=new T.Quaternion();
function groundRotation(point,yaw,out){
 const {x,z}=point,r=.12;
 const dx=(groundHeight(x+r,z)-groundHeight(x-r,z))/(2*r);
 const dz=(groundHeight(x,z+r)-groundHeight(x,z-r))/(2*r);
 soleNormal.set(-dx,1,-dz).normalize();
 out.setFromUnitVectors(soleUp,soleNormal).multiply(yaw)
}
// Support the lowest corner or centre of the actual boot sole, even when
// the boot straddles a triangle edge or tilts during a kick.
const soleSamples=[];
for(const x of [-.075,0,.075])for(const z of [-.1895,-.054,.0815])
 soleSamples.push(new V(x,-.0675,z));
function supportHeight(point,orientation){
 let height=-Infinity;
 for(const sample of soleSamples){
  const offset=legAxis.copy(sample).applyQuaternion(orientation);
  height=Math.max(height,groundHeight(point.x+offset.x,point.z+offset.z)-offset.y)
 }
 return height+.0005
}
const legAxis=new V(),localBoot=new T.Quaternion(),legRotation=new T.Quaternion();
function lockFeet(p,dt,speed){
 const m=p.motion,window=stance[m.clip.name];
 let floor=p.g.position.y+groundHeight(p.pos.x,p.pos.z);
 for(let i=0;i<2;i++){
  const [thigh,,boot]=p.legs[i],f=m.feet[i];
  // The source pose is evaluated at neutral pelvis height.
  f.hip.setFromMatrixPosition(thigh.matrixWorld);
  f.point.setFromMatrixPosition(boot.matrixWorld);
  f.rotation.setFromRotationMatrix(boot.matrixWorld);
  warpStride(p,f);
  if(p===active&&mousePlay()&&!p.warp&&p.vel.lengthSq()>.05){
   const long=(f.point.x-f.hip.x)*p.dir.x+(f.point.z-f.hip.z)*p.dir.z;
   const stride=clamp(long,-.25,.25);
   const travel=p.vel.clone().normalize(),forward=travel.dot(p.dir);
   const blend=clamp((1-forward)*1.4,0,1);
   f.point.addScaledVector(p.dir,-long*blend).addScaledVector(travel,stride*blend*.68)
  }
  const phase=(m.phase*48+24*i)%48;
  const kicking=i===1&&(p.kick>0||p.warp);
  const tapping=features[41]&&p===owner&&!p.warp&&p.tap?.side===i&&playTime-p.tap.at<.125;
  f.tapping=tapping;
  const inStance=p.poke?.side!==i&&!skillFoot(p,i)&&!tapping&&!kicking&&(window?phase>=window[0]&&phase<window[1]:speed<.52);
  if(plantTurn(p,i,f)||plannedFoot(p,i,f)){
   const dx=f.anchor.x-f.hip.x,dz=f.anchor.z-f.hip.z;
   floor=Math.min(floor,f.anchor.y+Math.sqrt(Math.max(.25,.813**2-dx*dx-dz*dz))-f.hip.y);
   continue
  }
  if(!inStance)f.blocked=false;
  const reach=Math.hypot(f.hip.x-f.anchor.x,f.hip.z-f.anchor.z);
  const twist=f.orientation.angleTo(p.root.quaternion);
  if(f.locked&&(!inStance||reach>.36||twist>.54)){
   f.locked=false;
   f.release=1;
   f.blocked=!!window&&inStance
  }
  if(!f.locked&&!f.blocked&&inStance&&f.release<=0){
   f.anchor.copy(f.point);
   groundRotation(f.anchor,p.root.quaternion,f.orientation);
   f.anchor.y=supportHeight(f.anchor,f.orientation);
   // Reject a late touchdown behind the hip after a large frame step.
   if(Math.hypot(f.hip.x-f.anchor.x,f.hip.z-f.anchor.z)<.345){
    f.locked=true
   }
  }
  if(f.locked){
   const dx=f.anchor.x-f.hip.x,dz=f.anchor.z-f.hip.z;
   // Lower the pelvis only as much as needed to avoid a straight-knee pop.
   floor=Math.min(floor,f.anchor.y+Math.sqrt(.813**2-dx*dx-dz*dz)-f.hip.y)
  }
 }
 if(p.warp&&p.warp.time<=0){
  const w=p.warp,hip=m.feet[1].hip;
  const dx=w.touch.x-w.axis.x*(toeReach+ballRadius)-hip.x;
  const dz=w.touch.z-w.axis.z*(toeReach+ballRadius)-hip.z;
  const maxHip=w.target.y+Math.sqrt(Math.max(0,.814**2-dx*dx-dz*dz));
  floor+=Math.min(0,maxHip-hip.y-floor)*kickWeight(w)
 }
 p.g.position.y=floor;
 for(let i=0;i<2;i++){
  const f=m.feet[i];
  if(f.locked){
   f.point.copy(f.anchor);
   f.rotation.copy(f.orientation)
  }else{
   f.point.y+=floor;
   // Level the sole over the last few samples before touchdown.
   if(window&&!(i===1&&(p.kick>0||p.warp))){
    const until=(window[0]-m.phase*48-24*i+96)%48;
    const settle=1-T.MathUtils.smoothstep(until,0,4);
    if(settle>0){
     groundRotation(f.point,p.root.quaternion,landingRotation);
     f.rotation.slerp(landingRotation,settle);
     f.point.y+=(supportHeight(f.point,landingRotation)-f.point.y)*settle
    }
   }
   if(f.release>0){
    f.release=Math.max(0,f.release-dt/(i===1&&p.kick>0 ? .055 : .085));
    const t=f.release*f.release*(3-2*f.release);
    f.point.lerp(f.anchor,t);
    f.rotation.slerp(f.orientation,t);
    f.point.y+=.055*4*t*(1-t)
   }
   if(p.poke?.side===i)pokePose(p,f);
   if(f.tapping)tapPose(p,f);
   if(skillFoot(p,i))shapeSkill(p,f);
   if(i===1&&p.warp)warpStrike(p,f);
   // Clear the pitch during recovery, including the toe of a tilted boot.
   f.point.y=Math.max(f.point.y,supportHeight(f.point,f.rotation));
   if(i===1&&p.warp?.time<0){
    // Resolve vertical clearance first, then move horizontally so the
    // terrain constraint cannot push the boot back into the ball.
    clearBall(f)
   }
  }
  solveLeg(p,i,f)
 }
}
const bootAxis=new V(),ballOffset=new V(),bootInverse=new T.Quaternion();
function clearBall(f){
 // Keep both the ellipsoid upper and the rectangular sole on the near
 // side of the ball's tangent plane until the scheduled impact.
 ballOffset.copy(bp);ballOffset.y+=groundHeight(bp.x,bp.z);
 ballOffset.sub(f.point);
 const distance=ballOffset.length();
 if(distance>.46||distance<1e-6)return;
 ballOffset.divideScalar(distance);
 bootAxis.copy(ballOffset).applyQuaternion(bootInverse.copy(f.rotation).invert());
 const {x,y,z}=bootAxis;
 const upper=Math.hypot(.086*x,.067*y,.152*z)-.052*z;
 const sole=.075*Math.abs(x)+.0175*Math.abs(y)+.1355*Math.abs(z)-.054*z-.05*y;
 const overlap=ballRadius+Math.max(upper,sole)-distance;
 if(overlap>0){
  ballOffset.y=0;
  const horizontal=ballOffset.lengthSq();
  if(horizontal>.04)f.point.addScaledVector(ballOffset,-(overlap+.001)/horizontal);
  else f.point.addScaledVector(legAxis.set(0,1,0),overlap+.08)
 }
}
function kickWeight(w){
 return w.time<=0?T.MathUtils.smoothstep(1+w.time/w.duration,0,.83)
  :1-T.MathUtils.smoothstep(w.time,.025,.21)
}
// The boot's furthest toe vertex is .052 + .152 m ahead of the ankle.
// At impact its normal passes through the ball centre, one radius away.
const toeReach=.204,ballRadius=.23;
function warpStrike(p,f){
 const w=p.warp,weight=kickWeight(w);
 const follow=T.MathUtils.smoothstep(w.time,0,.115);
 sampleAnkle(w,w.time,legAxis);
 f.point.lerp(legAxis,weight).addScaledVector(w.swing,weight*follow*.18);
 f.point.y+=weight*follow*.19;
 f.rotation.slerp(w.orientation,weight)
}
// Analytic two-link IK. Roll aligns the knee plane with a lateral target,
// then hip and knee pitch solve the triangle. The ankle cancels both rotations.
function solveLeg(p,i,f){
 const [thigh,shin,boot]=p.legs[i],a=-shin.position.y,b=-boot.position.y;
 const inverse=localBoot.copy(p.root.quaternion).invert();
 f.hip.y+=p.g.position.y;
 const d=legAxis.subVectors(f.point,f.hip).applyQuaternion(inverse);
 const length=clamp(d.length(),Math.abs(a-b)+.00001,a+b-.00001);
 const hip=Math.acos(clamp((a*a+length*length-b*b)/(2*a*length),-1,1));
 const knee=Math.acos(clamp((length*length-a*a-b*b)/(2*a*b),-1,1));
 thigh.rotation.set(Math.atan2(-d.z,Math.hypot(d.x,d.y))+hip,0,Math.atan2(d.x,-d.y),'ZXY');
 shin.rotation.x=-knee;
 legRotation.copy(thigh.quaternion).multiply(shin.quaternion).invert();
 boot.quaternion.copy(legRotation).multiply(inverse).multiply(f.rotation);
}
