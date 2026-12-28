// SI units. Model a hollow ball and the effective striking mass of the leg.
const ballMass=.43,bootMass=2.6,inertia=2*ballMass*ballRadius**2/3;
const spin=new V(),spinAxis=new V(),spinStep=new T.Quaternion(),liftForce=new V();
function bootImpulse(linear,angular,bootVelocity,r){
 // r runs from ball centre to contact. Account for surface motion from spin.
 const normal=r.clone().normalize().negate();
 const relative=bootVelocity.clone().sub(linear).sub(new V().crossVectors(angular,r));
 const closing=relative.dot(normal);
 if(closing<=0)return;
 const invMass=1/ballMass+1/bootMass;
 const normalImpulse=1.56*closing/invMass;
 // Tangential effective mass includes rotational compliance. Limit friction
 // to the available grip so grazing contact cannot launch a full-power shot.
 const impulse=relative.addScaledVector(normal,-closing)
  .multiplyScalar(1/(invMass+r.lengthSq()/inertia)).clampLength(0,.48*normalImpulse)
  .addScaledVector(normal,normalImpulse);
 linear.addScaledVector(impulse,1/ballMass);
 angular.addScaledVector(new V().crossVectors(r,impulse),1/inertia)
}
function planSwing(w,p,path){
 const distance=path.length(),forward=path.normalize();
 if(!forward.lengthSq())forward.copy(p.dir);
 const right=flat(-forward.z,forward.x);
 const across=clamp(p.vel.dot(right)/8,-1,1);
 const approach=clamp(p.vel.dot(forward)/8,-1,1);
 const brush=w.pass ? .025*across:(w.curl ? .56 : .17)*clamp(w.aim+across*.55,-1,1);
 const loft=w.pass ? .038:w.curl ? .245:clamp(.11+distance*.006,.11,.215);
 // Aim the normal below centre for lift. Sweep across it for glancing hits.
 w.axis.copy(forward).addScaledVector(right,-.32*brush);
 w.axis.y=loft;w.axis.normalize();
 w.swing=forward.clone().addScaledVector(right,brush);
 w.swing.y=w.pass ? .018 : w.curl ? .155 : .025;w.swing.normalize();
 w.orientation.setFromEuler(new T.Euler(Math.asin(w.axis.y),Math.atan2(-w.axis.x,-w.axis.z),0,'YXZ'));
 w.centre=w.touch.clone();w.centre.y+=groundHeight(w.touch.x,w.touch.z);
 w.target.copy(w.centre).addScaledVector(w.axis,-(ballRadius+toeReach));
 // Only the animation is powered here. Distance sets the pass backswing;
 // approach speed and fatigue alter range and tempo.
 w.arc=w.curl ? .58 : w.pass?clamp(.21+.014*distance,.24,.52):.46+.048*approach;
 w.tempo=(w.pass?1.32:1.65)*(.93+.07*p.energy)*(1+.06*approach);
 w.stroke=Math.min(w.duration,w.pass ? .134:.16)
}
function sampleAnkle(w,time,out){
 const phase=clamp(1+time/w.stroke,0,1);
 const back=w.arc*Math.sin(Math.PI*phase**w.tempo);
 out.copy(w.target).addScaledVector(w.swing,-back);
 out.y+=.68*back*back;
 return out
}
function strikeImpulse(w){
 // Probe the same fully warped toe path at fixed sub-frame times, so a
 // slow render frame or a long pivot cannot change the measured speed.
 const h=1/960;
 const toe=t=>sampleAnkle(w,t,new V()).addScaledVector(w.axis,toeReach);
 const hit=toe(0);
 const bootVelocity=hit.clone().multiplyScalar(3).addScaledVector(toe(-h),-4)
  .add(toe(-2*h)).multiplyScalar(.5/h);
 bootImpulse(velocity,spin,bootVelocity,hit.sub(w.centre))
}
function advanceBall(dt,rollingDrag=.62){
 if(bp.y>ballRadius+.001||velocity.y>.1){
  // Magnus lift depends only on spin perpendicular to travel. Bound the
  // lift coefficient at high spin ratios and preserve speed during lift.
  const speed=velocity.length();
  liftForce.crossVectors(spin,velocity);
  const cross=liftForce.length();
  if(cross>1e-7){
   const ratio=ballRadius*cross/(speed*speed);
   const coefficient=.215*Math.tanh(1.6*ratio);
   const acceleration=.5*1.2*Math.PI*ballRadius**2/ballMass*coefficient*speed*speed;
   velocity.addScaledVector(liftForce,acceleration*dt/cross).setLength(speed)
  }
  velocity.multiplyScalar(1/(1+.004*velocity.length()*dt));
  spin.multiplyScalar(Math.exp(-.38*dt))
 }
 velocity.y-=9.81*dt;
 bp.addScaledVector(velocity,dt);
 if(bp.y<=ballRadius){
  bp.y=ballRadius;
  velocity.y=velocity.y<-.85?-velocity.y*.38:0;
  const drag=Math.exp(-rollingDrag*dt);
  velocity.x*=drag;velocity.z*=drag;
  // The grass brings a skidding ball toward rolling contact.
  const grip=1-Math.exp(-14*dt);
  spin.x+=(velocity.z/ballRadius-spin.x)*grip;
  spin.z+=(-velocity.x/ballRadius-spin.z)*grip;
  spin.y*=Math.exp(-2.6*dt)
 }
}
function turnBall(dt){
 if(owner&&!features[41])spin.set(owner.vel.z/ballRadius,0,-owner.vel.x/ballRadius);
 const rate=spin.length();
 if(rate>1e-6)ball.quaternion.premultiply(spinStep.setFromAxisAngle(spinAxis.copy(spin).normalize(),rate*dt)).normalize()
}


