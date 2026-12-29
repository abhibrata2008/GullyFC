// A shared lattice at each goal joins the roof, side panels and back.
// Knots move in world space. Only the frame, ground cord and rear supports are fixed.
function createNet(side){
 const W=30,H=14,D=8,ids=new Map(),points=[],edges=[],pins=[],seen=new Set();
 function knot(i,j,k){
  const key=(i*(H+1)+j)*(D+1)+k;
  if(ids.has(key))return ids.get(key);
  const id=points.length/3;
  ids.set(key,id);
  points.push(4.9*i/W-2.45,2.2*j/H,side*(Z+1.3*k/D));
  pins.push(j===0||k===0||(k===D&&(i===0||i===W)));
  return id
 }
 function link(a,b){
  const key=Math.min(a,b)*4096+Math.max(a,b);
  if(!seen.has(key)){edges.push(a,b);seen.add(key)}
 }
 function panel(cols,rows,at){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const id=at(i,j);
   if(i)link(id,at(i-1,j));
   if(j)link(id,at(i,j-1))
  }
 }
 panel(W,H,(i,j)=>knot(i,j,D));
 panel(W,D,(i,k)=>knot(i,H,k));
 for(const i of [0,W])panel(D,H,(k,j)=>knot(i,j,k));
 const rest=Float32Array.from(points),xyz=rest.slice(),vel=new Float32Array(rest.length);
 const geometry=new T.BufferGeometry();
 const position=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);geometry.setIndex(edges);
 const mesh=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xfff8e5,transparent:true,opacity:.79}));
 mesh.frustumCulled=false;scene.add(mesh);
 const lengths=[];
 for(let i=0;i<edges.length;i+=2){
  const a=3*edges[i],b=3*edges[i+1];
  lengths.push(Math.hypot(rest[a]-rest[b],rest[a+1]-rest[b+1],rest[a+2]-rest[b+2]))
 }
 function reset(){xyz.set(rest);vel.fill(0);position.needsUpdate=true}
 function solve(h,contacts){
  // Damped elastic links combine pre-tension with extra resistance to stretch.
  for(let i=0;i<edges.length;i+=2){
   const a=3*edges[i],b=3*edges[i+1];
   const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2];
   const length=Math.sqrt(x*x+y*y+z*z);
   const extension=2300*Math.max(0,1-lengths[i/2]/Math.max(.001,length));
   for(let k=0;k<3;k++){
    const delta=xyz[b+k]-xyz[a+k];
    const impulse=h*(extension*delta+890*(delta-(rest[b+k]-rest[a+k]))+1.6*(vel[b+k]-vel[a+k]));
    vel[a+k]+=impulse;vel[b+k]-=impulse
   }
  }
  const damping=Math.exp(-5.6*h);
  for(let a=0;a<xyz.length;a+=3){
   if(pins[a/3]){vel[a]=vel[a+1]=vel[a+2]=0;continue}
   for(let k=a;k<a+3;k++){
    vel[k]=(vel[k]-h*52*(xyz[k]-rest[k]))*damping;
    xyz[k]+=h*vel[k]
   }
   for(const c of contacts){
    // Project knots around the moving sphere. A soft surrounding pocket
    // distributes the load beyond the few cords in direct contact.
    const b=(c.axis+1)%3,d=(c.axis+2)%3;
    const r2=(rest[a+b]-c.b)**2+(rest[a+d]-c.d)**2;
    if(r2>1.7)continue;
    const k=a+c.axis;
    const radius=Math.max(.27,.28+c.depth*.45);
    const required=c.depth*Math.exp(-r2/(2*radius*radius));
    const push=required-(xyz[k]-rest[k])*c.sign;
    if(push>0){
     xyz[k]+=c.sign*push;
     vel[k]+=c.sign*Math.min(push/h,Math.max(0,c.speed*c.sign-vel[k]*c.sign))
    }
   }
  }
  position.needsUpdate=true
 }
 return {mesh,side,solve,reset,rest,xyz,position}
}
const nets=[createNet(-1),createNet(1)];
let catchState=null;
function startCatch(){
 playCue(velocity.length()<10?'softGoal':'goal');playCue('cheer');
 const side=Math.sign(bp.z);
 if(owner)velocity.copy(owner.vel);
 owner=null;receiver=null;
 catchState={side,net:nets[side<0?0:1],age:0,hit:false,impactX:bp.x};
}
function resetCatch(){
 if(catchState)catchState.net.reset();
 catchState=null
}
function updateCatch(dt){
 const c=catchState;
 if(!c||c.age>=2.4)return;
 c.age+=dt;
 // Slow the brief impact so that the pocket and returning wave are visible.
 const duration=dt*(c.age<.52?.52:1);
 const steps=Math.ceil(duration*240),h=duration/steps;
 const contacts=[];
 for(let i=0;i<steps;i++){
  advanceBall(h);turnBall(h);
  contacts.length=0;
  function collide(axis,sign,plane){
   const depth=sign*bp.getComponent(axis)+ballRadius-plane;
   if(depth<=0)return;
   const speed=velocity.getComponent(axis);
   contacts.push({axis,sign,depth,speed,b:bp.getComponent((axis+1)%3),d:bp.getComponent((axis+2)%3)});
   // The stretched net pushes back on the ball and dissipates its energy.
   const force=Math.max(0,470*depth+19*sign*speed);
   velocity.setComponent(axis,speed-h*sign*force);
   velocity.multiplyScalar(Math.exp(-4*h));
   spin.multiplyScalar(Math.exp(-8*h));
   c.hit=true
  }
  collide(2,c.side,Z+1.3);collide(0,Math.sign(bp.x),2.45);collide(1,1,2.2);
  if(c.hit){
   velocity.multiplyScalar(Math.exp(-4.8*h));
   spin.multiplyScalar(Math.exp(-3*h))
  }
  c.net.solve(h,contacts)
 }
 if(c.age>=2.4){velocity.setScalar(0);spin.setScalar(0);c.net.reset()}
}
