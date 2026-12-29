"use strict";
// A restart's direction belongs to its taker, independent of the open-play view.
let restartSerial=0,guestPiece=null;
function localPiece(){
 const r=visiting?guestPiece:restart;
 return r&&!r.pending&&!r.taking&&r.side===(visiting?-1:1)?r:null
}
function aimVector(r){return flat(-sin(r.yaw),-cos(r.yaw))}
function setPieceYaw(r,yaw){
 const penalty=r.kind==='PENALTY';
 const angle=Math.atan2(sin(yaw-r.baseYaw),cos(yaw-r.baseYaw));
 r.yaw=r.baseYaw+clamp(angle,penalty?-.46:r.throwing?-1.5:-pi,penalty?.46:r.throwing?1.5:pi);
 r.aimed=true;
 const p=r.taker,dir=aimVector(r);
 p.dir.copy(dir);p.root.rotation.y=r.yaw;
 if(!r.throwing){
  p.pos.copy(r.spot).addScaledVector(dir,-.65);
  p.pos.y=0
 }
}
function rotatePiece(dx){
 const r=localPiece();
 if(!r||paused||portrait||!Number.isFinite(dx)||!dx)return;
 setPieceYaw(r,r.yaw-dx*(r.kind==='PENALTY'?.0015:.0052))
}
function pieceRecipient(r){
 if(r.kind==='PENALTY')return null;
 const team=outfield(r.side).filter(p=>p!==r.taker);
 const dir=aimVector(r);
 let best=null,score=-Infinity;
 for(const p of team){
  const v=flat(p.pos.x-r.spot.x,p.pos.z-r.spot.z);
  const distance=v.length();
  if(distance<.1||r.throwing&&distance>16)continue;
  const value=v.dot(dir)/distance-distance*.00028;
  if(value>score){score=value;best=p}
 }
 return best||nearest(team,r.spot)
}
function pieceView(r){
 const d=aimVector(r),spot=r.spot;
 const penalty=r.kind==='PENALTY';
 const distance=penalty?5.3:wide?9:6.7;
 // Keep the orbit above the perimeter walls, even behind a corner flag.
 const eye=spot.clone().addScaledVector(d,-distance);
 eye.y=penalty?3.25:wide?8.5:5.6;
 if(penalty)eye.addScaledVector(flat(-d.z,d.x),1.1);
 const look=spot.clone().addScaledVector(d,penalty?3.4:3.2);
 camera.position.copy(eye);camera.lookAt(look.x,penalty?.78:.45,look.z);
 restartEye.copy(eye);restartRotation.copy(camera.quaternion);returnTime=.5;
 following=active;followPoint.copy(active.pos);transition=1
}
const pieceGuide=new T.Group();
scene.add(pieceGuide);
const guideGeo=new T.CircleGeometry(.075,12);
const guideMat=new T.MeshBasicMaterial({color:0xf4ff9a,side:T.DoubleSide});
for(let i=0;i<14;i++){
 const dot=new T.Mesh(guideGeo,guideMat);
 dot.rotation.x=-pi/2;pieceGuide.add(dot)
}
pieceGuide.visible=false;
function drawPieceGuide(){
 const r=localPiece(),tag=$('passTargetLabel');
 const mark=$('shotMark');
 tag.hidden=mark.hidden=true;
 const aiming=!!r&&!portrait&&(r.aimed||r.kind!=='KICK-OFF');
 document.body.classList.toggle('aiming',aiming);
 clearGoalView(aiming&&r.kind==='GOAL KICK'&&camera.position.z*r.side>Z?r.side:0);
 pieceGuide.visible=aiming;
 if(aiming)arrow.visible=false;
 if(!pieceGuide.visible)return;
 const d=aimVector(r),p=pieceRecipient(r);
 const distance=r.kind==='PENALTY'?5:Math.min(10,p.pos.distanceTo(r.spot));
 pieceGuide.children.forEach((dot,i)=>{
  dot.position.copy(r.spot).addScaledVector(d,.35+(i+1)*(distance-.35)/14);
  dot.position.y=groundHeight(dot.position.x,dot.position.z)+.055
 });
 camera.updateMatrixWorld();
 if(!p){
  const goal=r.spot.clone().addScaledVector(d,(-Z*r.side-r.spot.z)/d.z);
  goal.y=.83;goal.project(camera);
  mark.style.left=(1+goal.x)*50+'%';mark.style.top=(1-goal.y)*50+'%';mark.hidden=false;
  return
 }
 if(!r.aimed)return;
 const at=p.pos.clone();at.y=2.22;at.project(camera);
 if(Math.abs(at.z)>1||Math.abs(at.x)>.96||Math.abs(at.y)>.92)return;
 tag.textContent=p.name;
 tag.style.left=clamp((at.x+1)*50,7,93)+'%';
 tag.style.top=clamp((1-at.y)*50,fixtureData?.touch?25:13,88)+'%';tag.hidden=false
}
// The host validates the angle with the same limits used by the local preview.
function awayPiece(){
 const r=restart;
 if(!r||r.side!==-1||r.pending||r.taking)return null;
 return {id:r.serial,kind:r.kind,yaw:r.baseYaw,x:r.spot.x,z:r.spot.z}
}
function syncPiece(view){
 if(!view){guestPiece=null;return}
 if(!Number.isInteger(view.id)||![view.x,view.z,view.yaw].every(Number.isFinite))return;
 if(guestPiece?.serial!==view.id){
  guestPiece={serial:view.id,taker:active,side:-1,kind:view.kind,throwing:view.kind==='THROW-IN',
   spot:flat(view.x,view.z),baseYaw:view.yaw,yaw:view.yaw}
 }
 if(guestPiece.aimed)setPieceYaw(guestPiece,guestPiece.yaw)
}
