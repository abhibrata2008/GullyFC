"use strict";
function slide(p){
 if(busy(p)||owner===p)return;
 const line=bp.clone().sub(p.pos);line.y=0;
 const aim=human(p)?input():new V();
 if(!aim.lengthSq())aim.copy(line.length()<4?line:p.dir).normalize();
 if(!aim.lengthSq())aim.copy(p.dir);
 if(features[45])p.dir.copy(aim);
 const entry=p.vel.clone();
 startGroundAction(p,'slide',aim.x*line.z-aim.z*line.x>0?1:-1);
 if(features[45]){
  p.action.line=aim;
  if(features[63]){
   const pace=Math.min(8.25,entry.length());
   p.vel.copy(entry).multiplyScalar(.64).addScaledVector(aim,7.4);
   p.action.line=p.vel.clone().normalize();p.dir.copy(p.action.line);
   p.action.drag=4.8-.14*pace;p.action.duration=.82+.023*pace;
   p.action.delay=.17+.025*pace
  }else p.vel.copy(aim).multiplyScalar(10.8);
  p.action.entry=p.vel.clone();p.energy=Math.max(0,p.energy-.1)
 }
}
function slideContacts(){
 for(const p of players){
  const a=p.action;
  if(!a?.line||a.hit||a.age>.49)continue;
  const foot=p.pos.clone().addScaledVector(a.line,.3+.72*clamp(a.age/.17,0,1));
  foot.y=.14;
  const first=firstContact(p,a,foot,true);
  if(!first)continue;
  a.hit=true;
  if(first===ball){
   if(offside(p))return true;
   a.hit=true;if(owner)owner.warp=null;looseBall();lastSide=p.side;
   velocity.copy(a.line).multiplyScalar(6);velocity.y=1.1;spin.setScalar(0);lock=.22;
   return false
  }
  return judge(p,first,foot,'slide',a.entry)
 }
 return false
}

const followPoint=new V(),switchStart=new V();
let following=null,transition=0;
const restartEye=new V(),restartRotation=new T.Quaternion();
let returnTime=0;
function followPlayer(dt,snap){
 if(active!==following){
  transition=0;switchStart.copy(followPoint);following=active
 }
 transition=snap||!features[46]?1:Math.min(1,transition+dt/.55);
 return followPoint.lerpVectors(switchStart,active.pos,T.MathUtils.smootherstep(transition,0,1))
}
function switchPlayer(){
 clearQueue();
 const team=outfield(1);
 if(!features[46]){active=nearest(team.filter(p=>p!==active),bp);return}
 const aim=input(),target=bp.clone().addScaledVector(owner?owner.vel:velocity,.32);
 const cost=p=>p.pos.distanceTo(target)-aim.dot(p.pos.clone().sub(active.pos).normalize())*5+(p.action?8:0);
 active=team.filter(p=>p!==active).sort((a,b)=>cost(a)-cost(b))[0]
}


let restart=null,secondHalf=false;
function centre(side,initial=false){
 kickoff(side);
 if(!features[48])return;
 bp.set(0,ballRadius,0);
 arrange('KICK-OFF',side,bp.clone());
 if(initial)mode='ready'
}
function arrange(kind,side,spot){
 if(kind==='PENALTY'){playCue('penalty');playCue('boo')}
 if(kind==='FREE KICK'||kind==='OFFSIDE')playCue('foul');
 if(kind==='GOAL KICK'&&Math.abs(bp.x)<4)playCue('miss');
 clearQueue();
 const team=outfield(side),others=outfield(-side);
 const keeper=players.find(p=>p.side===side&&p.id===3);
 const centreKick=kind==='KICK-OFF',throwing=kind==='THROW-IN',corner=kind==='CORNER';
 const taker=centreKick?team[0]:kind==='GOAL KICK'?keeper:nearest(team,spot);
 penaltyDive=null;
 restart={kind,side,taker,spot,age:0,throwing,corner,wall:[]};
 stopMouse();keys.clear();possess(taker);
 if(hosting){rival.player=side<0?taker:nearest(others,spot);rival.keys.clear()}
 if(side===1)active=taker;
 else active=nearest(others,spot);
 bp.copy(spot);bp.y=ballRadius;
 for(const p of players){
  resetDefence(p);p.vel.setScalar(0);p.skill=p.guard=p.action=p.cut=p.warp=p.tap=p.wall=p.ragdoll=null;p.brace=0;p.kick=0;
  if(p===taker)continue;
  const gap=p.pos.clone().sub(spot);gap.y=0;
  const distance=p.side===side?1.8:centreKick?4.6:4;
  if(gap.length()<distance){
   if(!gap.lengthSq())gap.z=p.side;
   p.pos.copy(spot).addScaledVector(gap.normalize(),distance);p.pos.y=0
  }
  p.pos.x=clamp(p.pos.x,1-X,X-1);p.pos.z=clamp(p.pos.z,1-Z,Z-1)
 }
 const support=nearest(team.filter(q=>q!==taker),spot);
 if(throwing||corner){
  support.pos.set(Math.sign(spot.x)*(X-5),0,clamp(spot.z-4*side,3-Z,Z-3));
  if(corner){
   const striker=team.find(q=>q!==taker&&q!==support);
   striker.pos.set(Math.sign(spot.x)*1.5,0,-side*(Z-4));restart.striker=striker
  }
 }
 if(kind==='GOAL KICK'){
  for(const p of others)if(p.pos.z*side>Z-7)p.pos.z=side*(Z-8);
  team.at(-2).pos.set(-7,0,side*(Z-10));team.at(-1).pos.set(7,0,side*(Z-10))
 }
 arrangeFoul(restart,others);
 const face=kind==='FREE KICK'?flat(-spot.x,-side*Z-spot.z).normalize():throwing?flat(-Math.sign(spot.x),0):corner?flat(-Math.sign(spot.x),.35*side).normalize():flat(0,-side);
 restart.serial=++restartSerial;
 restart.baseYaw=restart.yaw=Math.atan2(-face.x,-face.z);
 taker.pos.copy(spot).addScaledVector(face,throwing?-.27:-.65);taker.pos.y=0;
 if(centreKick)taker.pos.x=.48*side;
 if(throwing)bp.y=2.05;
 for(const p of players){
  p.dir.copy(p===taker?face:flat(bp.x-p.pos.x,bp.z-p.pos.z).normalize());
  p.root.rotation.y=Math.atan2(-p.dir.x,-p.dir.z);resetMotion(p)
 }
 pointer.yaw=0;
 const hint=kind==='OFFSIDE'?'SPACE  INDIRECT PASS':kind==='PENALTY'?'LEFT CLICK  SHOOT':throwing?'SPACE  THROW':corner?'SPACE  PASS  /  LEFT CLICK  CROSS':centreKick?'SPACE  PASS  /  W  START':kind==='GOAL KICK'?'SPACE  PASS  /  LEFT CLICK  LONG':'SPACE  PASS  /  LEFT CLICK  SHOOT';
 message(teamName(side)+'  ·  '+kind+(side===1?'  ·  '+(fixtureData?.touch?'SWIPE':features.Mouse?'MOUSE':'A / D')+' TO AIM  ·  '+hint:''),Infinity)
}
function takeRestart(long=false){
 const r=restart;
 if(!r||r.taking||r.pending)return;
 const p=r.taker;
 if(r.kind==='KICK-OFF')playCue('start');
 if(r.aimed){
  if(r.side===1)pointer.yaw=r.yaw;
  else if(hosting)rival.yaw=r.yaw
 }
 r.taking=true;mode='play';toast=0;
 const pass=r.kind==='OFFSIDE'||r.kind==='KICK-OFF'||r.kind==='GOAL KICK'||r.throwing||r.corner||!long;
 let target=pass?bestPass(p,r.side===1||hosting).choice:null;
 if(r.corner&&long)target=r.striker;
 if(!r.aimed&&r.throwing&&p.pos.distanceTo(target.pos)>16)target=nearest(outfield(p.side).filter(q=>q!==p),p.pos);
 if(r.kind==='GOAL KICK'&&long)target=outfield(r.side).sort((a,b)=>r.side*(a.pos.z-b.pos.z))[0];
 if(r.aimed&&pass&&r.kind!=='PENALTY')target=pieceRecipient(r);
 if(r.throwing){
  r.target=target;r.windup=.34;
  p.dir.copy(target.pos).sub(p.pos).normalize();
  return
 }
 if(r.kind==='PENALTY')target=null;
 if(target){
  p.dir.copy(target.pos).sub(r.spot);p.dir.y=0;p.dir.normalize();
  if(r.kind!=='KICK-OFF')p.pos.copy(r.spot).addScaledVector(p.dir,-.65);
  p.pos.y=0
 }
 strike(p,pass&&r.kind!=='PENALTY',target);
 p.warp.cross=long&&(r.corner||r.kind==='GOAL KICK')
}
function lob(p,target,flight){
 const path=target.pos.clone().sub(bp);
 velocity.copy(path).multiplyScalar(1/flight+.002*path.length()/flight);
 velocity.y=(.64-bp.y)/flight+4.905*flight;
 spin.set(0,0,0);receiver=target;passTarget.copy(target.pos);
 if(p.side===1)active=target;else if(hosting)rival.player=target;
 owner=null;hold=0;lock=.3
}
function restartStep(dt){
 const r=restart;
 if(r.pending)return whistleStep(r,dt);
 r.age+=dt;
 if(!r.taking){
  if(!hosting&&r.side<0&&r.age>1.45)takeRestart(r.corner||r.kind==='PENALTY'||r.kind==='FREE KICK'&&r.spot.z>Z-17);
  return
 }
 if(r.throwing){
  r.windup-=dt;
  const u=1-r.windup/.34;
  bp.copy(r.taker.pos).addScaledVector(r.taker.dir,-.28+.85*u);bp.y=2.05+.21*sin(pi*u);
  if(r.windup<=0){lob(r.taker,r.target,clamp(r.taker.pos.distanceTo(r.target.pos)/11,.68,1.65));restart=null}
  return
 }
 if(prepareKick(r.taker,dt)){
  if(r.kind==='PENALTY')penaltyDive={side:-r.side,until:playTime+.55,x:pick([-1.75,0,1.75])};
  if(r.taker.warp.cross)lob(r.taker,receiver,r.corner?1.5:1.85);
  restart=null;return true
 }
}
function restartView(){
 const r=restart,p=r.taker.pos;
 const behind=r.throwing||r.corner?flat(Math.sign(p.x)*.45,r.corner?-r.side:.75).normalize():flat(0,r.side);
 const eye=p.clone().addScaledVector(behind,7);
 eye.x=clamp(eye.x,-X-2.35,X+2.35);eye.z=clamp(eye.z,-Z-2.35,Z+2.35);
 eye.y=5.4;
 camera.position.copy(eye);
 const target=p.clone().addScaledVector(behind,-4);
 camera.lookAt(target.x,.6,target.z);
 restartEye.copy(camera.position);restartRotation.copy(camera.quaternion);returnTime=.5;
 following=active;followPoint.copy(active.pos);transition=1
}
function outOfPlay(){
 const side=Math.sign(bp.z),edge=Math.sign(bp.x);
 if(Math.abs(bp.x)>X+ballRadius){
  arrange('THROW-IN',-lastSide,flat(edge*X,clamp(bp.z,1-Z,Z-1)));return true
 }
 if(Math.abs(bp.z)<=Z+ballRadius)return false;
 if(Math.abs(bp.x)<2.38&&bp.y<2.17)return false;
 if(lastSide===side)arrange('CORNER',-side,flat((edge||1)*(X-.4),side*(Z-.4)));
 else arrange('GOAL KICK',side,flat((edge||1)*2,side*(Z-1.65)));
 return true
}

let nextChallenge=0,penaltyDive=null;
function foul(p,victim){
 if(!features[49])return false;
 const inside=Math.abs(victim.pos.x)<=7&&p.side*victim.pos.z>=Z-6;
 const spot=inside?flat(0,p.side*(Z-5)):victim.pos.clone();
 const kind=inside?'PENALTY':'FREE KICK';
 if(victim.impact){
  restart={pending:victim.impact.duration,kind,side:victim.side,taker:victim};
  restart.spot=spot;keys.clear();stopMouse();cancelPass();message('FOUL  ·  '+kind,Infinity)
 }else arrange(kind,victim.side,spot);
 nextChallenge=playTime+4;
 return true
}
function challengeAI(){
 if(!features[49]||!features[45]||!owner||owner.id===3||owner.warp||hold<.42||lock>0||playTime<nextChallenge)return;
 const q=nearest(outfield(-owner.side).filter(p=>!human(p)),bp);
 const gap=horizontalGap(q);
 if(gap<1.8||gap>2.85||q.action||q.warp||q.vel.length()<4)return;
 const line=bp.clone().sub(q.pos);line.y=0;
 if(q.dir.dot(line.normalize())<.82)return;
 const relaxed=features[52]&&q.side<0;
 nextChallenge=playTime+(relaxed?4:2.3);
 if(rand()<(relaxed?.15:.32))slide(q)
}
function arrangeFoul(r,others){
 const {kind,side,spot}=r;
 if(!['FREE KICK','PENALTY','OFFSIDE'].includes(kind))return;
 const keeper=players.find(p=>p.side===-side&&p.id===3);
 keeper.pos.set(0,0,-side*(Z-.18));
 if(kind==='PENALTY'){
  for(const p of players)if(p!==keeper&&p!==r.taker&&p.id!==3){
   p.pos.z=-side*Math.min(Z-9-p.id*.35,-p.pos.z*side);
   p.pos.x=(p.id-2.4)*2+p.side*.55
  }
 }else if(kind==='FREE KICK'&&-side*spot.z>Z-18){
  const path=flat(-spot.x,-side*Z-spot.z);
  const d=Math.min(5,path.length()*.68);path.normalize();
  r.wall=others.slice().sort((a,b)=>a.pos.distanceTo(spot)-b.pos.distanceTo(spot)).slice(0,3);
  r.wall.forEach((p,i)=>{
   p.pos.copy(spot).addScaledVector(path,d).addScaledVector(flat(-path.z,path.x),(i-1)*.7)
  })
 }
}


const flagged=new Set();
function checkLine(p){
 flagged.clear();
 if(!features[50]||drill||restart?.corner||restart?.kind==='GOAL KICK')return;
 const forward=-p.side;
 const line=offsideLine(p.side);
 for(const q of outfield(p.side))if(q!==p&&q.pos.z*forward>line+.04)flagged.add(q)
}
function offside(p){
 const penalize=features[50]&&flagged.has(p);
 flagged.clear();
 if(penalize)arrange('OFFSIDE',-p.side,p.pos.clone());
 return penalize
}
function hitFrame(){
 if(!features[51]||Math.abs(Math.abs(bp.z)-Z)>.32)return;
 const z=Math.sign(bp.z)*Z;
 const closest=new V(Math.sign(bp.x||1)*2.45,clamp(bp.y,0,2.23),z);
 const bar=new V(clamp(bp.x,-2.45,2.45),2.23,z);
 if(bar.distanceToSquared(bp)<closest.distanceToSquared(bp))closest.copy(bar);
 const axis=bp.clone().sub(closest),d=axis.length();
 if(d>=ballRadius+.055||!d)return;
 axis.divideScalar(d);
 const speed=velocity.dot(axis);
 if(speed<0){
  playCue('post');velocity.addScaledVector(axis,-1.74*speed);
  bp.addScaledVector(axis,ballRadius+.055-d);
  bp.y=Math.max(ballRadius,bp.y);
  looseBall();lock=.05
 }
}

const skillMoves=[
 // Name, preparation, follow-through, sideways travel, forward travel
 ['Ball roll',.12,.35,1.16,.24],
 ['Step-over',.32,.32,1.05,1.03],
 ['Drag back',.14,.36,.22,-1.25],
 ['Flick up',.13,.63,0,1.48],
 ['Body feint',.24,.35,1.08,.75],
 ['Roulette',.49,.35,1.02,1.14],
 ['Elastico',.18,.29,1.12,.88],
 ['Fake shot',.26,.32,.96,.67],
 ['Fake pass',.2,.32,1.1,.62]
];
function mistimedTouch(p,index,travel){
 const gap=horizontalGap(p);
 if(!features[72])return false;
 const separating=velocity.clone().sub(p.vel).dot(flat(bp.x-p.pos.x,bp.z-p.pos.z).normalize());
 const difficulty=index===5||index===6?.1:0;
 const margin=.88+.24*rating(p,'controlSkill')-.12*(1-p.energy)-difficulty-.16*strain(p);
 const error=gap-margin+clamp(separating*.038,-.12,.24)+Math.max(0,bp.y-ballRadius)*1.3;
 if(error<=0)return false;
 // A bad first contact pushes the ball beyond the runner. Either side can recover it.
 const slip=clamp(error*3,.12,1);
 velocity.multiplyScalar(.35).addScaledVector(travel.normalize(),3+4*slip);
 velocity.y=.45+slip*.6;
 spin.set(velocity.z/ballRadius,0,-velocity.x/ballRadius);
 p.tap={point:bp.clone(),dir:travel,at:playTime,side:1};
 p.skillReady=playTime+.52;p.recovery=.1+.15*slip;
 looseBall();message('HEAVY TOUCH',.72);return true
}
const moveOptions=[53,54,55,56,67,68,69,70,70];
function fakeKick(p,pass){
 if(!features[70]||bp.y>.43||owner!==p||p.skill||p.action||p.impact||p.poke||p.recovery>0||restart||drill||playTime<p.skillReady)return;
 const w=p.warp;
 if(w){
  if(w.time>=0)return;
  pass=w.pass;p.warp=null;p.dir.copy(w.originalDir);lock=Math.min(lock,.03)
 }
 if(charging){pass=true;cancelPass()}
 p.guard=null;
 startSkill(p,pass?8:7)
}
function startSkill(p,index){
 if(!features[moveOptions[index]]||restart||mode!=='play'||owner!==p||busy(p)||charging||p.skill||p.guard||bp.y>.43||horizontalGap(p)>(features[72]?1.48:1.25)||playTime<p.skillReady)return;
 const [name,windup,duration,across,ahead]=skillMoves[index];
 const face=p.dir.clone().normalize();
 const right=flat(-face.z,face.x);
 const sign=Math.sign(Math.round(input().dot(right)*10))|| (p.pos.x>0?-1:1);
 const travel=face.clone().multiplyScalar(ahead).addScaledVector(right,across*sign);
 if(mistimedTouch(p,index,travel))return;
 p.skill={index,face,right,sign,windup,duration,travel,age:0,hit:false};
 p.skillReady=playTime+windup+duration+.24;
 p.cut=p.tap=null;
 // Cushion the incoming dribble, then play the exit touch at boot contact.
 const setup=p.pos.clone().addScaledVector(face,.54).addScaledVector(p.vel,.046);
 // The elastico uses an outside touch followed by an inside cut.
 if(index===6)setup.addScaledVector(right,-sign*.41);
 if(index===5)setup.addScaledVector(right,-sign*.36).addScaledVector(face,-.4);
 skillTouch(setup,index===5?windup*.44:windup);
 velocity.y=0;
 message(name.toUpperCase(),windup+duration)
}
function skillTouch(point,seconds){
 velocity.subVectors(point,bp).multiplyScalar(touchDrag/(1-Math.exp(-touchDrag*seconds)));
 velocity.y=0;spin.set(velocity.z/ballRadius,0,-velocity.x/ballRadius)
}
function moveSkill(p,dt){
 const m=p.skill;
 m.age+=dt;
 if(m.index===5&&!m.transfer&&m.age>=m.windup*.44){
  m.transfer=true;
  skillTouch(p.pos.clone().addScaledVector(m.right,.4*m.sign).addScaledVector(m.face,.06),m.windup*.56)
 }
 if(!m.hit&&m.age>=m.windup){
  m.hit=true;
  if(m.index>=7){
   const exit=input();
   if(exit.lengthSq())m.travel.copy(exit).multiplyScalar(1.23)
  }
  readFeint(p,m);
  const target=p.pos.clone().add(m.travel).addScaledVector(m.face,m.index===2?.27:.49);
  velocity.subVectors(target,bp);
  velocity.multiplyScalar(m.index===3?1/m.duration:touchDrag/(1-Math.exp(-touchDrag*m.duration)));
  velocity.y=m.index===3?3.06:0;
  spin.set(velocity.z/ballRadius,0,-velocity.x/ballRadius)
 }
 const desired=m.hit?m.travel.clone().multiplyScalar(1/m.duration):new V();
 p.vel.lerp(desired,1-Math.exp(-22*dt));
 p.intent=desired;p.dir.copy(m.face);
 p.pos.addScaledVector(p.vel,dt);p.phase+=p.vel.length()*dt*2.32;
 if(m.age>=m.windup+m.duration){p.skill=null;p.touchDelay=0}
}
function skillFoot(p,i){
 const m=p.skill;
 if(!m||m.index===4&&!m.hit)return false;
 if(m.index>=7&&!m.hit)return i===1;
 const opposite=m.index===1&&!m.hit||m.index===5&&!m.transfer||m.index===6;
 const foot=opposite?-m.sign:m.sign;
 return i===(foot>0?1:0)
}
function shapeSkill(p,f){
 const m=p.skill,t=Math.min(1,m.age/m.windup);
 const u=clamp((m.age-m.windup)/m.duration,0,1);
 const point=bp.clone().addScaledVector(m.face,-.2);
 if(m.index>=7&&!m.hit){
  const lift=sin(pi*t),backswing=m.index===7?.47:.29;
  point.copy(p.pos).addScaledVector(m.face,.14-backswing*lift).addScaledVector(m.right,.14);
  point.y=groundHeight(point.x,point.z)+.1+backswing*lift;
  f.point.lerp(point,Math.min(1,5*t));return
 }
 const sweep=m.index===1&&!m.hit;
 if(m.index===6)point.addScaledVector(m.right,m.sign*(.14-.28*t));
 if(sweep)point.addScaledVector(m.right,m.sign*.39*cos(pi*t));
 point.y=groundHeight(point.x,point.z)+(sweep?.24+.32*sin(pi*t):m.index===3?.14+.34*sin(pi*u):.39);
 const weight=(sweep?sin(pi*t):Math.min(1,t*2))*(1-T.MathUtils.smoothstep(u,0,.56));
 f.point.lerp(point,weight);f.rotation.slerp(p.root.quaternion,weight)
}
